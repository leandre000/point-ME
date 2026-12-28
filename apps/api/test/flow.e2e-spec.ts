import { createHash, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { CATALOG_HEADER, CATALOG_VERSION, getCategory, WAV_RATE, wavFile, type Tokens } from '@pointme/shared';
import type { GoogleIdentity } from '../src/integrations/integrations.js';
import type { AddressInfo } from 'node:net';
import { io } from 'socket.io-client';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { bucket } from './bucket.js';

process.env['DATABASE_URL'] = process.env['TEST_DATABASE_URL'] ?? process.env['DATABASE_URL'];
process.env['JWT_SECRET'] ??= 'test-secret-test-secret-test-secret-1234';
process.env['OTP_PEPPER'] ??= 'test-pepper-test-pepper';
process.env['NODE_ENV'] = 'test';
process.env['SUPER_ADMIN_EMAIL'] = 'owner@example.com';

const { AppModule } = await import('../src/app.module.js');
const { setup } = await import('../src/setup.js');
const { EmailService, GoogleService, PushService, SmsService } = await import('../src/integrations/integrations.js');

let app: NestExpressApplication;
let db: DataSource;
const codes = new Map<string, string>();
const people = new Map<string, GoogleIdentity>();
const pushed: Array<{ to: string; body: string; data: Record<string, string> }> = [];
const KIMIRONKO = { lat: -1.93781, lng: 30.12624 };
const job = { category: 'plumbing', title: 'Kitchen pipe is leaking', suggestedPrice: 8000, urgency: 'today', area: 'Kimironko', ...KIMIRONKO };

const api = () => request(app.getHttpServer());
/** `version` is the catalogue the app knows. Apps from before it send nothing. */
const as = (token: string, version = String(CATALOG_VERSION)) => ({
  get: (p: string) => api().get(`/v1${p}`).set('authorization', `Bearer ${token}`).set(CATALOG_HEADER, version),
  post: (p: string, b: object = {}) => api().post(`/v1${p}`).set('authorization', `Bearer ${token}`).send(b),
  put: (p: string, b: object) => api().put(`/v1${p}`).set('authorization', `Bearer ${token}`).set(CATALOG_HEADER, version).send(b),
  patch: (p: string, b: object) => api().patch(`/v1${p}`).set('authorization', `Bearer ${token}`).send(b),
  del: (p: string) => api().delete(`/v1${p}`).set('authorization', `Bearer ${token}`),
});
let n = 0;
async function login(name: string) {
  const phone = `+25078${String(1_000_000 + ++n)}`;
  const email = `person${n}@example.com`;
  await api().post('/v1/auth/otp').send({ email }).expect(200);
  const { body } = await api().post('/v1/auth/verify').send({ email, code: codes.get(email) }).expect(200);
  const me = as((body as Tokens).accessToken);
  const { body: profile } = await me.patch('/me', { name, contactPhone: phone }).expect(200);
  return { ...me, id: profile.id as string, phone, email, tokens: body as Tokens };
}
async function worker(name: string, verified = true, skills = ['plumbing', 'painting']) {
  const w = await login(name);
  await w.put('/me/worker', { headline: 'Pipes and taps', skills, ...KIMIRONKO }).expect(200);
  if (verified) await db.query('UPDATE worker_profiles SET "idVerifiedAt" = now() WHERE "userId" = $1', [w.id]);
  return w;
}
type Actor = Awaited<ReturnType<typeof login>>;
async function matched(client: Actor, w: Actor) {
  const { body: j } = await client.post('/jobs', job).expect(201);
  const { body: o } = await w.post(`/jobs/${j.id}/offers`, { price: 9000, etaMinutes: 30 }).expect(201);
  await client.post(`/jobs/${j.id}/offers/${o.offers[0].id}/accept`).expect(200);
  return j.id as string;
}
async function finish(client: Actor, w: Actor) { const id = await matched(client, w); await w.post(`/jobs/${id}/done`).expect(200); await client.post(`/jobs/${id}/done`).expect(200); return id; }

beforeAll(async () => {
  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SmsService).useValue({ code: (_: string, random: string) => random, send: async (to: string, text: string) => { codes.set(to, text.slice(0, 6)); } })
    .overrideProvider(EmailService).useValue({ check: () => undefined, isTest: (to: string) => /^person\d+@/.test(to), code: (_: string, random: string) => random, sendCode: async (to: string, code: string) => { codes.set(to, code); }, send: async () => true })
    .overrideProvider(GoogleService).useValue({ page: (state: string) => `https://accounts.google.com/?state=${state}`, identity: async (code: string) => people.get(code) ?? null })
    .overrideProvider(PushService).useValue({ send: async (rows: typeof pushed) => { pushed.push(...rows); return rows.filter((r) => r.to.includes('gone')).map((r) => r.to); } }).compile();
  app = mod.createNestApplication<NestExpressApplication>();
  setup(app);
  db = app.get(DataSource);
  await db.dropDatabase();
  await db.query('DROP FUNCTION IF EXISTS audit_logs_are_permanent() CASCADE'); // So the tests can run again on the same database.
  await db.runMigrations();
  const { ThrottlerStorage } = await import('@nestjs/throttler');
  const storage = app.get(ThrottlerStorage) as { increment: unknown };
  storage.increment = async () => ({ totalHits: 1, timeToExpire: 1, isBlocked: false, timeToBlockExpire: 0 });
  await app.listen(0);
});
afterAll(async () => { await app?.close(); });

describe('schema', () => {
  it('entities and migrations agree', async () => { const sql = await db.driver.createSchemaBuilder().log(); expect(sql.upQueries.map((q) => q.query)).toEqual([]); });
});

describe('auth', () => {
  it('rejects requests without a token', () => api().get('/v1/me').expect(401));
  it('locks a code after five wrong guesses, even sent in parallel', async () => {
    const email = 'guess@example.com';
    await api().post('/v1/auth/otp').send({ email }).expect(200);
    const good = codes.get(email)!;
    const bad = good === '000000' ? '000001' : '000000';
    await Promise.all(Array.from({ length: 8 }, () => api().post('/v1/auth/verify').send({ email, code: bad }).expect(401)));
    await api().post('/v1/auth/verify').send({ email, code: good }).expect(401);
  });
  it('makes a code single use and rate limits resends', async () => {
    const u = await login('Single Use');
    await api().post('/v1/auth/verify').send({ email: u.email, code: codes.get(u.email) }).expect(401);
    const email = 'resend@example.com';
    await api().post('/v1/auth/otp').send({ email }).expect(200);
    await api().post('/v1/auth/otp').send({ email }).expect(429);
  });
  it('rotates refresh tokens and revokes the family on reuse', async () => {
    const { tokens } = await login('Refresh');
    const { body: next } = await api().post('/v1/auth/refresh').send({ refreshToken: tokens.refreshToken }).expect(200);
    await api().post('/v1/auth/refresh').send({ refreshToken: tokens.refreshToken }).expect(401);
    await api().post('/v1/auth/refresh').send({ refreshToken: next.refreshToken }).expect(401);
  });
});

describe('job lifecycle', () => {
  it('goes from post to review', async () => {
    const [client, w, stranger] = [await login('Client A'), await worker('Worker A'), await worker('Stranger')];
    const { body: j } = await client.post('/jobs', job).expect(201);

    const { body: feed } = await w.get(`/jobs/nearby?lat=${KIMIRONKO.lat}&lng=${KIMIRONKO.lng}&radiusKm=5`).expect(200);
    const seen = feed.find((x: { id: string }) => x.id === j.id);
    expect(seen.exactLocation).toBe(false);
    expect(seen.lat).not.toBe(KIMIRONKO.lat);
    expect(seen.contactPhone).toBeNull();

    const { body: offered } = await w.post(`/jobs/${j.id}/offers`, { price: 9000, materials: 3500, etaMinutes: 30, message: 'I have the parts' }).expect(201);
    expect(offered.offers[0]).toMatchObject({ price: 9000, materials: 3500 });
    await w.post(`/jobs/${j.id}/offers`, { price: 9000, materials: 9000, etaMinutes: 30 }).expect(422);
    const { body: plain } = await stranger.post(`/jobs/${j.id}/offers`, { price: 7000, etaMinutes: 60 }).expect(201);
    expect(plain.offers[0].materials).toBe(0);
    expect((await stranger.get(`/jobs/${j.id}`)).body.offers).toHaveLength(1); // workers never see rival bids
    expect((await client.get(`/jobs/${j.id}`)).body.offers).toHaveLength(2);
    await stranger.post(`/jobs/${j.id}/offers/${offered.offers[0].id}/accept`).expect(404);

    const { body: m } = await client.post(`/jobs/${j.id}/offers/${offered.offers[0].id}/accept`).expect(200);
    expect(m).toMatchObject({ status: 'matched', agreedPrice: 9000, contactPhone: w.phone, contactConfirmed: false });
    expect(m.offers.find((o: { status: string }) => o.status === 'accepted')).toMatchObject({ price: 9000, materials: 3500 });
    const { body: wv } = await w.get(`/jobs/${j.id}`).expect(200);
    expect(wv).toMatchObject({ exactLocation: true, lat: KIMIRONKO.lat, contactPhone: client.phone });
    expect((await stranger.get(`/jobs/${j.id}`)).body).toMatchObject({ exactLocation: false, contactPhone: null, agreedPrice: null });

    const { port } = app.getHttpServer().address() as AddressInfo;
    const sock = io(`http://localhost:${port}`, { auth: { token: client.tokens.accessToken }, transports: ['websocket'] });
    await new Promise((r) => sock.once('ready', () => r(null)));
    expect(await sock.emitWithAck('job:join', j.id)).toEqual({ ok: true });
    const incoming = new Promise((r) => sock.once('message', r));
    await w.post(`/jobs/${j.id}/messages`, { body: 'I am outside' }).expect(201);
    expect(await incoming).toMatchObject({ body: 'I am outside' });
    sock.close();
    await stranger.get(`/jobs/${j.id}/messages`).expect(404);

    await client.post(`/jobs/${j.id}/reviews`, { stars: 5 }).expect(409); // not finished yet
    await w.post(`/jobs/${j.id}/done`).expect(200);
    await w.post(`/jobs/${j.id}/done`).expect(200); // same side twice changes nothing
    expect((await client.get(`/jobs/${j.id}`)).body.status).toBe('matched');
    expect((await client.post(`/jobs/${j.id}/done`)).body.status).toBe('completed');
    await client.post(`/jobs/${j.id}/reviews`, { stars: 5, comment: 'Fast and clean' }).expect(201);
    await client.post(`/jobs/${j.id}/reviews`, { stars: 1 }).expect(409);
    expect((await client.get(`/people/${w.id}`)).body).toMatchObject({ ratingAvg: 5, ratingCount: 1, jobsCompleted: 1 });
  });

  it('lets exactly one of two simultaneous accepts win', async () => {
    const [client, a, b] = [await login('Racer'), await worker('Race A'), await worker('Race B')];
    const { body: j } = await client.post('/jobs', job).expect(201);
    await a.post(`/jobs/${j.id}/offers`, { price: 5000, etaMinutes: 30 }).expect(201);
    await b.post(`/jobs/${j.id}/offers`, { price: 6000, etaMinutes: 30 }).expect(201);
    const { body: v } = await client.get(`/jobs/${j.id}`);
    const res = await Promise.all(v.offers.map((o: { id: string }) => client.post(`/jobs/${j.id}/offers/${o.id}/accept`)));
    expect(res.map((r: { status: number }) => r.status).toSorted()).toEqual([200, 409]);
  });

  it('counts a job once when both sides finish at the same moment', async () => {
    const [client, w] = [await login('Both'), await worker('Both W')];
    const id = await matched(client, w);
    await Promise.all([client.post(`/jobs/${id}/done`), w.post(`/jobs/${id}/done`)]);
    expect((await w.get('/me')).body.worker.jobsCompleted).toBe(1);
  });

  it('enforces the pilot area, verified trades, skills and validation', async () => {
    const client = await login('Rules');
    await client.post('/jobs', { ...job, lat: -2.6, lng: 29.74 }).expect(409);
    await client.post('/jobs', { ...job, suggestedPrice: 1 }).expect(422);
    const { body: j } = await client.post('/jobs', job).expect(201);
    expect((await (await worker('No ID', false)).post(`/jobs/${j.id}/offers`, { price: 5000, etaMinutes: 30 })).body.code).toBe('ID_REQUIRED');
    expect((await (await worker('Painter', true, ['painting'])).post(`/jobs/${j.id}/offers`, { price: 5000, etaMinutes: 30 })).body.code).toBe('SKILL_MISMATCH');
  });
});

describe('rate limits', () => {
  it('trusts the visitor IP only from our own web server', async () => {
    const { ClientThrottler } = await import('../src/common/http.js');
    const { config } = await import('../src/config.js');
    config().WEB_PROXY_SECRET = 'proxy-secret';
    const track = (headers: object) => (ClientThrottler.prototype as unknown as { getTracker(r: object): Promise<string> }).getTracker({ headers, ip: '10.0.0.1' });
    expect(await track({ 'x-pm-client-ip': '41.0.0.9', 'x-pm-proxy': 'proxy-secret' })).toBe('41.0.0.9');
    expect(await track({ 'x-pm-client-ip': '41.0.0.9', 'x-pm-proxy': 'guess' })).toBe('10.0.0.1');
    // Cloudflare's header counts on Render only. Anywhere else a visitor could write it themselves.
    expect(await track({ 'cf-connecting-ip': '41.0.0.7' })).toBe('10.0.0.1');
    process.env['RENDER'] = 'true';
    try { expect(await track({ 'cf-connecting-ip': '41.0.0.7' })).toBe('41.0.0.7'); } finally { delete process.env['RENDER']; }
  });
});

describe('billing', () => {
  it('asks for a plan at the third job but never blocks work in progress', async () => {
    const [client, w] = [await login('Payer Client'), await worker('Payer')];
    const { body: extra } = await client.post('/jobs', job).expect(201);
    const { body: o } = await w.post(`/jobs/${extra.id}/offers`, { price: 5000, etaMinutes: 30 }).expect(201);
    await finish(client, w); await finish(client, w);
    const { body: third } = await client.post('/jobs', job).expect(201);
    expect((await w.post(`/jobs/${third.id}/offers`, { price: 5000, etaMinutes: 30 }).expect(402)).body.code).toBe('PLAN_REQUIRED');
    // An offer sent before the limit can still be accepted and finished.
    await client.post(`/jobs/${extra.id}/offers/${o.offers[0].id}/accept`).expect(200);
    await w.post(`/jobs/${extra.id}/done`).expect(200);
    expect((await client.post(`/jobs/${extra.id}/done`)).body.status).toBe('completed');

    const { body: pay } = await w.post('/billing/checkout', { plan: 'monthly' }).expect(201);
    expect(pay.amount).toBe(3500);
    await client.post(`/billing/payments/${pay.id}/confirm`).expect(404);
    await Promise.all([1, 2, 3].map(() => w.post(`/billing/payments/${pay.id}/confirm`).expect(200)));
    expect((await db.query('SELECT count(*)::int AS c FROM subscriptions WHERE "userId" = $1', [w.id]))[0].c).toBe(1);
    await w.post(`/jobs/${third.id}/offers`, { price: 5000, etaMinutes: 30 }).expect(201);

    const { body: early } = await w.post('/billing/checkout', { plan: 'weekly' }).expect(201);
    const { body: c } = await w.post(`/billing/payments/${early.id}/confirm`).expect(200);
    expect(Math.round((new Date(c.endsAt).getTime() - Date.now()) / 86_400_000)).toBe(37);
  });
  it('never charges clients', async () => { await (await login('Free')).post('/billing/checkout', { plan: 'monthly' }).expect(409); });
});

describe('safety and privacy', () => {
  it('turns a report into a dispute and lets only staff act on it', async () => {
    const [client, w, admin] = [await login('Reporter'), await worker('Reported'), await login('Staff')];
    const id = await matched(client, w);
    await client.post('/reports', { jobId: id, reason: 'safety', details: 'Felt unsafe' }).expect(201);
    await w.post(`/jobs/${id}/cancel`).expect(409); // only staff can close a disputed job
    await client.get('/admin/reports').expect(403);
    await db.query('UPDATE users SET "isAdmin" = true WHERE id = $1', [admin.id]);
    const { body: reports } = await admin.get('/admin/reports').expect(200);
    const r = reports.find((x: { jobId: string }) => x.jobId === id);
    expect(r).toMatchObject({ jobStatus: 'disputed', reporter: { phone: client.phone }, subject: { phone: w.phone } });
    expect(JSON.stringify(r)).not.toContain(String(KIMIRONKO.lat));
    await admin.post(`/admin/reports/${r.id}/resolve`, { note: 'Suspended after call', suspendUserId: admin.id }).expect(409);
    await admin.post(`/admin/reports/${r.id}/resolve`, { note: 'Suspended after call', suspendUserId: w.id }).expect(204);
    await admin.post(`/admin/reports/${r.id}/resolve`, { note: 'Second click' }).expect(409);
    await w.get('/me').expect(403);
    expect((await client.get(`/jobs/${id}`)).body.status).toBe('cancelled');
  });
  it('exports and erases personal data', async () => {
    const u = await login('Leaver');
    await u.post('/jobs', job).expect(201);
    expect((await u.get('/me/export').expect(200)).body.jobs).toHaveLength(1);
    await u.del('/me').expect(204);
    await u.get('/me').expect(401);
    const [row] = await db.query('SELECT * FROM users WHERE id = $1', [u.id]);
    expect(row).toMatchObject({ name: 'Deleted member', email: null });
    expect(row.phone).not.toBe(u.phone);
  });
  it('keeps AI off for help questions, and only for people who are signed in', async () => {
    expect((await (await login('Asker')).post('/ai/help', { text: 'what is this' }).expect(200)).body).toEqual({ topic: null });
    await api().post('/v1/ai/help').send({ text: 'what is this' }).expect(401);
    expect((await api().get('/v1/site')).body.helpAi).toBe(false);
  });
  it('drafts a job from plain words', async () => { expect((await (await login('Drafter')).post('/ai/draft-job', { text: 'Robine ivuza amazi mu gikoni' }).expect(200)).body).toMatchObject({ category: 'plumbing', source: 'rules' }); });
});

const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  Buffer.from([0xff, 0xe1, 0x00, 0x0c]), Buffer.from('GPS-SECRET'), // metadata block: 2 length bytes + 10
  Buffer.from([0xff, 0xdb, 0x00, 0x04, 1, 2]),
  Buffer.from([0xff, 0xda, 0x00, 0x04, 1, 2, 9, 9, 9, 0xff, 0xd9]),
  Buffer.from('TRAILING-SECRET'),
]);
const upload = (u: Actor, jobId: string, body: Buffer, type = 'image/jpeg') => api().post(`/v1/jobs/${jobId}/photos`).set('authorization', `Bearer ${u.tokens.accessToken}`).set('content-type', type).send(body);

describe('photos', () => {
  it('strips metadata, limits the number, and shows them only to people who may see the job', async () => {
    const [client, w, late] = [await login('Snapper'), await worker('Looker'), await worker('Late')];
    const { body: j } = await client.post('/jobs', job).expect(201);
    const { body: v } = await upload(client, j.id, JPEG).expect(201);
    expect(v.photos).toHaveLength(1);
    const { body: bytes, headers } = await w.get(`/jobs/${j.id}/photos/${v.photos[0]}`).expect(200);
    expect(headers['content-type']).toBe('image/jpeg');
    expect(Buffer.from(bytes).toString('latin1')).not.toContain('SECRET');
    await upload(w, j.id, JPEG).expect(404);
    await upload(client, j.id, Buffer.from('<script>alert(1)</script>')).expect(422);
    await upload(client, j.id, JPEG, 'image/svg+xml').expect(422);
    expect((await upload(client, j.id, Buffer.alloc(700_000)).expect(413)).body.code).toBe('PHOTO_INVALID');
    await upload(client, j.id, JPEG).expect(201); await upload(client, j.id, JPEG).expect(201);
    expect((await upload(client, j.id, JPEG).expect(409)).body.code).toBe('TOO_MANY_PHOTOS');
    await client.del(`/jobs/${j.id}/photos/${v.photos[0]}`).expect(200);
    await w.del(`/jobs/${j.id}/photos/${v.photos[0]}`).expect(404);
    await client.post(`/jobs/${j.id}/cancel`).expect(200);
    await late.get(`/jobs/${j.id}`).expect(404);
  });
});

const VOICE = Buffer.from(wavFile(new Float32Array(WAV_RATE * 3).map((_, i) => Math.sin(i / 3) / 2)));
const say = (u: Actor, jobId: string, body: Buffer, type = 'audio/wav') => api().post(`/v1/jobs/${jobId}/voice`).set('authorization', `Bearer ${u.tokens.accessToken}`).set('content-type', type).send(body);

describe('voice notes', () => {
  it('lets workers listen while the job is open, then only the one who was chosen, then nobody but the client', async () => {
    const [client, w, rival, visitor] = [await login('Speaker'), await worker('Listener'), await worker('Rival'), await login('Not A Worker')];
    const { body: j } = await client.post('/jobs', job).expect(201);
    expect(j.voice).toBeNull();
    await client.get(`/jobs/${j.id}/voice`).expect(404);
    const { body: v } = await say(client, j.id, VOICE).expect(201);
    expect(v.voice).toMatchObject({ seconds: 3, type: 'wav' });
    const { body: bytes, headers } = await w.get(`/jobs/${j.id}/voice`).expect(200);
    expect(headers['content-type']).toBe('audio/wav');
    expect(headers['cache-control']).toBe('no-store');
    expect(Buffer.compare(Buffer.from(bytes), VOICE)).toBe(0);
    const near = (await w.get(`/jobs/nearby?lat=${job.lat}&lng=${job.lng}&radiusKm=5`)).body as Array<{ id: string; voice: unknown }>;
    expect(near.find((x) => x.id === j.id)?.voice).toMatchObject({ seconds: 3 });
    // Someone without a worker profile has no price to give, so no reason to listen.
    expect((await visitor.get(`/jobs/${j.id}`).expect(200)).body.voice).toBeNull();
    await visitor.get(`/jobs/${j.id}/voice`).expect(404);
    await api().get(`/v1/jobs/${j.id}/voice`).expect(401);

    const { body: offered } = await w.post(`/jobs/${j.id}/offers`, { price: 9000, etaMinutes: 30 }).expect(201);
    await rival.post(`/jobs/${j.id}/offers`, { price: 9500, etaMinutes: 30 }).expect(201);
    await client.post(`/jobs/${j.id}/offers/${offered.offers[0].id}/accept`).expect(200);
    await w.get(`/jobs/${j.id}/voice`).expect(200);
    expect((await rival.get(`/jobs/${j.id}`).expect(200)).body.voice).toBeNull(); // still sees the job, no longer the voice
    await rival.get(`/jobs/${j.id}/voice`).expect(404);
    await client.post(`/jobs/${j.id}/done`).expect(200); await w.post(`/jobs/${j.id}/done`).expect(200);
    await w.get(`/jobs/${j.id}/voice`).expect(404);
    await client.get(`/jobs/${j.id}/voice`).expect(200);
    await say(client, j.id, VOICE).expect(409);
    await client.del('/me').expect(204);
    expect(await db.query('SELECT 1 FROM job_voices WHERE "jobId" = $1', [j.id])).toEqual([]);
  });
  it('replaces, deletes, and refuses what is not a short recording or not your job', async () => {
    const [client, w] = [await login('Again'), await worker('Nosy')];
    const { body: j } = await client.post('/jobs', job).expect(201);
    await say(w, j.id, VOICE).expect(404);
    const first = (await say(client, j.id, VOICE).expect(201)).body.voice.id;
    const second = (await say(client, j.id, Buffer.from(wavFile(new Float32Array(WAV_RATE * 5)))).expect(201)).body.voice;
    expect(second).toMatchObject({ seconds: 5 }); expect(second.id).not.toBe(first);
    expect((await say(client, j.id, Buffer.from('<script>alert(1)</script>')).expect(422)).body.code).toBe('VOICE_INVALID');
    expect((await say(client, j.id, VOICE, 'application/octet-stream').expect(422)).body.code).toBe('VOICE_INVALID');
    expect((await say(client, j.id, Buffer.alloc(700_000)).expect(413)).body.code).toBe('VOICE_INVALID');
    await w.del(`/jobs/${j.id}/voice`).expect(404);
    expect((await client.del(`/jobs/${j.id}/voice`).expect(200)).body.voice).toBeNull();
    await client.del(`/jobs/${j.id}/voice`).expect(404);
  });
  it('drafts a job from the kind of work alone', async () => {
    const c = await login('Few Words');
    expect((await c.post('/ai/draft-job', { category: 'plumbing' }).expect(200)).body).toMatchObject({ category: 'plumbing', title: 'Plumbing' });
    expect((await c.post('/ai/draft-job', { text: 'My door is broken', category: 'plumbing' }).expect(200)).body.category).toBe('plumbing');
    await c.post('/ai/draft-job', {}).expect(422);
    await c.post('/ai/draft-job', { text: 'abc', category: 'plumbing' }).expect(422);
  });
});

describe('repeat submissions and refusals', () => {
  it('makes one job from a form sent twice, and holds the limit of five under load', async () => {
    const c = await login('Double');
    const requestKey = randomUUID();
    const twice = await Promise.all([1, 2, 3].map(() => c.post('/jobs', { ...job, requestKey })));
    expect(new Set(twice.map((r) => r.body.id)).size).toBe(1);
    const many = await Promise.all(Array.from({ length: 7 }, () => c.post('/jobs', job)));
    expect(many.filter((r) => r.status === 201)).toHaveLength(4);
  });
  it('refuses expired sessions, unknown bodies and wrong roles', async () => {
    const { JwtService } = await import('@nestjs/jwt');
    const [c, w] = [await login('Old Session'), await worker('Not Staff')];
    const old = await app.get(JwtService).signAsync({ sub: c.id }, { expiresIn: '-1s' });
    expect((await as(old).get('/me').expect(401)).body.code).toBe('UNAUTHENTICATED');
    await api().post('/v1/jobs').set('authorization', `Bearer ${c.tokens.accessToken}`).set('content-type', 'application/json').send('{broken').expect(400);
    for (const p of ['/admin/reports', '/admin/audit', '/admin/stats', '/admin/workers/pending']) await w.get(p).expect(403);
    const { body: j } = await c.post('/jobs', job).expect(201);
    await w.post(`/jobs/${j.id}/cancel`).expect(404);
    await c.post(`/jobs/${j.id}/offers`, { price: 5000, etaMinutes: 30 }).expect(409);
  });
  it('hides the place again when a job is cancelled after matching', async () => {
    const [c, w] = [await login('Changed Mind'), await worker('Turned Away')];
    const id = await matched(c, w);
    await c.post(`/jobs/${id}/cancel`).expect(200);
    expect((await w.get(`/jobs/${id}`).expect(200)).body).toMatchObject({ status: 'cancelled', exactLocation: false, contactPhone: null });
  });
  it('hides jobs from a suspended client', async () => {
    const [c, w] = [await login('Banned'), await worker('Browser')];
    const { body: j } = await c.post('/jobs', job).expect(201);
    await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [c.id]);
    const { body: feed } = await w.get(`/jobs/nearby?lat=${KIMIRONKO.lat}&lng=${KIMIRONKO.lng}&radiusKm=5`).expect(200);
    expect(feed.map((x: { id: string }) => x.id)).not.toContain(j.id);
    await w.get(`/jobs/${j.id}`).expect(404);
  });
});

describe('payments that go wrong', () => {
  it('grants nothing when the payment is declined, and does not ask twice for one tap', async () => {
    const w = await worker('Declined');
    await db.query('UPDATE users SET "contactPhone" = $2 WHERE id = $1', [w.id, '+250788888889']); // The sandbox declines numbers ending in 9.
    const [a, b] = await Promise.all([w.post('/billing/checkout', { plan: 'weekly' }), w.post('/billing/checkout', { plan: 'weekly' })]);
    expect(a.body.id).toBe(b.body.id);
    expect((await w.post(`/billing/payments/${a.body.id}/confirm`).expect(200)).body).toEqual({ status: 'failed', endsAt: null });
    expect((await w.get('/me')).body.plan).toBeNull();
  });
  it('finds an approval that arrived after the page was closed, once', async () => {
    const { MaintenanceService } = await import('../src/maintenance/maintenance.js');
    const w = await worker('Closed Page');
    const { body: p } = await w.post('/billing/checkout', { plan: 'weekly' }).expect(201);
    await db.query(`UPDATE payments SET "createdAt" = now() - interval '10 minutes' WHERE id = $1`, [p.id]);
    await app.get(MaintenanceService).run(); await app.get(MaintenanceService).run();
    expect((await w.get('/me')).body.plan.id).toBe('weekly');
    expect((await db.query('SELECT count(*)::int AS c FROM subscriptions WHERE "userId" = $1', [w.id]))[0].c).toBe(1);
  });
});

describe('alerts', () => {
  it('stores each alert, sends it in the reader\'s language and keeps message text out', async () => {
    const [c, w] = [await login('Alert Client'), await worker('Alert Worker')];
    await c.patch('/me', { locale: 'fr' }).expect(200);
    await c.post('/me/push-tokens', { token: 'ExponentPushToken[alert-client]' }).expect(204);
    const id = await matched(c, w);
    await w.post(`/jobs/${id}/messages`, { body: 'my secret words' }).expect(201);
    const { body: alerts } = await c.get('/alerts').expect(200);
    expect(alerts.map((a: { key: string }) => a.key)).toEqual(['alertMessage', 'alertNewOffer']);
    expect(pushed.map((p) => p.body)).toContain('Nouveau message de Alert Worker');
    expect(JSON.stringify([alerts, pushed])).not.toContain('my secret words');
    expect((await c.get('/me')).body.unreadAlerts).toBe(2);
    await c.post('/alerts/read').expect(204);
    expect((await c.get('/me')).body.unreadAlerts).toBe(0);
    expect((await w.get('/alerts')).body.map((a: { key: string }) => a.key)).toContain('alertAccepted');
  });

  it('shows no title, address or number on a locked phone, and forgets a phone without the app', async () => {
    const [c, w] = [await login('Lock Client'), await worker('Lock Worker')];
    for (const token of ['ExponentPushToken[lock]', 'ExponentPushToken[gone]']) await w.post('/me/push-tokens', { token }).expect(204);
    const { body: made } = await c.post('/jobs', { ...job, title: 'Come to KG 11 Ave 7, call 0788123456', area: 'KG 11 Ave 7' }).expect(201);
    await expect.poll(() => pushed.filter((p) => p.to === 'ExponentPushToken[lock]').map((p) => p.body)).toEqual(['Akazi gashya hafi ya Kibagabaga: Gusana amazi']);
    expect(JSON.stringify(pushed.filter((p) => p.to.includes('lock')))).not.toMatch(/KG 11|0788/);
    expect((await w.get('/alerts')).body[0].values.title).toContain('KG 11'); // In the app, after signing in, the title is there.
    await expect.poll(() => db.query(`SELECT token FROM push_tokens WHERE token LIKE '%gone%' OR token LIKE '%[lock]%'`)).toEqual([{ token: 'ExponentPushToken[lock]' }]);
    await c.post(`/jobs/${made.id}/cancel`).expect(200);
  });

  it('marks one alert as read when it is opened, a chat when it is read, and tells the phone what to open', async () => {
    const [c, w] = [await login('Tap Client'), await worker('Tap Worker')];
    await c.post('/me/push-tokens', { token: 'ExponentPushToken[tap-client]' }).expect(204);
    const id = await matched(c, w);
    for (const body of ['one', 'two']) await w.post(`/jobs/${id}/messages`, { body }).expect(201);
    const list = async () => (await c.get('/alerts').expect(200)).body as Array<{ id: string; key: string; read: boolean }>;
    const offer = (await list()).find((a) => a.key === 'alertNewOffer')!;
    expect(pushed.find((p) => p.to === 'ExponentPushToken[tap-client]')!.data).toEqual({ key: 'alertNewOffer', jobId: id, alertId: offer.id });
    await w.post(`/alerts/${offer.id}/read`).expect(404);
    await c.post(`/alerts/${offer.id}/read`).expect(204); await c.post(`/alerts/${offer.id}/read`).expect(204);
    expect((await list()).map((a) => [a.key, a.read])).toEqual([['alertMessage', false], ['alertMessage', false], ['alertNewOffer', true]]);
    await w.get(`/jobs/${id}/messages`).expect(200); expect((await c.get('/me')).body.unreadAlerts).toBe(2);
    await c.get(`/jobs/${id}/messages`).expect(200); expect((await c.get('/me')).body.unreadAlerts).toBe(0);
  });
});

describe('help requests', () => {
  const words = { topic: 'job', message: 'The worker did not come. Call me on +250 788 123 456.', email: 'asker@example.com', locale: 'en' };
  const ask = (b: object = {}) => ({ ...words, requestKey: randomUUID(), ...b });
  const staffer = async (name: string) => { const s = await login(name); await db.query('UPDATE users SET "isAdmin" = true WHERE id = $1', [s.id]); return s; };
  const mails: Array<{ to: string; subject: string; text: string }> = [];
  let works = true;
  const support = async () => { const { SupportService } = await import('../src/support/support.js'); return app.get(SupportService); };
  /** Sending starts by itself after each request, so the tests wait until nothing is left. */
  const sent = async () => { await vi.waitFor(async () => expect((await db.query('SELECT (SELECT count(*) FROM support_tickets WHERE "mailTries" = 0) + (SELECT count(*) FROM support_messages WHERE "mailTries" = 0 AND "staffId" IS NOT NULL AND NOT "private") AS n'))[0].n).toBe('0')); await new Promise((r) => setTimeout(r, 100)); };
  beforeAll(() => { const mail = app.get(EmailService); vi.spyOn(mail, 'send').mockImplementation(async (to: string, subject: string, text: string) => { if (works) mails.push({ to, subject, text }); return works; }); });
  beforeEach(async () => { works = true; mails.length = 0; await db.query('DELETE FROM email_counts'); });

  it('takes a request from someone who is not signed in, once, and emails it without the number', async () => {
    const b = ask();
    const { body } = await api().post('/v1/support').send(b).expect(201);
    expect(body).toMatchObject({ topic: 'job', status: 'new', messages: [{ from: 'person' }] }); expect(body.number).toBeGreaterThan(0);
    expect((await api().post('/v1/support').send(b).expect(201)).body.id).toBe(body.id);
    const twice = ask(); const both = await Promise.all([1, 2].map(() => api().post('/v1/support').send(twice).expect(201))); expect(both[0]!.body.id).toBe(both[1]!.body.id);
    await sent();
    expect(mails).toHaveLength(2); expect(mails[0]).toMatchObject({ to: 'iamshemaleandre@gmail.com' });
    expect(mails[0]!.text).toContain('The worker did not come'); expect(mails[0]!.text.replace(/id=\S+/, '')).not.toMatch(/788|asker@/); // A random id can hold any digits.
  });
  it('keeps the request when the email fails, and sends it later', async () => {
    works = false;
    const { body } = await api().post('/v1/support').send(ask()).expect(201); await sent();
    expect((await db.query('SELECT "mailedAt" FROM support_tickets WHERE id = $1', [body.id]))[0].mailedAt).toBeNull();
    works = true; await (await support()).sendWaiting(); expect(mails).toHaveLength(0); // Not at once: it waits first.
    await db.query('UPDATE support_tickets SET "mailAfter" = now() WHERE id = $1', [body.id]); await (await support()).sendWaiting();
    expect(mails).toHaveLength(1); expect((await db.query('SELECT "mailedAt" FROM support_tickets WHERE id = $1', [body.id]))[0].mailedAt).not.toBeNull();
  });
  it('leaves half of the emails of the day to sign-in codes', async () => {
    const { EmailBudget } = await import('../src/integrations/email-budget.js'); const budget = app.get(EmailBudget);
    await budget.count(); await db.query('UPDATE email_counts SET sent = 150');
    const { body } = await api().post('/v1/support').send(ask()).expect(201); await sent();
    expect(mails).toHaveLength(0); expect((await db.query('SELECT "mailedAt" FROM support_tickets WHERE id = $1', [body.id]))[0].mailedAt).toBeNull();
    await api().post('/v1/auth/otp').send({ email: 'still-in@example.com' }).expect(200);
  });
  it('limits requests from one address, and refuses empty, hidden or oversized text', async () => {
    for (let i = 0; i < 5; i++) await api().post('/v1/support').send(ask({ email: 'spam@example.com' })).expect(201);
    expect((await api().post('/v1/support').send(ask({ email: 'spam@example.com' })).expect(429)).body.code).toBe('SUPPORT_LIMIT');
    // A signed-in test account may write more, for the live journeys. Typing its address without signing in changes nothing.
    const tester = await login('Journey Tester'); await db.query('DELETE FROM email_counts');
    for (let i = 0; i < 6; i++) await tester.post('/support', ask({ email: tester.email })).expect(201);
    for (let i = 0; i < 5; i++) await api().post('/v1/support').send(ask({ email: tester.email })).expect(201);
    await api().post('/v1/support').send(ask({ email: tester.email })).expect(429);
    await api().post('/v1/support').send(ask({ message: '\u200b\u200b\u200b\u200b\u200b\u200b\u200b\u200b\u200b\u200b\u200b' })).expect(422);
    await api().post('/v1/support').send(ask({ message: 'x'.repeat(2001) })).expect(422);
    await api().post('/v1/support').send(ask({ topic: 'money' })).expect(422);
  });
  it('links only a job of the person who asks', async () => {
    const [c, w, other] = [await login('Ticket C'), await worker('Ticket W'), await login('Ticket Other')]; const id = await matched(c, w);
    await c.post('/support', ask({ jobId: id })).expect(201); await w.post('/support', ask({ jobId: id })).expect(201);
    await other.post('/support', ask({ jobId: id })).expect(404); await api().post('/v1/support').send(ask({ jobId: id })).expect(404);
  });
  it('gives a person their own requests and answers, never a private note or someone else\'s request', async () => {
    const [me, other, staff] = [await login('Mine'), await login('Not Mine'), await staffer('Helper')];
    const { body: x } = await me.post('/support', ask({ email: me.email.replace('person', 'mailbox') })).expect(201);
    await staff.post(`/admin/support/${x.id}/note`, { body: 'Looks angry, be kind' }).expect(204);
    await staff.post(`/admin/support/${x.id}/reply`, { body: 'Sorry. We called the worker on 0788 999 111.' }).expect(204); await sent();
    const [mine] = (await me.get('/support/mine').expect(200)).body;
    expect(mine).toMatchObject({ id: x.id, status: 'open' }); expect(mine.messages.map((m: { from: string }) => m.from)).toEqual(['person', 'staff']);
    expect(JSON.stringify(mine)).not.toMatch(/angry|Helper/);
    expect((await me.get('/alerts')).body[0]).toMatchObject({ key: 'alertSupport' });
    expect((await as(me.tokens.accessToken, '3').get('/alerts')).body.map((a: { key: string }) => a.key)).not.toContain('alertSupport');
    const mail = mails.find((m) => m.to.startsWith('mailbox'))!; expect(mail.text).toContain('Sorry. We called'); expect(mail.text).not.toContain('0788');
    expect((await other.get('/support/mine')).body).toEqual([]);
    await other.post(`/support/${x.id}/messages`, { body: 'Let me in' }).expect(404);
    await staff.post(`/admin/support/${x.id}/status`, { status: 'solved', reason: 'Answered by email' }).expect(204);
    expect((await me.post(`/support/${x.id}/messages`, { body: 'It happened again' }).expect(201)).body.status).toBe('open');
    expect(JSON.stringify((await me.get('/me/export')).body.requests)).toMatch(/It happened again/); expect(JSON.stringify((await me.get('/me/export')).body)).not.toContain('angry');
  });
  it('shows a request by its number to its owner only, says when an answer is new, and lets them cancel it', async () => {
    const [me, other, staff] = [await login('Number Owner'), await login('Number Guesser'), await staffer('Number Helper')];
    const { body: x } = await me.post('/support', ask({ message: 'The first words of it' })).expect(201); const page = `/support/requests/${x.number}`;
    const line = async () => (await me.get('/support/requests').expect(200)).body[0];
    expect(await line()).toEqual({ id: x.id, number: x.number, topic: x.topic, status: 'new', cancelled: false, newAnswer: false, createdAt: x.createdAt });
    await staff.post(`/admin/support/${x.id}/note`, { body: 'Only for us' }).expect(204); expect((await line()).newAnswer).toBe(false);
    await staff.post(`/admin/support/${x.id}/reply`, { body: 'Here is how' }).expect(204); expect((await line()).newAnswer).toBe(true);
    expect((await me.get(page).expect(200)).body.messages).toHaveLength(2);
    // A stranger, a visitor and a member of staff on this road learn nothing, not even that it exists.
    for (const no of [other, staff]) { await no.get(page).expect(404); await no.post(`/support/${x.id}/seen`, {}).expect(404); await no.post(`/support/${x.id}/cancel`, {}).expect(404); expect((await no.get('/support/requests')).body).toEqual([]); }
    await api().get(`/v1${page}`).expect(401); await api().post(`/v1/support/${x.id}/cancel`).expect(401); await me.get('/support/requests/0x1').expect(404); await me.get('/support/requests/99999999').expect(404);
    await me.post(`/support/${x.id}/seen`, {}).expect(204); expect((await line()).newAnswer).toBe(false);
    expect((await me.post(`/support/${x.id}/cancel`, {}).expect(200)).body).toMatchObject({ status: 'solved', cancelled: true }); await me.post(`/support/${x.id}/cancel`, {}).expect(200);
    const listed = async (status: string) => (await staff.get(`/admin/support?status=${status}&q=${x.number}`).expect(200)).body.map((r: { id: string }) => r.id);
    expect(await listed('cancelled')).toContain(x.id); expect(await listed('solved')).not.toContain(x.id); expect(await listed('open')).not.toContain(x.id);
    await staff.post(`/admin/support/${x.id}/reply`, { body: 'Too late' }).expect(409); await staff.post(`/admin/support/${x.id}/status`, { status: 'open', reason: 'Wants it back' }).expect(409); await staff.post(`/admin/support/${x.id}/note`, { body: 'They called' }).expect(204);
    expect(await db.query('SELECT data FROM audit_logs WHERE "targetId" = $1 AND action = $2', [x.id, 'support.cancelled'])).toHaveLength(1);
    expect((await me.post(`/support/${x.id}/messages`, { body: 'It is back' }).expect(201)).body).toMatchObject({ status: 'open', cancelled: false });
    await staff.post(`/admin/support/${x.id}/status`, { status: 'solved', reason: 'Answered now' }).expect(204); expect((await me.post(`/support/${x.id}/cancel`, {}).expect(409)).body.code).toBe('REQUEST_CLOSED');
    expect(await line()).toMatchObject({ status: 'solved', cancelled: false });
  });
  it('opens the inbox to staff only, and writes every change in the record without the text', async () => {
    const [me, staff] = [await login('Outsider'), await staffer('Inbox Staff')];
    const { body: x } = await me.post('/support', ask()).expect(201);
    await me.get('/admin/support').expect(403); await me.get(`/admin/support/${x.id}`).expect(403);
    for (const [act, b] of [['reply', { body: 'no' }], ['note', { body: 'no' }], ['assign', { to: null }], ['status', { status: 'solved' }]] as const) await me.post(`/admin/support/${x.id}/${act}`, b).expect(403);
    await api().get('/v1/admin/support').expect(401); await me.get('/admin/support/staff').expect(403);
    expect((await staff.get('/admin/support/staff').expect(200)).body).toContainEqual({ id: staff.id, name: 'Inbox Staff' });
    expect((await staff.get('/admin/support?status=new').expect(200)).body.map((r: { id: string }) => r.id)).toContain(x.id);
    await staff.post(`/admin/support/${x.id}/assign`, { to: me.id, reason: 'Knows the case' }).expect(422);
    await staff.post(`/admin/support/${x.id}/assign`, { to: staff.id, reason: 'Knows the case' }).expect(204);
    await staff.post(`/admin/support/${x.id}/note`, { body: 'secret words' }).expect(204);
    expect((await staff.get(`/admin/support/${x.id}`).expect(200)).body).toMatchObject({ status: 'open', assignee: { name: 'Inbox Staff' }, messages: [{ private: false }, { private: true, name: 'Inbox Staff' }] });
    const rows = await db.query('SELECT action, data FROM audit_logs WHERE "targetId" = $1', [x.id]);
    expect(rows.map((r: { action: string }) => r.action).sort()).toEqual(['support.assigned', 'support.note']); expect(JSON.stringify(rows)).not.toContain('secret words');
  });
  it('lets a suspended person ask for help, as a visitor', async () => {
    const u = await login('Suspended Asker'); await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [u.id]);
    const { body } = await u.post('/support', ask()).expect(201);
    expect((await db.query('SELECT "userId" FROM support_tickets WHERE id = $1', [body.id]))[0].userId).toBeNull();
  });
  it('forgets requests with the account, and half a year after they are solved', async () => {
    const u = await login('Leaver'); const { body: x } = await u.post('/support', ask()).expect(201);
    const { body: old } = await api().post('/v1/support').send(ask()).expect(201); const { body: fresh } = await api().post('/v1/support').send(ask()).expect(201);
    await u.del('/me').expect(204); await db.query(`UPDATE support_tickets SET status = 'solved', "solvedAt" = now() - interval '181 days' WHERE id = $1`, [old.id]);
    await (await support()).forgetOld(180);
    const left = (await db.query('SELECT id FROM support_tickets WHERE id = ANY($1)', [[x.id, old.id, fresh.id]])).map((r: { id: string }) => r.id); expect(left).toEqual([fresh.id]);
  });
});

describe('roles', () => {
  const NOBODY = '00000000-0000-4000-8000-000000000000';
  /** Every staff route, and the lowest role that may use it. A new route that is not here fails the first test. */
  const RULES: Record<string, 'support' | 'admin' | 'super'> = {
    'GET /admin/stats': 'support', 'GET /admin/people': 'support', 'GET /admin/people/:id': 'support', 'GET /admin/jobs': 'support', 'GET /admin/services': 'support',
    'GET /admin/support': 'support', 'GET /admin/support/staff': 'support', 'GET /admin/support/:id': 'support', 'POST /admin/support/:id/reply': 'support', 'POST /admin/support/:id/note': 'support', 'POST /admin/support/:id/assign': 'support', 'POST /admin/support/:id/status': 'support',
    'GET /admin/workers/pending': 'admin', 'POST /admin/workers/:id/verify': 'admin', 'POST /admin/workers/:id/licences/:service': 'admin', 'GET /admin/reports': 'admin', 'POST /admin/reports/:id/resolve': 'admin', 'GET /admin/matches': 'admin', 'GET /admin/audit': 'admin',
    'POST /admin/people/:id/suspend': 'admin', 'POST /admin/people/:id/restore': 'admin', 'GET /admin/payments': 'admin', 'GET /admin/health': 'admin',
    'GET /admin/today': 'support', 'POST /admin/export/:table': 'super',
    'GET /admin/staff': 'super', 'POST /admin/people/:id/role': 'super',
    'GET /admin/checks': 'admin', 'POST /admin/checks/:id/book': 'admin', 'POST /admin/checks/:id/cancel': 'admin', 'GET /admin/places': 'admin', 'POST /admin/places': 'super', 'POST /admin/places/:id': 'super',
    'GET /admin/endorsements': 'admin', 'POST /admin/endorsements/:id/remove': 'admin', 'POST /admin/endorsements/:id/keep': 'admin', 'GET /admin/certificates': 'admin', 'POST /admin/certificates/:id/check': 'admin',
    'GET /admin/invites': 'admin', 'POST /admin/invites/:id/approve': 'admin', 'POST /admin/invites/:id/refuse': 'admin', 'GET /admin/invite-rules': 'admin', 'PUT /admin/invite-rules': 'super', 'GET /admin/gold': 'super', 'GET /admin/gold/members': 'super', 'PUT /admin/gold': 'super',
    'GET /admin/ratings': 'support', 'GET /admin/ratings/comments': 'support', 'POST /admin/ratings/:id/show': 'admin',
  };
  const DANGEROUS = ['POST /admin/reports/:id/resolve', 'POST /admin/people/:id/suspend', 'POST /admin/people/:id/restore', 'POST /admin/people/:id/role', 'POST /admin/export/:table'];
  const ORDER = ['member', 'support', 'admin', 'super'] as const;
  const withRole = async (role: (typeof ORDER)[number], name: string = role) => { const p = await login(name); await db.query('UPDATE users SET role = $2, "isAdmin" = $3 WHERE id = $1', [p.id, role, role === 'admin' || role === 'super']); await db.query('UPDATE refresh_tokens SET "staffAt" = now() WHERE "userId" = $1', [p.id]); return p; };
  const roleNow = async (id: string) => (await db.query('SELECT role, "isAdmin" FROM users WHERE id = $1', [id]))[0];
  const older = (p: Actor) => db.query(`UPDATE refresh_tokens SET "signedInAt" = now() - interval '31 minutes' WHERE "userId" = $1`, [p.id]);
  const why = { reason: 'Because of a test' };
  const signIn = async (email: string) => { await db.query('DELETE FROM otp_codes WHERE phone = $1', [email]); await api().post('/v1/auth/otp').send({ email }).expect(200); const { body } = await api().post('/v1/auth/verify').send({ email, code: codes.get(email) }).expect(200); const me = as((body as Tokens).accessToken); return { ...me, id: (await me.get('/me').expect(200)).body.id as string, tokens: body as Tokens }; };

  it('has a rule for every staff route, and every wrong role is refused', async () => {
    type Layer = { route?: { path: string; methods: Record<string, boolean> } };
    const routes = (app.getHttpAdapter().getInstance() as { router: { stack: Layer[] } }).router.stack.flatMap((l) => (l.route?.path.startsWith('/v1/admin') ? Object.keys(l.route.methods).map((m) => `${m.toUpperCase()} ${l.route!.path.slice(3)}`) : []));
    expect(routes.toSorted()).toEqual(Object.keys(RULES).toSorted());
    const people = new Map<string, Actor>(); for (const role of ORDER) people.set(role, await withRole(role));
    for (const [route, needed] of Object.entries(RULES)) {
      const [method, path] = route.split(' ') as [string, string]; const url = path.replace(':id', NOBODY).replace(':service', 'electrical').replace(':table', 'jobs');
      const call = (p?: Actor) => { const how = method.toLowerCase() as 'get' | 'post' | 'put'; return p ? p[how](url, {}) : api()[how](`/v1${url}`); };
      expect((await call()).status, `${route} signed out`).toBe(401);
      for (const role of ORDER) { const { status, body } = await call(people.get(role)); const may = ORDER.indexOf(role) >= ORDER.indexOf(needed); if (may) expect([401, 403, 500], `${route} as ${role}: ${status}`).not.toContain(status); else expect([status, body.code], `${route} as ${role}`).toEqual([403, 'FORBIDDEN']); }
    }
  });
  it('asks for a sign-in from the last 30 minutes before anything dangerous, also after the session was renewed', async () => {
    const boss = await withRole('super', 'Old Session'); await older(boss);
    const { body: next } = await api().post('/v1/auth/refresh').send({ refreshToken: boss.tokens.refreshToken }).expect(200); const renewed = as((next as Tokens).accessToken);
    for (const route of DANGEROUS) expect((await renewed.post(route.split(' ')[1]!.replace(':id', NOBODY).replace(':table', 'jobs'), why)).body.code, route).toBe('SIGN_IN_AGAIN');
    expect((await renewed.put('/admin/gold', { on: true, price: 9000, ...why })).body.code).toBe('SIGN_IN_AGAIN');
    await renewed.get('/admin/stats').expect(200);
    await db.query('UPDATE refresh_tokens SET "signedInAt" = NULL WHERE "userId" = $1', [boss.id]); // From before the start was kept.
    expect((await renewed.post(`/admin/people/${NOBODY}/suspend`, why)).body.code).toBe('SIGN_IN_AGAIN');
  });
  it('gives the super role only to the named address, only once it is proven', async () => {
    const typed = await login('Typed It'); await typed.patch('/me', { email: 'owner@example.com' }).expect(200);
    expect(await roleNow(typed.id)).toEqual({ role: 'member', isAdmin: false });
    const owner = await signIn('owner@example.com');
    expect(await roleNow(owner.id)).toEqual({ role: 'super', isAdmin: true }); expect(owner.id).not.toBe(typed.id);
    expect((await owner.get('/me')).body).toMatchObject({ role: 'super', isAdmin: true });
    expect(await db.query(`SELECT data FROM audit_logs WHERE action = 'role.changed' AND "targetId" = $1`, [owner.id])).toHaveLength(1);
    expect(await roleNow((await signIn('else@example.com')).id)).toEqual({ role: 'member', isAdmin: false });
    expect((await owner.get('/admin/staff').expect(403)).body.code).toBe('STAFF_LOCKED'); await db.query('UPDATE refresh_tokens SET "staffAt" = now() WHERE "userId" = $1', [owner.id]);
    await owner.post(`/admin/people/${typed.id}/role`, { role: 'super', ...why }).expect(422); // Nobody can give it.
  });
  it('lets only the super admin change staff, with a reason, in the record', async () => {
    const [boss, admin, m] = [await withRole('super', 'Boss'), await withRole('admin', 'Other Admin'), await login('New Helper')];
    await boss.post(`/admin/people/${m.id}/role`, { role: 'support' }).expect(422);
    await boss.post(`/admin/people/${m.id}/role`, { role: 'support', ...why }).expect(204); expect(await roleNow(m.id)).toEqual({ role: 'support', isAdmin: false });
    await m.get('/admin/people').expect(200); await m.get('/admin/reports').expect(403);
    await boss.post(`/admin/people/${m.id}/role`, { role: 'admin', ...why }).expect(204); await m.get('/admin/reports').expect(200);
    await boss.post(`/admin/people/${m.id}/role`, { role: 'member', ...why }).expect(204); await m.get('/admin/people').expect(403); // At once, in the same session.
    await admin.post(`/admin/people/${m.id}/role`, { role: 'admin', ...why }).expect(403);
    expect((await db.query('SELECT data FROM audit_logs WHERE "targetId" = $1 ORDER BY "createdAt"', [m.id])).map((x: { data: { note: string } }) => x.data.note)).toEqual(['member to support: Because of a test', 'support to admin: Because of a test', 'admin to member: Because of a test']);
    expect((await m.patch('/me', { name: 'New Helper', role: 'super', isAdmin: true })).status).toBeLessThan(500); expect(await roleNow(m.id)).toEqual({ role: 'member', isAdmin: false });
  });
  it('always keeps one super admin, even when two are removed in the same moment', async () => {
    for (let i = 0; i < 5; i++) {
    await db.query(`UPDATE users SET role = 'member', "isAdmin" = false WHERE role = 'super'`);
    const [a, b] = [await withRole('super', 'Super A'), await withRole('super', 'Super B')];
    const demote = (x: Actor, y: Actor) => x.post(`/admin/people/${y.id}/role`, { role: 'member', ...why });
    const both = await Promise.all([demote(a, b), demote(b, a)]); expect(both.map((x) => x.status).toSorted()).toEqual([204, 409]);
    const left = await db.query(`SELECT id FROM users WHERE role = 'super' AND "deletedAt" IS NULL`); expect(left).toHaveLength(1);
    const last = left[0].id === a.id ? a : b;
    expect((await last.del('/me').expect(409)).body.code).toBe('LAST_SUPER_ADMIN'); expect((await demote(last, last).expect(409)).body.code).toBe('LAST_SUPER_ADMIN');
    await last.post(`/admin/people/${last.id}/suspend`, why).expect(409);
    const admin = await withRole('admin', 'Eager Admin'); await admin.post(`/admin/people/${last.id}/suspend`, why).expect(409);
    }
  });
  it('suspends and restores with a reason, signs the person out at once, and keeps staff from each other', async () => {
    const [admin, second, support, m] = [await withRole('admin', 'Suspender'), await withRole('admin', 'Colleague'), await withRole('support', 'Front Desk'), await login('Troublemaker')];
    await admin.post(`/admin/people/${m.id}/suspend`, { reason: 'x' }).expect(422); await admin.post(`/admin/people/${m.id}/suspend`, why).expect(204);
    expect((await m.get('/me').expect(403)).body.code).toBe('SUSPENDED'); await admin.post(`/admin/people/${m.id}/suspend`, why).expect(409);
    expect((await support.get('/admin/people?show=suspended').expect(200)).body.map((x: { id: string }) => x.id)).toContain(m.id);
    await admin.post(`/admin/people/${m.id}/restore`, why).expect(204); expect((await db.query('SELECT "suspendedAt" FROM users WHERE id = $1', [m.id]))[0].suspendedAt).toBeNull();
    for (const x of [second, support]) await admin.post(`/admin/people/${x.id}/suspend`, why).expect(403); await admin.post(`/admin/people/${admin.id}/suspend`, why).expect(409);
    expect((await admin.get(`/admin/people/${m.id}`)).body.history.map((h: { action: string }) => h.action)).toEqual(['person.restored', 'person.suspended']);
  });
  it('shows staff what they need, and never a place, a chat, a description or a number support does not need', async () => {
    const [admin, support, c, w] = [await withRole('admin', 'Reader'), await withRole('support', 'Desk Reader'), await login('Private Client'), await worker('Private Worker')];
    const id = await matched(c, w); await c.post(`/jobs/${id}/messages`, { body: 'The key is under the mat' }).expect(201);
    const seen: string[] = []; for (const p of [admin, support]) for (const path of ['/admin/people?q=Private', `/admin/people/${c.id}`, '/admin/jobs?q=Private', '/admin/services']) seen.push(JSON.stringify((await p.get(path).expect(200)).body));
    for (const text of seen) expect(text).not.toMatch(/under the mat|1\.937|30\.126|"lat"|"lng"|description/);
    expect((await admin.get(`/admin/people/${c.id}`)).body.phone).toBe(c.phone); expect((await support.get(`/admin/people/${c.id}`)).body).toMatchObject({ phone: null, history: [] });
    expect((await admin.get(`/admin/people?q=${encodeURIComponent(c.phone)}`)).body).toHaveLength(1); expect((await support.get(`/admin/people?q=${encodeURIComponent(c.phone)}`)).body).toEqual([]);
    expect((await support.get('/admin/people?q=%25').expect(200)).body).toEqual([]); // A percent sign is only a percent sign.
    await admin.get(`/jobs/${id}/messages`).expect(404);
  });
  it('still counts the old admin switch, so going back a release locks nobody out', async () => {
    const old = await login('Old Switch'); await db.query('UPDATE users SET "isAdmin" = true WHERE id = $1', [old.id]);
    await old.get('/admin/reports').expect(200); await old.get('/admin/staff').expect(403);
  });
});

describe('housekeeping', () => {
  it('expires old jobs, tells the client once, and refuses late offers', async () => {
    const { MaintenanceService } = await import('../src/maintenance/maintenance.js');
    const [c, w] = [await login('Too Late'), await worker('Late Offer')];
    const { body: j } = await c.post('/jobs', job).expect(201);
    await db.query(`UPDATE jobs SET "expiresAt" = now() - interval '1 minute' WHERE id = $1`, [j.id]);
    await w.post(`/jobs/${j.id}/offers`, { price: 5000, etaMinutes: 30 }).expect(409);
    await app.get(MaintenanceService).run(); await app.get(MaintenanceService).run();
    expect((await c.get(`/jobs/${j.id}`)).body.status).toBe('expired');
    expect((await c.get('/alerts')).body.filter((a: { key: string }) => a.key === 'alertExpired')).toHaveLength(1);
  });
  it('forgets exact places after 90 days and messages after a year', async () => {
    const { MaintenanceService } = await import('../src/maintenance/maintenance.js');
    const [c, w] = [await login('History'), await worker('History W')];
    const old = await finish(c, w); const recent = await finish(c, w);
    await db.query(`UPDATE jobs SET "createdAt" = now() - interval '91 days' WHERE id = $1`, [old]);
    await db.query(`INSERT INTO messages ("jobId", "senderId", body, "createdAt") VALUES ($1, $2, 'ancient', now() - interval '366 days'), ($1, $2, 'newer', now())`, [old, c.id]);
    await app.get(MaintenanceService).run();
    const lat = async (id: string) => (await db.query('SELECT lat FROM jobs WHERE id = $1', [id]))[0].lat;
    expect(await lat(old)).toBe(-1.94); expect(await lat(recent)).toBe(KIMIRONKO.lat);
    expect((await db.query('SELECT body FROM messages WHERE "jobId" = $1', [old])).map((m: { body: string }) => m.body)).toEqual(['newer']);
  });
});

describe('erasure and records', () => {
  it('removes a worker\'s words, name, photos and waiting offers', async () => {
    const [c, w] = [await login('Stays'), await worker('Leaves Soon')];
    const { body: j } = await c.post('/jobs', job).expect(201);
    await w.post(`/jobs/${j.id}/offers`, { price: 5000, etaMinutes: 30, message: 'call me' }).expect(201);
    expect((await w.get('/me/export').expect(200)).body.offers).toHaveLength(1);
    await w.del('/me').expect(204);
    expect((await c.get(`/jobs/${j.id}`)).body.offers).toHaveLength(0);
    expect(JSON.stringify((await c.get('/alerts')).body)).not.toContain('Leaves Soon');
  });
  it('blocks erasure during a job', async () => { const [c, w] = [await login('Busy'), await worker('Busy W')]; await matched(c, w); expect((await w.del('/me').expect(409)).body.code).toBe('ACTIVE_JOB'); });
  it('keeps the audit log unchangeable, even with direct database access', async () => {
    await expect(db.query('UPDATE audit_logs SET action = \'x\'')).rejects.toThrow(/cannot be changed/);
    await expect(db.query('DELETE FROM audit_logs')).rejects.toThrow(/cannot be changed/);
  });
});

describe('hire again', () => {
  const later = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
  it('keeps a private list of saved workers', async () => {
    const [c, w, other] = [await login('Saver'), await worker('Saved W'), await login('Not A Worker')];
    await c.put(`/me/saved/${w.id}`, {}).expect(204);
    await c.put(`/me/saved/${w.id}`, {}).expect(204); // saving twice changes nothing
    const { body: list } = await c.get('/me/saved').expect(200);
    expect(list.map((p: { id: string }) => p.id)).toEqual([w.id]);
    expect(JSON.stringify(list)).not.toContain(w.phone);
    expect((await c.get(`/people/${w.id}`)).body).toMatchObject({ saved: true, isWorker: true });
    expect((await other.get(`/people/${w.id}`)).body.saved).toBe(false);
    expect((await w.get('/me/saved')).body).toEqual([]);
    expect((await c.get('/me/export')).body.savedWorkers).toEqual(['Saved W']);
    await c.put(`/me/saved/${other.id}`, {}).expect(404); // not a worker
    await c.put(`/me/saved/${c.id}`, {}).expect(404);
    await api().get('/v1/me/saved').expect(401);
    await c.del(`/me/saved/${w.id}`).expect(204);
    expect((await c.get('/me/saved')).body).toEqual([]);
    await c.put(`/me/saved/${w.id}`, {}).expect(204);
    await w.del('/me').expect(204);
    expect((await c.get('/me/saved')).body).toEqual([]);
  });
  it('asks a known worker first, even outside their usual area, and still lets others answer', async () => {
    const [c, w, near] = [await login('Asker'), await worker('Asked W'), await worker('Near W')];
    await c.post('/jobs', { ...job, askedWorkerId: w.id }).expect(404); // a stranger
    await finish(c, w); // now they know each other
    await w.put('/me/worker', { headline: 'Pipes', skills: ['plumbing'], lat: -1.99, lng: 30.02, radiusKm: 1 }).expect(200);
    expect((await c.post('/jobs', { ...job, category: 'gardening', askedWorkerId: w.id }).expect(409)).body.code).toBe('ASKED_SKILL');
    const { body: older } = await c.post('/jobs', { ...job, askedWorkerId: w.id }).expect(201);
    await c.post('/jobs', { ...job, title: 'A newer job for everyone' }).expect(201);
    const far = (await w.get('/jobs/nearby?lat=-1.99&lng=30.02&radiusKm=1').expect(200)).body;
    expect(far.map((j: { id: string }) => j.id)).toEqual([older.id]);
    expect(far[0]).toMatchObject({ askedForMe: true, exactLocation: false, contactPhone: null });
    const wide = (await w.get('/jobs/nearby?lat=-1.93781&lng=30.12624&radiusKm=5')).body;
    expect(wide[0].id).toBe(older.id);
    const seen = (await near.get(`/jobs/${older.id}`)).body;
    expect(seen.askedForMe).toBe(false);
    expect(JSON.stringify(seen)).not.toContain(w.id); // who was asked stays private
    await near.post(`/jobs/${older.id}/offers`, { price: 7000, etaMinutes: 60 }).expect(201);
    const keys = async (a: Actor) => (await a.get('/alerts')).body.filter((x: { jobId: string }) => x.jobId === older.id).map((x: { key: string }) => x.key);
    expect(await keys(w)).toEqual(['alertAsked']);
    expect(await keys(near)).toEqual(['alertNewJob']);
  });
  it('waits for offers until the chosen time, and refuses times that make no sense', async () => {
    const c = await login('Planner');
    const startsAt = later(48);
    const { body: j } = await c.post('/jobs', { ...job, urgency: 'flexible', startsAt }).expect(201);
    expect(j).toMatchObject({ startsAt, expiresAt: startsAt });
    await c.post('/jobs', { ...job, urgency: 'now', startsAt }).expect(422);
    await c.post('/jobs', { ...job, urgency: 'flexible', startsAt: later(0.5) }).expect(422);
    await c.post('/jobs', { ...job, urgency: 'flexible', startsAt: later(24 * 8) }).expect(422);
    await c.post('/jobs', { ...job, urgency: 'flexible', startsAt: 'tomorrow' }).expect(422);
  });
  it('shows real prices only after ten finished jobs', async () => {
    const [c, w] = [await login('Prices'), await worker('Prices W', true, ['painting'])];
    const add = (count: number, price: number) => db.query(`INSERT INTO jobs ("clientId", "workerId", category, title, description, "suggestedPrice", "agreedPrice", urgency, status, area, lat, lng, "expiresAt", "completedAt") SELECT $1, $2, 'painting', 'Paint', '', $4::int, $4::int, 'today', 'completed', 'Remera', -1.94, 30.12, now(), now() FROM generate_series(1, $3::int)`, [c.id, w.id, count, price]);
    const guide = async () => (await c.post('/ai/draft-job', { text: 'paint my living room walls' }).expect(200)).body;
    await add(9, 20_200);
    expect(await guide()).toMatchObject({ priceSource: 'none', priceMin: 0, priceMax: 0 });
    await add(3, 40_000);
    expect(await guide()).toMatchObject({ category: 'painting', priceSource: 'finished_jobs', priceMin: 20_000, priceMax: 25_000 });
  });
});

describe('sign in by email or Google', () => {
  const verifier = 'v'.repeat(43);
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const gmail = (googleId: string, email: string, ownsEmail = true) => ({ googleId, email, ownsEmail, name: 'Aline' });
  /** Walks through Google and returns the one-time code our app would receive. */
  async function google(who: GoogleIdentity, to: 'web' | 'app' = 'app') {
    people.set('g', who);
    const start = await api().get('/v1/auth/google/start').query({ challenge, to }).expect(302);
    const state = new URL(start.headers['location'] as string).searchParams.get('state');
    const back = await api().get('/v1/auth/google/callback').query({ code: 'g', state }).expect(302);
    return { url: back.headers['location'] as string, code: new URL(back.headers['location'] as string).searchParams.get('code') ?? '', state: state ?? '' };
  }
  const collect = async (who: GoogleIdentity) => as((await api().post('/v1/auth/google').send({ code: (await google(who)).code, verifier }).expect(200)).body.accessToken as string);
  async function byEmail(email: string) {
    await api().post('/v1/auth/otp').send({ email }).expect(200);
    return as((await api().post('/v1/auth/verify').send({ email, code: codes.get(email.toLowerCase()) }).expect(200)).body.accessToken as string);
  }
  const wait = (to: string) => db.query(`UPDATE otp_codes SET "sentAt" = now() - interval '2 minutes' WHERE phone = $1`, [to]);

  it('signs in with an email code, in any letter case, to the same account', async () => {
    const a = await byEmail('Case@Example.com'); const b = await byEmail('case@example.com');
    const { body: me } = await a.get('/me').expect(200);
    expect(me).toMatchObject({ phone: null, loginEmail: 'case@example.com', google: false });
    expect((await b.get('/me')).body.id).toBe(me.id);
    await api().post('/v1/auth/otp').send({}).expect(422);
    await api().post('/v1/auth/otp').send({ phone: '0788000111', email: 'a@b.rw' }).expect(422);
    await api().post('/v1/auth/verify').send({ email: 'case@example.com', code: '000000' }).expect(401);
  });

  it('has no way in by phone, not even for a code that was asked for earlier', async () => {
    const a = await login('No SMS'); const phone = '+250788555001';
    expect((await api().post('/v1/auth/otp').send({ phone }).expect(503)).body.code).toBe('SMS_OFF');
    expect((await api().post('/v1/auth/verify').send({ phone, code: '123456' }).expect(503)).body.code).toBe('SMS_OFF');
    await a.post('/me/contact', { phone }).expect(503); await a.post('/me/contact/verify', { phone, code: '123456' }).expect(503);
  });

  it('needs a number people can call before posting or working, then lets the person go on', async () => {
    const a = await byEmail('nophone@example.com'); await a.patch('/me', { name: 'No Phone' }).expect(200);
    expect((await a.post('/jobs', job).expect(409)).body.code).toBe('CONTACT_REQUIRED');
    expect((await a.put('/me/worker', { headline: 'Pipes and taps', skills: ['plumbing'], ...KIMIRONKO }).expect(409)).body.code).toBe('CONTACT_REQUIRED');
    const { body: j } = await (await login('Client')).post('/jobs', job).expect(201);
    expect((await a.post(`/jobs/${j.id}/offers`, { price: 9000, etaMinutes: 30 }).expect(409)).body.code).toBe('CONTACT_REQUIRED');
    await a.patch('/me', { contactPhone: '12345' }).expect(422);
    expect((await a.patch('/me', { contactPhone: '0788 555 002' }).expect(200)).body).toMatchObject({ contactPhone: '+250788555002', phone: null });
    await a.post('/jobs', job).expect(201);
  });

  it('treats a typed number as information, never as proof: two people may type the same one', async () => {
    const owner = await login('Owner'); const other = await login('Other');
    await other.patch('/me', { contactPhone: owner.phone }).expect(200);
    const [me, them] = [(await owner.get('/me')).body, (await other.get('/me')).body];
    expect(me.id).not.toBe(them.id); expect(them.phone).toBeNull();
  });

  it('shows a number from the SMS days as confirmed, until the person types another', async () => {
    const [client, w] = [await login('Old Client'), await worker('Plumber')];
    await db.query('UPDATE users SET phone = "contactPhone", "contactPhone" = NULL WHERE id = $1', [client.id]);
    const id = await matched(client, w);
    expect((await w.get(`/jobs/${id}`)).body).toMatchObject({ contactPhone: client.phone, contactConfirmed: true });
    await client.patch('/me', { contactPhone: '+250788555003' }).expect(200);
    expect((await w.get(`/jobs/${id}`)).body).toMatchObject({ contactPhone: '+250788555003', contactConfirmed: false });
  });

  it('tells staff, and only staff, when a number belongs to a suspended account', async () => {
    const [staff, bad, back, honest] = [await login('Staff'), await login('Bad Person'), await login('Back Again'), await login('Honest')];
    await db.query('UPDATE users SET "isAdmin" = true WHERE id = $1', [staff.id]);
    await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [bad.id]);
    await back.patch('/me', { contactPhone: bad.phone }).expect(200); await honest.patch('/me', { contactPhone: '+250788555004' }).expect(200);
    const matches = (await staff.get('/admin/matches').expect(200)).body as Array<{ id: string }>;
    expect(matches.find((m) => m.id === back.id)).toMatchObject({ name: 'Back Again', phone: bad.phone, suspended: 'Bad Person' });
    expect(matches.some((m) => m.id === honest.id)).toBe(false);
    const alert = (await staff.get('/alerts')).body[0]; expect(alert).toMatchObject({ key: 'alertSameNumber', values: { name: 'Back Again' } }); expect(JSON.stringify(alert)).not.toContain(bad.phone);
    expect((await back.get('/alerts')).body).toEqual([]);
    await back.get('/admin/matches').expect(403);
  });

  it('keeps a code for adding an address apart from a code for signing in', async () => {
    const a = await login('Adder'); const thief = await login('Thief'); const email = 'adding@example.com';
    await a.post('/me/contact', { email }).expect(200);
    await api().post('/v1/auth/verify').send({ email, code: codes.get(email) }).expect(401);
    await thief.post('/me/contact/verify', { email, code: codes.get(email) }).expect(401);
    await a.post('/me/contact/verify', { email, code: codes.get(email) }).expect(204);
    await wait(email); await api().post('/v1/auth/otp').send({ email }).expect(200);
    await thief.post('/me/contact/verify', { email, code: codes.get(email) }).expect(401);
    await api().post('/v1/me/contact').send({ email }).expect(401);
  });

  it('refuses an address that belongs to someone else', async () => {
    const other = await login('Other'); await byEmail('mine@example.com');
    await wait('mine@example.com'); await other.post('/me/contact', { email: 'mine@example.com' }).expect(200);
    expect((await other.post('/me/contact/verify', { email: 'mine@example.com', code: codes.get('mine@example.com') }).expect(409)).body.code).toBe('CONTACT_TAKEN');
    expect((await other.get('/me')).body.loginEmail).toBe(other.email);
  });

  it('limits emails for each address, and for the whole day, and warns staff before that', async () => {
    const send = (email: string) => api().post('/v1/auth/otp').send({ email });
    for (let i = 0; i < 8; i++) { await send('often@example.com').expect(200); await wait('often@example.com'); }
    expect((await send('often@example.com').expect(429)).body.code).toBe('EMAIL_LIMIT');
    expect(JSON.stringify(await db.query('SELECT * FROM email_counts'))).not.toContain('often@');
    const staff = await login('Mail Staff'); await db.query('UPDATE users SET "isAdmin" = true WHERE id = $1', [staff.id]);
    await db.query('DELETE FROM email_counts');
    const { EmailBudget } = await import('../src/integrations/email-budget.js'); const budget = app.get(EmailBudget);
    await budget.count(); await db.query('UPDATE email_counts SET sent = 239'); expect(await budget.count()).toBe(240);
    expect((await staff.get('/alerts')).body[0]).toMatchObject({ key: 'alertEmailLow', values: { n: '240', max: '300' } });
    await db.query('UPDATE email_counts SET sent = 300'); expect((await send('late@example.com').expect(429)).body.code).toBe('EMAIL_LIMIT');
    await db.query('DELETE FROM email_counts'); await send('late@example.com').expect(200);
    for (let i = 0; i < 39; i++) await budget.take(`many${i}@example.com`, 'one-visitor');
    await budget.take('last@example.com', 'one-visitor'); await expect(budget.take('more@example.com', 'one-visitor')).rejects.toMatchObject({ code: 'EMAIL_LIMIT' });
    await db.query('DELETE FROM email_counts');
  });

  it('never opens an account through an address that was only typed for receipts', async () => {
    const victim = await login('Victim'); await victim.patch('/me', { email: 'typed@gmail.com' }).expect(200);
    const byCode = await byEmail('typed@gmail.com');
    expect((await byCode.get('/me')).body.id).not.toBe(victim.id);
    const byGoogle = await collect(gmail('g-typed', 'typed@gmail.com'));
    expect((await byGoogle.get('/me')).body.id).toBe((await byCode.get('/me')).body.id);
  });

  it('signs in with Google and comes back to the same account', async () => {
    const a = await collect(gmail('g-1', 'aline@gmail.com')); const { body: me } = await a.get('/me').expect(200);
    expect(me).toMatchObject({ name: 'Aline', phone: null, loginEmail: 'aline@gmail.com', google: true });
    expect((await (await collect(gmail('g-1', 'renamed@gmail.com'))).get('/me')).body.id).toBe(me.id);
    expect((await (await byEmail('aline@gmail.com')).get('/me')).body.id).toBe(me.id);
  });

  it('does not trust Google about a mailbox Google does not run', async () => {
    const owner = await byEmail('someone@yahoo.com'); const g = await collect(gmail('g-yahoo', 'someone@yahoo.com', false));
    const { body: me } = await g.get('/me').expect(200);
    expect(me.id).not.toBe((await owner.get('/me')).body.id); expect(me.loginEmail).toBeNull();
  });

  it('refuses a different Google account for an address that already has one', async () => {
    await collect(gmail('g-old', 'recycled@school.rw'));
    const { code } = await google(gmail('g-new', 'recycled@school.rw'));
    expect((await api().post('/v1/auth/google').send({ code, verifier }).expect(409)).body.code).toBe('CONTACT_TAKEN');
  });

  it('gives a Google answer only to the one who asked, once, and for two minutes', async () => {
    const send = (code: string, v = verifier) => api().post('/v1/auth/google').send({ code, verifier: v });
    const stolen = await google(gmail('g-2', 'two@gmail.com')); expect(stolen.url).toMatch(/^pointme:\/\/google\?code=/);
    await send(stolen.code, 'x'.repeat(43)).expect(401); await send(stolen.code).expect(401);
    const twice = await google(gmail('g-2', 'two@gmail.com')); await send(twice.code).expect(200); await send(twice.code).expect(401);
    const late = await google(gmail('g-2', 'two@gmail.com')); await db.query(`UPDATE google_codes SET "expiresAt" = now() - interval '1 second'`); await send(late.code).expect(401);
    expect((await google(gmail('g-2', 'two@gmail.com'), 'web')).url).toMatch(/\/login\/google\/done\?code=/);
    people.clear();
    const closed = await api().get('/v1/auth/google/callback').query({ error: 'access_denied', state: stolen.state }).expect(302); expect(closed.headers['location']).toBe('pointme://google?error=GOOGLE_CANCELLED');
    const bad = await api().get('/v1/auth/google/callback').query({ code: 'none', state: stolen.state }).expect(302); expect(bad.headers['location']).toBe('pointme://google?error=GOOGLE_FAILED');
    const forged = await api().get('/v1/auth/google/callback').query({ code: 'g', state: 'forged' }).expect(302); expect(forged.headers['location']).toMatch(/\/login\?error=/);
    await as(stolen.state).get('/me').expect(401); // The signed state is not a session.
  });

  it('adds Google to an account, but not one that is in use', async () => {
    const a = await login('Linker'); const b = await login('Second');
    await a.post('/me/google', { code: (await google(gmail('g-link', 'link@gmail.com'))).code, verifier }).expect(204);
    expect((await a.get('/me')).body).toMatchObject({ google: true, loginEmail: a.email }); // The address it had stays.
    expect((await (await collect(gmail('g-link', 'link@gmail.com'))).get('/me')).body.id).toBe(a.id);
    await b.post('/me/google', { code: (await google(gmail('g-link', 'link@gmail.com'))).code, verifier }).expect(409);
  });

  it('keeps a suspended person out by every way, and forgets every way on deletion', async () => {
    const a = await collect(gmail('g-bad', 'bad@gmail.com')); const { body: me } = await a.get('/me');
    await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [me.id]);
    await api().post('/v1/auth/google').send({ code: (await google(gmail('g-bad', 'bad@gmail.com'))).code, verifier }).expect(403);
    await api().post('/v1/auth/otp').send({ email: 'bad@gmail.com' }).expect(200);
    await api().post('/v1/auth/verify').send({ email: 'bad@gmail.com', code: codes.get('bad@gmail.com') }).expect(403);
    const gone = await collect(gmail('g-gone', 'gone@gmail.com')); const { body: old } = await gone.get('/me'); await gone.del('/me').expect(204);
    const [row] = await db.query('SELECT phone, "contactPhone", email, "loginEmail", "googleId" FROM users WHERE id = $1', [old.id]);
    expect(row).toMatchObject({ contactPhone: null, email: null, loginEmail: null, googleId: null });
    expect((await (await collect(gmail('g-gone', 'gone@gmail.com'))).get('/me')).body.id).not.toBe(old.id);
  });

  it('says which ways are switched on', async () => { expect((await api().get('/v1/site').expect(200)).body).toMatchObject({ email: true, google: false }); });
});

describe('any local job', () => {
  const hairJob = { ...job, category: 'hair', title: 'Braid my hair on Saturday' };
  const staff = async () => { const s = await login('Staff S'); await db.query('UPDATE users SET "isAdmin" = true WHERE id = $1', [s.id]); return s; };

  it('gives an older app "Something else" and keeps what it cannot show', async () => {
    const [c, w] = [await login('New app'), await worker('Old app', true, ['plumbing', 'hair'])];
    const { body: j } = await c.post('/jobs', hairJob).expect(201);
    const old = as(w.tokens.accessToken, '');
    const near = async (who: { get: typeof old.get }) => (await who.get(`/jobs/nearby?lat=${KIMIRONKO.lat}&lng=${KIMIRONKO.lng}`).expect(200)).body.find((x: { id: string }) => x.id === j.id).category;
    expect(await near(old)).toBe('other');
    expect(await near(w)).toBe('hair');
    expect((await old.get('/me').expect(200)).body.worker.skills).toEqual(['plumbing']);
    await old.put('/me/worker', { headline: 'Pipes', skills: ['painting'], ...KIMIRONKO }).expect(200);
    expect((await w.get('/me')).body.worker.skills).toEqual(['painting', 'hair']);
    // A person with only newer services still sees one, because an older app needs at least one.
    const only = await worker('Only new', true, ['hair']);
    const older = as(only.tokens.accessToken, '');
    expect((await older.get('/me')).body.worker.skills).toEqual(['other']);
    await older.put('/me/worker', { headline: 'Braids', skills: ['other'], ...KIMIRONKO }).expect(200);
    expect((await only.get('/me')).body.worker.skills).toEqual(['hair']);
  });

  it('needs a licence that staff have seen for electrical work, and nothing for painting', async () => {
    const [c, w, s] = [await login('Lights'), await worker('Electrician', false, ['electrical', 'painting']), await staff()];
    const { body: j } = await c.post('/jobs', { ...job, category: 'electrical', title: 'Socket does not work' }).expect(201);
    const { body: p } = await c.post('/jobs', { ...job, category: 'painting', title: 'Paint one wall' }).expect(201);
    const offer = (id: string) => w.post(`/jobs/${id}/offers`, { price: 9000, etaMinutes: 30 });
    await offer(p.id).expect(201);
    expect((await offer(j.id).expect(403)).body.code).toBe('ID_REQUIRED');
    await s.post(`/admin/workers/${w.id}/verify`, { reason: 'Seen in person' }).expect(204);
    expect((await offer(j.id).expect(403)).body.code).toBe('LICENCE_REQUIRED');
    expect((await s.get('/admin/workers/pending')).body.find((x: { id: string }) => x.id === w.id)).toMatchObject({ idVerified: true, licencesToCheck: ['electrical'] });
    await w.post(`/admin/workers/${w.id}/licences/electrical`, { reason: 'Seen in person' }).expect(403); // Only staff.
    await s.post(`/admin/workers/${w.id}/licences/painting`, { reason: 'Seen in person' }).expect(422);
    await s.post(`/admin/workers/${w.id}/licences/electrical`, { reason: 'Seen in person' }).expect(204);
    await s.post(`/admin/workers/${w.id}/licences/electrical`, { reason: 'Seen in person' }).expect(204); // Twice changes nothing.
    await offer(j.id).expect(201);
    expect((await c.get(`/people/${w.id}`)).body.licences).toEqual(['electrical']);
    expect((await s.get('/admin/workers/pending')).body.some((x: { id: string }) => x.id === w.id)).toBe(false);
    expect((await w.get('/alerts')).body.map((a: { key: string }) => a.key)).toContain('alertLicence');
    expect((await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = 'worker.licence' AND "targetId" = $1`, [w.id]))[0].n).toBe(1);
  });

  it('tells a waiting person once, when someone near them may really answer', async () => {
    const [c, far, s] = [await login('Waiting'), await login('Far away'), await staff()];
    const got = async (who: Actor) => (await who.get('/alerts')).body.filter((a: { key: string }) => a.key === 'alertServiceHere');
    await c.post('/me/waits', { category: 'beauty', ...KIMIRONKO, radiusKm: 5 }).expect(204);
    await c.post('/me/waits', { category: 'beauty', ...KIMIRONKO, radiusKm: 5 }).expect(204);
    await far.post('/me/waits', { category: 'beauty', lat: -2.0, lng: 30.0, radiusKm: 2 }).expect(204);
    expect((await c.get('/me/waits')).body).toEqual(['beauty']);
    const [kept] = await db.query('SELECT lat FROM service_waits WHERE "userId" = $1', [c.id]);
    expect(kept.lat).not.toBe(KIMIRONKO.lat); // The neighbourhood, not the house.
    await worker('Painter only', true, ['painting']);
    const w = await worker('Nails', false, ['beauty']);
    expect(await got(c)).toHaveLength(0); // They cannot answer before the ID check.
    const count = async () => (await c.get(`/workers/nearby?lat=${KIMIRONKO.lat}&lng=${KIMIRONKO.lng}&category=beauty`)).body.length;
    expect(await count()).toBe(0);
    await s.post(`/admin/workers/${w.id}/verify`, { reason: 'Seen in person' }).expect(204);
    expect((await got(c))[0].values).toEqual({ service: getCategory('beauty').label.rw, kind: 'beauty' }); // In the language of the person who waits.
    expect(await count()).toBe(1);
    await w.put('/me/worker', { headline: 'Nails', skills: ['beauty'], ...KIMIRONKO }).expect(200);
    expect(await got(c)).toHaveLength(1);
    expect(await got(far)).toHaveLength(0);
    // An app that has no text for this alert does not get it.
    expect((await as(c.tokens.accessToken, '').get('/alerts')).body.map((a: { key: string }) => a.key)).not.toContain('alertServiceHere');
  });

  it('lets a person stop waiting, forgets old waits, and refuses other cities', async () => {
    const c = await login('Stops');
    await c.post('/me/waits', { category: 'welding', ...KIMIRONKO }).expect(204);
    await c.del('/me/waits/welding').expect(204);
    expect((await c.get('/me/waits')).body).toEqual([]);
    expect((await c.post('/me/waits', { category: 'welding', lat: 48.8, lng: 2.3 }).expect(409)).body.code).toBe('OUT_OF_AREA');
    await c.post('/me/waits', { category: 'childcare', ...KIMIRONKO }).expect(422);
    await c.post('/me/waits', { category: 'welding', ...KIMIRONKO }).expect(204);
    await db.query(`UPDATE service_waits SET "createdAt" = now() - interval '91 days' WHERE "userId" = $1`, [c.id]);
    const { MaintenanceService } = await import('../src/maintenance/maintenance.js');
    await app.get(MaintenanceService).run();
    expect((await c.get('/me/waits')).body).toEqual([]);
  });
});

describe('profile, devices and blocked people', () => {
  const face = (u: Actor, body: Buffer | object, type = 'image/jpeg') => api().put('/v1/me/photo').set('authorization', `Bearer ${u.tokens.accessToken}`).set('content-type', type).send(body);
  const signIn = async (email: string, agent: string) => {
    await api().post('/v1/auth/otp').send({ email }).expect(200);
    const { body } = await api().post('/v1/auth/verify').set('user-agent', agent).send({ email, code: codes.get(email) }).expect(200);
    return { ...as((body as Tokens).accessToken), tokens: body as Tokens };
  };

  it('shows the details a person chose, and an older app does not wipe the working hours', async () => {
    const w = await worker('Details Worker'); const c = await login('Details Client');
    await w.patch('/me', { area: ' Remera ', languages: ['rw', 'sw', 'rw'] }).expect(200);
    const hours = { days: [5, 1, 1, 2], opensAt: '08:00', closesAt: '17:30' };
    const profile = { headline: 'Pipes and taps', skills: ['plumbing'], ...KIMIRONKO };
    await w.put('/me/worker', { ...profile, hours }).expect(200);
    await w.put('/me/worker', { ...profile, headline: 'Pipes and boilers' }).expect(200);
    await finish(c, w);
    expect((await c.get(`/people/${w.id}`).expect(200)).body).toMatchObject({ area: 'Remera', languages: ['rw', 'sw'], hours: { ...hours, days: [1, 2, 5] }, done: [{ category: 'plumbing', jobs: 1 }], headline: 'Pipes and boilers', blocked: false });
    expect((await w.put('/me/worker', { ...profile, hours: null }).expect(200)).body.worker.hours).toBeNull();
    await w.put('/me/worker', { ...profile, hours: { ...hours, closesAt: '07:00' } }).expect(422);
    await w.patch('/me', { languages: ['xx'] }).expect(422);
    expect((await w.patch('/me', { area: '' }).expect(200)).body.area).toBeNull();
  });

  it('keeps one clean photo for each person, for signed-in people only, and forgets it with the account', async () => {
    const [u, other] = [await login('Face'), await login('Face Viewer')];
    const { body: first } = await face(u, JPEG).expect(200);
    const seen = await other.get(`/people/${u.id}/photo/${first.photo}`).expect(200);
    expect(seen.headers['content-type']).toBe('image/jpeg'); expect(Buffer.from(seen.body).toString('latin1')).not.toContain('SECRET');
    await api().get(`/v1/people/${u.id}/photo/${first.photo}`).expect(401);
    await other.get(`/people/${other.id}/photo/${first.photo}`).expect(404);
    const [a, b] = await Promise.all([face(u, JPEG), face(u, JPEG)]); // Two taps: one photo stays.
    const now = (await other.get(`/people/${u.id}`)).body.photo; expect([a.body.photo, b.body.photo]).toContain(now);
    expect((await db.query('SELECT id FROM user_photos WHERE "userId" = $1', [u.id])).map((r: { id: string }) => r.id)).toEqual([now]);
    await other.get(`/people/${u.id}/photo/${first.photo}`).expect(404);
    await face(u, Buffer.from('not a photo')).expect(422); await face(u, { a: 1 }, 'application/json').expect(422);
    await u.del('/me').expect(204);
    expect(await db.query('SELECT id FROM user_photos WHERE "userId" = $1', [u.id])).toEqual([]);
  });

  it('lists signed-in devices, and signing one out works at once', async () => {
    const u = await login('Two Phones');
    const phone = await signIn(u.email, 'okhttp/4.12.0');
    const laptop = await signIn(u.email, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36');
    await phone.post('/me/push-tokens', { token: 'ExponentPushToken[lost-phone]' }).expect(204);
    const { body: list } = await laptop.get('/me/sessions').expect(200);
    expect(list.map((s: { device: string }) => s.device)).toEqual(expect.arrayContaining(['PointMe, Android', 'Chrome, Windows']));
    expect(list.filter((s: { current: boolean }) => s.current).map((s: { device: string }) => s.device)).toEqual(['Chrome, Windows']);
    const lost = list.find((s: { device: string }) => s.device === 'PointMe, Android').id;
    const stranger = await login('Not My Phone'); await stranger.del(`/me/sessions/${lost}`).expect(404);
    await laptop.del(`/me/sessions/${lost}`).expect(204);
    await phone.get('/me').expect(401); await api().post('/v1/auth/refresh').send({ refreshToken: phone.tokens.refreshToken }).expect(401);
    expect(await db.query(`SELECT token FROM push_tokens WHERE token = 'ExponentPushToken[lost-phone]'`)).toEqual([]);
    await laptop.get('/me').expect(200);
  });
  it('signs out everywhere else, and keeps the session through a renewal', async () => {
    const u = await login('Everywhere'); const here = await signIn(u.email, 'okhttp/4.12.0');
    const { body: next } = await api().post('/v1/auth/refresh').send({ refreshToken: here.tokens.refreshToken }).expect(200); const me = as(next.accessToken);
    await me.del('/me/sessions').expect(204);
    await u.get('/me').expect(401);
    expect((await me.get('/me/sessions').expect(200)).body).toMatchObject([{ device: 'PointMe, Android', current: true }]);
  });

  it('keeps two people apart once one blocks the other, in both directions, and never touches an agreed job', async () => {
    const [c, w, else_] = [await login('Blocker'), await worker('Blocked Worker'), await worker('Still Fine')];
    const agreed = await matched(c, w);
    const { body: open } = await c.post('/jobs', job).expect(201);
    await w.post(`/jobs/${open.id}/offers`, { price: 9000, etaMinutes: 30 }).expect(201);
    await c.put(`/me/saved/${w.id}`, {}).expect(204);
    await c.put(`/me/blocked/${w.id}`, {}).expect(204); await c.put(`/me/blocked/${w.id}`, {}).expect(204);
    expect((await c.get('/me/blocked')).body).toEqual([{ id: w.id, name: 'Blocked Worker' }]); expect((await w.get('/me/blocked')).body).toEqual([]); expect((await c.get('/me/export')).body.blocked).toEqual(['Blocked Worker']);
    expect((await c.get('/me/saved')).body).toEqual([]); await c.put(`/me/saved/${w.id}`, {}).expect(404);
    expect((await c.get(`/jobs/${open.id}`)).body.offers.map((o: { status: string }) => o.status)).toEqual(['declined']);
    await w.post(`/jobs/${open.id}/offers`, { price: 8000, etaMinutes: 30 }).expect(409);
    const { body: later } = await c.post('/jobs', { ...job, title: 'Second leaking pipe' }).expect(201);
    const near = `/jobs/nearby?lat=${KIMIRONKO.lat}&lng=${KIMIRONKO.lng}`; const ids = async (u: Actor) => (await u.get(near)).body.map((j: { id: string }) => j.id);
    expect(await ids(w)).not.toContain(later.id); expect(await ids(else_)).toContain(later.id); await w.get(`/jobs/${later.id}`).expect(404);
    expect((await w.get('/alerts')).body.map((a: { jobId: string }) => a.jobId)).not.toContain(later.id);
    const people = async (u: Actor) => (await u.get(`/workers/nearby?lat=${KIMIRONKO.lat}&lng=${KIMIRONKO.lng}`)).body.map((p: { id: string }) => p.id); expect(await people(c)).not.toContain(w.id);
    await w.post(`/jobs/${agreed}/messages`, { body: 'On my way' }).expect(201); await w.post(`/jobs/${agreed}/done`).expect(200); await c.post(`/jobs/${agreed}/done`).expect(200);
    await c.del(`/me/blocked/${w.id}`).expect(204); expect(await ids(w)).toContain(later.id); expect(await people(c)).toContain(w.id);
    await c.put(`/me/blocked/${c.id}`, {}).expect(404);
  });

  it('keeps the phone quiet for a silenced kind of alert, but still lists it, and never silences news about an agreed job', async () => {
    const [c, w] = [await login('Quiet Client'), await worker('Quiet Worker')];
    await c.post('/me/push-tokens', { token: 'ExponentPushToken[quiet-client]' }).expect(204); await w.post('/me/push-tokens', { token: 'ExponentPushToken[quiet-worker]' }).expect(204);
    await c.patch('/me', { mutedAlerts: ['offers'], locale: 'en' }).expect(200); await w.patch('/me', { mutedAlerts: ['jobs', 'offers', 'messages', 'reminders'], locale: 'en' }).expect(200);
    const before = pushed.length; await matched(c, w);
    const sent = pushed.slice(before).map((p) => p.body);
    expect(sent.some((b) => b.includes('Quiet Worker sent an offer'))).toBe(false); expect(sent).toContain('You got the job: Plumbing');
    expect((await c.get('/alerts')).body[0].key).toBe('alertNewOffer');
    await c.patch('/me', { mutedAlerts: ['account'] }).expect(422);
  });

  it('reminds both people once before a booked job, and leaves an older app without the alert it cannot show', async () => {
    const [c, w] = [await login('Booked'), await worker('Booked Worker')]; const id = await matched(c, w); const soon = await matched(c, w);
    await db.query(`UPDATE jobs SET "startsAt" = now() + interval '2 hours', "matchedAt" = now() - interval '1 day' WHERE id = $1`, [id]);
    await db.query(`UPDATE jobs SET "startsAt" = now() + interval '2 hours' WHERE id = $1`, [soon]);
    const { MaintenanceService } = await import('../src/maintenance/maintenance.js'); const m = app.get(MaintenanceService);
    await m.remind(); expect(await m.remind()).toBe(0);
    for (const u of [c, w]) expect((await u.get('/alerts')).body.filter((a: { key: string }) => a.key === 'alertReminder').map((a: { jobId: string }) => a.jobId)).toEqual([id]);
    expect((await as(c.tokens.accessToken, '2').get('/alerts')).body.map((a: { key: string }) => a.key)).not.toContain('alertReminder');
  });
});

describe('photos and voice notes in the bucket', () => {
  let files: Awaited<ReturnType<typeof bucket>>;
  let settings: Record<string, unknown>;
  let storage: { copyFromDatabase(): Promise<number>; dropDatabaseCopies(): Promise<{ dropped: number; kept: number }>; sweep(): Promise<number> };
  let read: (key: string) => Promise<Buffer | null>;
  let destroy: (key: string) => Promise<unknown>;
  const down = async <T>(during: () => Promise<T>) => { settings['S3_BUCKET'] = 'not-there'; try { return await during(); } finally { settings['S3_BUCKET'] = 'pointme-files'; } };
  const waiting = async () => (await db.query('SELECT key FROM file_removals WHERE "after" <= now()') as Array<{ key: string }>).map((r) => r.key);
  const maintain = async () => { const { MaintenanceService } = await import('../src/maintenance/maintenance.js'); await app.get(MaintenanceService).run(); };

  beforeAll(async () => {
    files = await bucket();
    settings = (await import('../src/config.js')).config() as unknown as Record<string, unknown>;
    // Everything below runs on files that were in the database first, as on the live site.
    const { StorageService } = await import('../src/integrations/storage.js');
    storage = app.get(StorageService);
    Object.assign(settings, { S3_ENDPOINT: files.endpoint, S3_REGION: 'eu-central-1', S3_BUCKET: 'pointme-files', S3_ACCESS_KEY_ID: 'pointme', S3_SECRET_ACCESS_KEY: 'pointme-local' });
    const sdk = await import('@aws-sdk/client-s3');
    const s3 = new sdk.S3Client({ endpoint: files.endpoint, region: 'eu-central-1', forcePathStyle: true, credentials: { accessKeyId: 'pointme', secretAccessKey: 'pointme-local' }, requestChecksumCalculation: 'WHEN_REQUIRED' });
    await s3.send(new sdk.CreateBucketCommand({ Bucket: 'pointme-files' }));
    read = async (Key) => { try { return Buffer.from(await (await s3.send(new sdk.GetObjectCommand({ Bucket: 'pointme-files', Key }))).Body!.transformToByteArray()); } catch { return null; } };
    destroy = (Key) => s3.send(new sdk.DeleteObjectsCommand({ Bucket: 'pointme-files', Delete: { Objects: [{ Key }] } }));
  });
  afterAll(() => { files.close(); Object.assign(settings, { S3_ENDPOINT: undefined }); });

  /** A job with one photo and one voice note. */
  async function withFiles(name: string) {
    const client = await login(name);
    const { body: j } = await client.post('/jobs', job).expect(201);
    const photo = (await upload(client, j.id, JPEG).expect(201)).body.photos[0] as string;
    const voice = (await say(client, j.id, VOICE).expect(201)).body.voice.id as string;
    return { client, job: j.id as string, photo, voice };
  }
  const row = async (table: string, id: string) => (await db.query(`SELECT storage, octet_length(data) AS bytes FROM ${table} WHERE id = $1`, [id]))[0];

  it('stores new files in the bucket only, and gives them only to people who may see the job', async () => {
    const a = await withFiles('Bucket User'); const w = await worker('Bucket Worker'); const visitor = await login('Bucket Visitor');
    expect(await row('job_photos', a.photo)).toEqual({ storage: 's3', bytes: null });
    expect((await read(`photos/${a.photo}`))!.toString('latin1')).not.toContain('SECRET');
    expect(Buffer.from((await w.get(`/jobs/${a.job}/photos/${a.photo}`).expect(200)).body)).toEqual(await read(`photos/${a.photo}`));
    expect((await w.get(`/jobs/${a.job}/voice`).expect(200)).headers['content-type']).toBe('audio/wav');
    await visitor.get(`/jobs/${a.job}/voice`).expect(404);
    expect(await waiting()).toEqual([]);
  });

  it('copies what the database holds, compares it, and can run again', async () => {
    settings['S3_ENDPOINT'] = undefined; const a = await withFiles('Before The Bucket'); settings['S3_ENDPOINT'] = files.endpoint;
    expect((await row('job_photos', a.photo)).storage).toBe('db');
    await expect(down(() => storage.copyFromDatabase())).rejects.toThrow();
    expect((await row('job_photos', a.photo)).storage).toBe('db'); // Nothing counts as moved while the bucket is down.
    while (await storage.copyFromDatabase());
    const moved = await row('job_photos', a.photo); expect(moved.storage).toBe('s3'); expect(moved.bytes).toBeGreaterThan(0); // The database copy stays.
    expect((await read(`voices/${a.voice}`))!.length).toBe((await row('job_voices', a.voice)).bytes);
    expect(await storage.copyFromDatabase()).toBe(0);
    await down(() => a.client.get(`/jobs/${a.job}/voice`).expect(200)); // Until then the copy also covers a bucket that is down.
  });

  it('removes a database copy only when the bucket has the same file', async () => {
    settings['S3_ENDPOINT'] = undefined; const [good, lost] = [await withFiles('Good Copy'), await withFiles('Lost Copy')]; settings['S3_ENDPOINT'] = files.endpoint;
    while (await storage.copyFromDatabase());
    await destroy(`photos/${lost.photo}`);
    const total = await storage.dropDatabaseCopies(); expect(total.kept).toBe(1); expect(total.dropped).toBeGreaterThan(0);
    expect((await row('job_photos', good.photo)).bytes).toBeNull(); expect((await row('job_photos', lost.photo)).bytes).toBeGreaterThan(0);
    await good.client.get(`/jobs/${good.job}/photos/${good.photo}`).expect(200); await lost.client.get(`/jobs/${lost.job}/photos/${lost.photo}`).expect(200);
  });

  it('deletes the files with the account, even when the bucket was down at that moment', async () => {
    const [now, later] = [await withFiles('Leaves Now'), await withFiles('Leaves During Trouble')];
    await now.client.del('/me').expect(204); await maintain();
    expect(await read(`photos/${now.photo}`)).toBeNull(); expect(await read(`voices/${now.voice}`)).toBeNull();
    await down(async () => { await later.client.del('/me').expect(204); await maintain(); });
    expect(await read(`photos/${later.photo}`)).not.toBeNull(); expect(await waiting()).toEqual(expect.arrayContaining([`photos/${later.photo}`, `voices/${later.voice}`]));
    await maintain();
    expect(await read(`photos/${later.photo}`)).toBeNull(); expect(await read(`voices/${later.voice}`)).toBeNull(); expect(await waiting()).toEqual([]);
  });

  it('deletes the files 90 days after the job, and not a day before', async () => {
    const [old, recent] = [await withFiles('Old Job'), await withFiles('Recent Job')];
    for (const [a, days] of [[old, 91], [recent, 89]] as const) { await a.client.post(`/jobs/${a.job}/cancel`).expect(200); await db.query(`UPDATE jobs SET "createdAt" = now() - $2 * interval '1 day' WHERE id = $1`, [a.job, days]); }
    await maintain();
    expect(await read(`photos/${old.photo}`)).toBeNull(); expect(await read(`voices/${old.voice}`)).toBeNull(); expect(await row('job_photos', old.photo)).toBeUndefined();
    expect(await read(`photos/${recent.photo}`)).not.toBeNull(); expect(await read(`voices/${recent.voice}`)).not.toBeNull();
  });

  it('leaves nothing behind after a refused upload, a second recording or a removed photo', async () => {
    const a = await withFiles('Tidy');
    await upload(a.client, a.job, JPEG).expect(201); await upload(a.client, a.job, JPEG).expect(201); await upload(a.client, a.job, JPEG).expect(409);
    const [refused] = await db.query('SELECT key FROM file_removals WHERE "after" > now()') as Array<{ key: string }>;
    expect(await read(refused!.key)).not.toBeNull();
    await db.query(`UPDATE file_removals SET "after" = now()`); await storage.sweep(); expect(await read(refused!.key)).toBeNull(); // An hour later.
    const next = (await say(a.client, a.job, VOICE).expect(201)).body.voice.id as string; await a.client.del(`/jobs/${a.job}/photos/${a.photo}`).expect(200);
    await storage.sweep();
    expect(await read(`voices/${a.voice}`)).toBeNull(); expect(await read(`photos/${a.photo}`)).toBeNull(); expect(await read(`voices/${next}`)).not.toBeNull();
  });
});

/** Threats from docs/THREATS.md: every rule here has a refusal. */
describe('one person cannot reach another by changing an id', () => {
  type Layer = { route?: { path: string; methods: Record<string, boolean> } };
  /** Every route that takes an id and is not for staff. `alone` works on the caller's own list, so an id of someone else changes nothing for them. */
  const RULES: Record<string, { body?: object | Buffer; alone?: true; open?: true }> = {
    'GET /jobs/:id': {}, 'POST /jobs/:id/offers': { body: { price: 5000, etaMinutes: 30 } }, 'POST /jobs/:id/offers/:offerId/accept': {}, 'POST /jobs/:id/done': {}, 'POST /jobs/:id/cancel': {},
    'POST /jobs/:id/reviews': { body: { stars: 1, comment: 'Not my job' } }, 'GET /jobs/:id/messages': {}, 'POST /jobs/:id/messages': { body: { body: 'Let me in' } },
    'POST /jobs/:id/photos': {}, 'GET /jobs/:id/photos/:photoId': {}, 'DELETE /jobs/:id/photos/:photoId': {}, 'POST /jobs/:id/voice': {}, 'GET /jobs/:id/voice': {}, 'DELETE /jobs/:id/voice': {},
    'POST /billing/payments/:id/confirm': {}, 'POST /billing/gold/:id/confirm': {}, 'POST /alerts/:id/read': {}, 'DELETE /me/sessions/:id': {}, 'POST /support/:id/messages': { body: { body: 'Let me in too' } }, 'POST /support/:id/seen': {}, 'POST /support/:id/cancel': {}, 'GET /support/requests/:number': {},
    'GET /people/:id': { open: true }, 'GET /people/:id/photo/:photoId': { open: true },
    'PUT /me/blocked/:id': { alone: true }, 'DELETE /me/blocked/:id': { alone: true }, 'PUT /me/saved/:id': { alone: true }, 'DELETE /me/saved/:id': { alone: true }, 'DELETE /me/waits/:category': { alone: true }, 'PUT /me/saved-jobs/:id': {}, 'DELETE /me/saved-jobs/:id': { alone: true },
    'PUT /me/experiences/:id': { body: { title: 'Changed', employer: '', from: '2020-01', to: null, description: '' } }, 'DELETE /me/experiences/:id': {}, 'DELETE /me/certificates/:id': {}, 'POST /me/endorsements/:id/show': {}, 'POST /me/endorsements/:id/hide': {}, 'POST /endorsements/:id/report': { body: { details: 'Let me see it' } },
    // The end of these addresses is a secret the worker shares. profiles.e2e-spec.ts tests who may use them.
    'GET /endorse/:token': { open: true }, 'POST /endorse/:token': { open: true }, 'GET /public/workers/:slug': { open: true }, 'GET /public/workers/:slug/photo': { open: true }, 'GET /public/invites/:code': { open: true }, // A code gives a first name: invites.e2e-spec.ts.
  };
  const routes = () => (app.getHttpAdapter().getInstance() as { router: { stack: Layer[] } }).router.stack.flatMap((l) => (l.route?.path.startsWith('/v1/') && l.route.path.includes(':') && !l.route.path.startsWith('/v1/admin') ? Object.keys(l.route.methods).map((m) => `${m.toUpperCase()} ${l.route!.path.slice(3)}`) : []));
  /** Everything a stranger could damage. The server itself notes when it sent an email. */
  const everything = async () => Object.fromEntries(await Promise.all(['jobs', 'offers', 'messages', 'reviews', 'reports', 'job_photos', 'job_voices', 'payments', 'subscriptions', 'gold_months', 'support_tickets', 'support_messages', 'refresh_tokens', 'alerts', 'experiences', 'certificates', 'endorsements', 'endorsement_reports', 'invites', 'point_entries', 'saved_jobs'].map(async (t) => [t, (await db.query(`SELECT md5(string_agg(r, ',' ORDER BY r)) AS sum FROM (SELECT (to_jsonb(x) - '{mailedAt,mailTries,mailAfter,updatedAt}'::text[])::text AS r FROM ${t} x) y`))[0].sum as string])));

  it('has a rule for every route with an id, and each refuses a stranger without a trace', async () => {
    expect(routes().toSorted()).toEqual(Object.keys(RULES).toSorted());
    const [client, w, stranger] = [await login('Owner One'), await worker('Worker One'), await worker('Stranger One')];
    const { body: j } = await client.post('/jobs', job).expect(201);
    const { body: withPhoto } = await upload(client, j.id, JPEG).expect(201); await say(client, j.id, VOICE).expect(201);
    const { body: offered } = await w.post(`/jobs/${j.id}/offers`, { price: 9000, etaMinutes: 30 }).expect(201);
    await client.post(`/jobs/${j.id}/offers/${offered.offers[0].id}/accept`).expect(200);
    await client.post(`/jobs/${j.id}/messages`, { body: 'The gate is blue' }).expect(201);
    const { body: pay } = await w.post('/billing/checkout', { plan: 'weekly' }).expect(201);
    const { body: gold } = await w.post('/billing/gold', { amount: 10_000 }).expect(201);
    const [session] = await db.query('SELECT "familyId" AS id FROM refresh_tokens WHERE "userId" = $1', [client.id]);
    const { body: ticket } = await api().post('/v1/support').set('authorization', `Bearer ${client.tokens.accessToken}`).send({ topic: 'job', message: 'Please help me with this job', email: client.email, locale: 'en', requestKey: randomUUID() }).expect(201);
    const [alert] = await db.query('SELECT id FROM alerts WHERE "userId" = $1', [client.id]);
    const past = (await w.post('/me/experiences', { title: 'Plumber', employer: '', from: '2020-01', to: null, description: '' }).expect(200)).body.experience[0].id as string;
    const paper = (await w.post('/me/certificates', { name: 'Level 2', school: 'A school', year: 2020 }).expect(200)).body.certificates[0].id as string;
    await client.post(`/endorse/${(await w.post('/me/endorse-link').expect(200)).body.endorseToken}`, { relation: 'client', skills: ['plumbing'], note: 'Good and quick work' }).expect(204);
    const praise = (await w.get('/me/profile').expect(200)).body.endorsements[0].id as string;
    const before = await everything();
    for (const [route, rule] of Object.entries(RULES)) {
      const [method, path] = route.split(' ') as [string, string];
      if (rule.open || rule.alone) continue;
      const id = path.startsWith('/alerts') ? alert.id : path.startsWith('/billing/gold') ? gold.id : path.startsWith('/billing') ? pay.id : path.startsWith('/me/sessions') ? session.id : path.startsWith('/support') ? ticket.id : path.includes('/experiences') ? past : path.includes('/certificates') ? paper : path.includes('/endorsements') ? praise : j.id;
      const url = path.replace(':number', String(ticket.number)).replace(':id', id).replace(':offerId', offered.offers[0].id).replace(':photoId', withPhoto.photos[0]);
      const res = method === 'POST' && path.endsWith('/photos') ? await upload(stranger, j.id, JPEG) : method === 'POST' && path.endsWith('/voice') ? await say(stranger, j.id, VOICE) : method === 'GET' ? await stranger.get(url) : method === 'DELETE' ? await stranger.del(url) : method === 'PUT' ? await stranger.put(url, (rule.body as object) ?? {}) : await stranger.post(url, (rule.body as object) ?? {});
      expect([403, 404, 409], `${route}: ${res.status} ${JSON.stringify(res.body)}`).toContain(res.status);
      expect(JSON.stringify(res.body), route).not.toMatch(/gate is blue|\+25078|30\.12624/);
    }
    const { REPORT_REASONS } = await import('@pointme/shared'); await stranger.post('/reports', { jobId: j.id, reason: REPORT_REASONS[0] }).expect(404);
    expect(await everything()).toEqual(before);
  });
  it('shows a stranger a profile without email, phone or place, and nothing of a suspended person', async () => {
    const [w, stranger] = [await worker('Seen Worker'), await login('Looking')];
    const { body } = await stranger.get(`/people/${w.id}`).expect(200);
    expect(JSON.stringify(body)).not.toMatch(new RegExp(`example\\.com|${w.phone.slice(1)}|30\\.12624`));
    await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [w.id]); await stranger.get(`/people/${w.id}`).expect(404);
  });
  it('changes only the caller’s own lists', async () => {
    const [a, b, w] = [await login('List A'), await login('List B'), await worker('Listed')];
    await a.put(`/me/saved/${w.id}`, {}).expect(204); await b.del(`/me/saved/${w.id}`); await b.put(`/me/blocked/${a.id}`, {}).expect(204); await a.del(`/me/blocked/${b.id}`);
    expect(await db.query('SELECT 1 FROM blocks WHERE "blockerId" = $1', [b.id])).toHaveLength(1);
    expect((await a.get('/me/saved').expect(200)).body).toHaveLength(1);
  });
  it('refuses a token with a changed signature, an empty one, and one of a suspended person', async () => {
    const p = await login('Token Test'); const [head, body] = p.tokens.accessToken.split('.');
    const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${body}.`;
    for (const bad of [`${head}.${body}.AAAA`, none, 'x', '']) await as(bad).get('/me').expect(401);
    await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [p.id]); expect([401, 403]).toContain((await p.get('/me')).status);
  });
  it('sends the security headers, and hides what runs behind it', async () => {
    const { headers } = await api().get('/health').expect(200);
    expect(headers).toMatchObject({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN' }); expect(headers['strict-transport-security']).toContain('max-age='); expect(headers['content-security-policy']).toContain("default-src 'self'"); expect(headers['x-powered-by']).toBeUndefined();
    expect((await api().get('/v1/site').set('origin', 'https://evil.example')).headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });
});

describe('errors', () => {
  const problems = async () => { const { ProblemsService } = await import('../src/problems/problems.js'); return app.get(ProblemsService); };
  const mails: Array<{ to: string; text: string }> = []; let works = true;
  beforeAll(() => { vi.spyOn(app.get(EmailService), 'send').mockImplementation(async (to: string, _: string, text: string) => { if (works) mails.push({ to, text }); return works; }); });
  beforeEach(async () => { mails.length = 0; works = true; await db.query('DELETE FROM problems'); await db.query(`DELETE FROM marks WHERE "key" = 'warning'`); });
  const add = (n: number, source: string, ago = '1 minute') => db.query(`INSERT INTO problems (source, what, place, version, "createdAt") SELECT $2, 'TypeError', '/app', 'x', now() - $3::interval FROM generate_series(1, $1)`, [n, source, ago]);

  it('writes one line for each request, with nothing personal, and matches an error to its request', async () => {
    const { Logger } = await import('@nestjs/common'); const lines: string[] = [];
    const spies = (['log', 'error'] as const).map((k) => vi.spyOn(Logger.prototype, k).mockImplementation((m: unknown) => { lines.push(String(m)); }));
    const { UsersService } = await import('../src/users/users.js'); const p = await login('Aline Secret');
    const broken = vi.spyOn(app.get(UsersService), 'profile').mockRejectedValue(new Error('No row for "Aline Secret" +250788123456'));
    const { body, headers } = await p.get(`/people/${p.id}`).expect(500); broken.mockRestore();
    await p.get('/jobs/nearby?q=Aline+Secret'); await api().get('/v1/nothing/0788123456').expect(404); await p.post('/jobs', { title: 'Aline Secret' }).expect(422);
    await vi.waitFor(async () => expect(await db.query('SELECT 1 FROM problems')).toHaveLength(1));
    spies.forEach((s) => s.mockRestore());
    const all = lines.join('\n'); expect(all).not.toMatch(/Aline|788123456|example\.com/); expect(all).not.toContain(p.tokens.accessToken); expect(all).not.toContain(p.id);
    const line = lines.map((l) => { try { return JSON.parse(l) as Record<string, unknown>; } catch { return {}; } }).find((l) => l['requestId'] === body.requestId && l['route']);
    expect(line).toMatchObject({ requestId: headers['x-request-id'], method: 'GET', route: '/v1/people/:id', status: 500, version: 'local' }); expect(Date.parse(line!['at'] as string)).toBeGreaterThan(0);
    expect((await db.query('SELECT source, what, place, "requestId" FROM problems'))[0]).toEqual({ source: 'server', what: 'Error', place: 'GET /v1/people/:id', requestId: body.requestId });
  });
  it('takes a report from the website and the app, also signed out, and drops what is personal', async () => {
    await api().post('/v1/problems').send({ source: 'app', what: 'RangeError: Aline', place: '/job/0788123456?q=Aline', version: '1.8.0' }).expect(204);
    await api().post('/v1/problems').send({ source: 'server', what: 'x', place: '/', version: '1' }).expect(422);
    expect((await db.query('SELECT source, what, place FROM problems'))[0]).toEqual({ source: 'app', what: 'RangeError', place: '/job/#' });
    await add(500, 'web'); await api().post('/v1/problems').send({ source: 'app', what: 'Error', place: '/', version: '1' }).expect(204);
    expect((await db.query('SELECT count(*)::int AS n FROM problems'))[0].n).toBe(501); // Full for today.
  });
  it('warns the super admin when errors rise, once an hour, and tries again when the email fails', async () => {
    const svc = await problems(); await add(4, 'server'); await add(20, 'web'); expect(await svc.watch()).toBe(0);
    await add(1, 'server'); works = false; expect(await svc.watch()).toBe(0); works = true;
    expect((await Promise.all([svc.watch(), svc.watch()])).toSorted()).toEqual([0, 1]);
    expect(mails).toHaveLength(1); expect(mails[0]!.to).toBe('owner@example.com'); expect(mails[0]!.text).toContain('TypeError'); expect(await svc.watch()).toBe(0);
    await db.query(`UPDATE marks SET "at" = now() - interval '61 minutes' WHERE "key" = 'warning'`); expect(await svc.watch()).toBe(1);
  });
  it('stays quiet when the errors are as many as usual', async () => { await add(600, 'server', '5 hours'); await add(6, 'server'); expect(await (await problems()).watch()).toBe(0); });
  it('shows staff the errors, the release and the backup, and forgets old errors', async () => {
    const boss = await login('System Reader'); await db.query('UPDATE users SET role = $2, "isAdmin" = true WHERE id = $1', [boss.id, 'admin']);
    await add(2, 'server'); await add(1, 'web', '31 days'); await db.query(`INSERT INTO marks ("key", "at") VALUES ('backup', '2026-12-27T01:30:00Z')`);
    const { body } = await boss.get('/admin/health').expect(200);
    expect(body).toMatchObject({ version: 'local', problemsToday: 2, backupAt: '2026-12-27T01:30:00.000Z', warnedAt: null }); expect(body.releasedAt).toBeTruthy(); expect(body.databaseMb).toBeGreaterThan(0); expect(body.problems).toHaveLength(3);
    expect(await (await problems()).forgetOld()).toBe(1);
  });
});

it('lets everyone send offers and takes no payment while plans are free', async () => {
  const { config } = await import('../src/config.js'); const c = config() as { PLANS_FREE: boolean };
  const [client, w] = [await login('Launch Client'), await worker('Launch Worker')];
  await db.query('UPDATE worker_profiles SET "jobsCompleted" = 5 WHERE "userId" = $1', [w.id]);
  const { body: j } = await client.post('/jobs', job).expect(201); const offer = () => w.post(`/jobs/${j.id}/offers`, { price: 9000, etaMinutes: 30 });
  await offer().expect(402); expect((await w.get('/me')).body).toMatchObject({ needsPlan: true, plansFree: false });
  c.PLANS_FREE = true;
  try {
    expect((await w.get('/me')).body).toMatchObject({ needsPlan: false, plansFree: true }); expect((await api().get('/v1/site')).body.plansFree).toBe(true);
    expect((await w.post('/billing/checkout', { plan: 'weekly' }).expect(409)).body.code).toBe('PLANS_FREE'); expect(await db.query('SELECT 1 FROM payments WHERE "userId" = $1', [w.id])).toHaveLength(0);
    await offer().expect(201);
  } finally { c.PLANS_FREE = false; }
  expect((await w.get('/me')).body.needsPlan).toBe(true);
});
