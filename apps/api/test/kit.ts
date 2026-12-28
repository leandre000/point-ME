import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { CATALOG_HEADER, CATALOG_VERSION, type Tokens } from '@pointme/shared';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll } from 'vitest';

process.env['DATABASE_URL'] = process.env['TEST_DATABASE_URL'] ?? process.env['DATABASE_URL'];
process.env['JWT_SECRET'] ??= 'test-secret-test-secret-test-secret-1234';
process.env['OTP_PEPPER'] ??= 'test-pepper-test-pepper';
process.env['NODE_ENV'] = 'test';
process.env['SUPER_ADMIN_EMAIL'] = 'owner@example.com';

/** Our server on an empty database, for one file of tests. Emails, SMS and phone alerts are kept here instead of sent. */
export let app: NestExpressApplication;
export let db: DataSource;
export const codes = new Map<string, string>();
export const mails: Array<{ to: string; text: string }> = [];
export const pushed: Array<{ to: string; body: string; data: Record<string, string> }> = [];
export const KIMIRONKO = { lat: -1.93781, lng: 30.12624 };
export const job = { category: 'plumbing', title: 'Kitchen pipe is leaking', suggestedPrice: 8000, urgency: 'today', area: 'Kimironko', ...KIMIRONKO };

export function useServer(): void {
  beforeAll(async () => {
    const { AppModule } = await import('../src/app.module.js');
    const { setup } = await import('../src/setup.js');
    const { EmailService, PushService, SmsService } = await import('../src/integrations/integrations.js');
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SmsService).useValue({ code: (_: string, random: string) => random, send: async (to: string, text: string) => { codes.set(to, text.slice(0, 6)); } })
      .overrideProvider(EmailService).useValue({ check: () => undefined, isTest: (to: string) => /^person\d+@/.test(to), code: (_: string, random: string) => random, sendCode: async (to: string, code: string) => { codes.set(to, code); }, send: async (to: string, _subject: string, text: string) => { mails.push({ to, text }); return true; } })
      .overrideProvider(PushService).useValue({ send: async (rows: typeof pushed) => { pushed.push(...rows); return rows.filter((r) => r.to.includes('gone')).map((r) => r.to); } }).compile();
    app = mod.createNestApplication<NestExpressApplication>();
    setup(app);
    db = app.get(DataSource);
    await db.dropDatabase();
    await db.query('DROP FUNCTION IF EXISTS audit_logs_are_permanent() CASCADE');
    await db.runMigrations();
    const { ThrottlerStorage } = await import('@nestjs/throttler');
    (app.get(ThrottlerStorage) as { increment: unknown }).increment = async () => ({ totalHits: 1, timeToExpire: 1, isBlocked: false, timeToBlockExpire: 0 });
    await app.listen(0);
  });
  afterAll(async () => { await app?.close(); });
}
export const api = () => request(app.getHttpServer());
export const as = (token: string, version = String(CATALOG_VERSION)) => ({
  get: (p: string) => api().get(`/v1${p}`).set('authorization', `Bearer ${token}`).set(CATALOG_HEADER, version),
  post: (p: string, b: object = {}) => api().post(`/v1${p}`).set('authorization', `Bearer ${token}`).send(b),
  put: (p: string, b: object = {}) => api().put(`/v1${p}`).set('authorization', `Bearer ${token}`).set(CATALOG_HEADER, version).send(b),
  patch: (p: string, b: object) => api().patch(`/v1${p}`).set('authorization', `Bearer ${token}`).send(b),
  del: (p: string) => api().delete(`/v1${p}`).set('authorization', `Bearer ${token}`),
});
/** An id that belongs to nobody. */
export const NOBODY = '00000000-0000-4000-8000-000000000000';
let n = 0;
export async function login(name: string) {
  const phone = `+25078${String(1_000_000 + ++n)}`;
  const email = `person${n}@example.com`;
  await api().post('/v1/auth/otp').send({ email }).expect(200);
  const { body } = await api().post('/v1/auth/verify').send({ email, code: codes.get(email) }).expect(200);
  const me = as((body as Tokens).accessToken);
  const { body: profile } = await me.patch('/me', { name, contactPhone: phone }).expect(200);
  return { ...me, id: (profile as { id: string }).id, name, phone, email, tokens: body as Tokens };
}
/** As if this person had given the password for the staff pages. passwords.e2e-spec.ts tests the door itself. */
export const openStaffPages = (id: string) => db.query('UPDATE refresh_tokens SET "staffAt" = now() WHERE "userId" = $1', [id]);
export type Actor = Awaited<ReturnType<typeof login>>;
export async function worker(name: string, verified = true, skills = ['plumbing', 'painting']) {
  const w = await login(name);
  await w.put('/me/worker', { headline: 'Pipes and taps', skills, ...KIMIRONKO }).expect(200);
  if (verified) await db.query('UPDATE worker_profiles SET "idVerifiedAt" = now() WHERE "userId" = $1', [w.id]);
  return w;
}
export async function matched(client: Actor, w: Actor, price = 9000): Promise<string> {
  const { body: j } = await client.post('/jobs', job).expect(201) as { body: { id: string } };
  const { body: o } = await w.post(`/jobs/${j.id}/offers`, { price, etaMinutes: 30 }).expect(201) as { body: { offers: Array<{ id: string }> } };
  await client.post(`/jobs/${j.id}/offers/${o.offers[0]!.id}/accept`).expect(200);
  return j.id;
}
export async function finish(client: Actor, w: Actor, price = 9000): Promise<string> { const id = await matched(client, w, price); await w.post(`/jobs/${id}/done`).expect(200); await client.post(`/jobs/${id}/done`).expect(200); return id; }
