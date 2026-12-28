/**
 * Runs the core flow for every role against a running test site.
 * API_URL=https://... SANDBOX_CODE=... node scripts/smoke.mjs
 * With WEB_URL=https://... instead of API_URL, everything goes through the website and its cookies.
 * Uses the test accounts only. staff@pointme.test must be staff (docs/RUNBOOK.md).
 */
const { API_URL, WEB_URL, SANDBOX_CODE } = process.env;
if (!(API_URL || WEB_URL) || !SANDBOX_CODE) throw new Error('Set SANDBOX_CODE, and API_URL or WEB_URL.');
const base = WEB_URL ? `${WEB_URL}/api` : `${API_URL}/v1`;
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${JSON.stringify(detail)}`}`); };
async function call(token, method, path, body) {
  const file = body instanceof Uint8Array;
  const fileType = file && body[0] === 0x52 ? 'audio/wav' : 'image/jpeg'; // RIFF, or a photo.
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(`${base}${path}`, { method, headers: { ...(body ? { 'content-type': file ? fileType : 'application/json' } : {}), ...(token ? { [WEB_URL ? 'cookie' : 'authorization']: WEB_URL ? token : `Bearer ${token}` } : {}) }, body: file ? body : body && JSON.stringify(body), signal: AbortSignal.timeout(75_000) });
      return { status: r.status, cookies: r.headers.getSetCookie(), body: r.headers.get('content-type')?.includes('json') ? await r.json() : new Uint8Array(await r.arrayBuffer()) };
    } catch (e) {
      // A failed name lookup or connection never reached the server, so any request may be sent again. Other failures only repeat reads.
      const unsent = ['EAI_AGAIN', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT'].includes(e.cause?.code);
      if (attempt === 6 || (!unsent && method === 'POST')) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}
/** The status of a page. Only a dropped connection is tried again, never a wrong answer. */
async function opens(page, cookie) {
  for (let attempt = 1; ; attempt++) {
    try { return (await fetch(WEB_URL + page, { headers: { cookie } })).status; } catch (e) { if (attempt === 6) throw e; await new Promise((r) => setTimeout(r, 1500)); }
  }
}
async function login(email, name, number) {
  const sent = await call(null, 'POST', '/auth/otp', { email });
  if (sent.status !== 200 && sent.body.code !== 'OTP_TOO_SOON') throw new Error(`Code for ${name}: ${sent.body.code}`);
  const { status, body, cookies } = await call(null, 'POST', '/auth/verify', { email, code: SANDBOX_CODE });
  if (status !== 200) throw new Error(`Sign in for ${name}: ${body.code}`);
  const as = (method, path, b) => call(WEB_URL ? cookies.map((c) => c.split(';')[0]).join('; ') : body.accessToken, method, path, b);
  const me = await as('GET', '/me');
  if (!me.body.name || (me.body.name.startsWith('Test ') && me.body.name !== name)) await as('PATCH', '/me', { name, locale: 'en' });
  if (!me.body.contactPhone) await as('PATCH', '/me', { contactPhone: number });
  return { as, id: me.body.id, isAdmin: me.body.isAdmin, tokens: body, cookies };
}
const place = { lat: -1.93781, lng: 30.12624 };
const [staff, client, worker, rival] = await Promise.all([login('staff@pointme.test', 'Diane (test)', '0780000001'), login('client@pointme.test', 'Aline (test)', '0780000002'), login('worker@pointme.test', 'Jean (test)', '0780000003'), login('worker2@pointme.test', 'Eric (test)', '0780000004')]);
check('four accounts sign in', true);
// A run that was cut off leaves its job behind. Only this script's own jobs are cancelled.
for (const j of (await client.as('GET', '/jobs/mine')).body) if (j.title.startsWith('Smoke test') && ['open', 'matched'].includes(j.status) && j.role === 'client') { await client.as('POST', `/jobs/${j.id}/cancel`, {}); console.log(`      cleared a job left by an earlier run`); }
check('the staff account is staff', staff.isAdmin);
// Nobody signs in by phone, and an address nobody listed never gets the shared code.
const site = (await call(null, 'GET', '/site')).body;
console.log(`      sign-in switched on: ${site.email ? 'email' : 'none'}${site.google ? ', Google' : ''}`);
check('sign-in by phone is off', (await call(null, 'POST', '/auth/otp', { phone: '0780000002' })).body.code === 'SMS_OFF');
check('the test code opens no other account', (await call(null, 'POST', '/auth/verify', { email: 'nobody@pointme.test', code: SANDBOX_CODE })).status === 401);
const google = await fetch(WEB_URL ? `${WEB_URL}/login/google` : `${API_URL}/v1/auth/google/start?to=app&challenge=${'c'.repeat(43)}`, { redirect: 'manual' });
check('Google sign-in starts, or says it is off', WEB_URL ? google.status === 307 : site.google ? google.headers.get('location')?.startsWith('https://accounts.google.com/') : google.status === 503, google.status);
check('a made-up Google answer is refused', [401, 404].includes((await call(null, 'POST', '/auth/google', { code: 'x'.repeat(43), verifier: 'y'.repeat(43) })).status));
for (const w of [worker, rival]) { const r = await w.as('PUT', '/me/worker', { headline: 'Pipes and taps (test account)', skills: ['plumbing'], ...place }); check('worker profile saves', r.status === 200, r.body); check('staff confirms ID', (await staff.as('POST', `/admin/workers/${w.id}/verify`, { reason: 'Smoke test' })).status === 204); }
check('client cannot open staff tools', (await client.as('GET', '/admin/reports')).status === 403);

for (const w of [worker, rival]) { const m = (await w.as('GET', '/me')).body; if (m.needsPlan) { const p = await w.as('POST', '/billing/checkout', { plan: 'weekly' }); check('sandbox plan is granted when needed', (await w.as('POST', `/billing/payments/${p.body.id}/confirm`)).body.status === 'paid'); } }
const draft = await client.as('POST', '/ai/draft-job', { text: 'Smoke test: kitchen pipe is leaking' });
check('plain words become a plumbing job', draft.body.category === 'plumbing', draft.body);
const form = { category: 'plumbing', title: 'Smoke test: pipe leaking', suggestedPrice: 8000, urgency: 'today', area: 'Kimironko', requestKey: crypto.randomUUID(), ...place };
const posted = await client.as('POST', '/jobs', form); const id = posted.body.id;
check('client posts a job', posted.status === 201, posted.body);
check('sending the form twice makes one job', (await client.as('POST', '/jobs', form)).body.id === id);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 2, 0xff, 0xda, 0, 4, 1, 2, 9, 9, 0xff, 0xd9]);
const withPhoto = await client.as('POST', `/jobs/${id}/photos`, jpeg);
check('photo is stored', withPhoto.body.photos?.length === 1, withPhoto.body);
const seen = (await worker.as('GET', `/jobs/nearby?lat=${place.lat}&lng=${place.lng}&radiusKm=5`)).body.find((j) => j.id === id);
check('worker finds the job without the exact place', seen && !seen.exactLocation && seen.lat !== place.lat && seen.contactPhone === null, seen);
check('worker can open the photo', (await worker.as('GET', `/jobs/${id}/photos/${withPhoto.body.photos[0]}`)).status === 200);
const split = (await worker.as('POST', `/jobs/${id}/offers`, { price: 9000, materials: 3500, etaMinutes: 30 })).body.offers[0];
const o1 = split.id;
// Three seconds of a tone, as the website sends it: mono mu-law WAV.
const tone = Buffer.alloc(58 + 24_000, 0xff);
tone.write('RIFF', 0); tone.writeUInt32LE(tone.length - 8, 4); tone.write('WAVEfmt ', 8); tone.writeUInt32LE(18, 16); tone.writeUInt16LE(7, 20); tone.writeUInt16LE(1, 22); tone.writeUInt32LE(8000, 24); tone.writeUInt32LE(8000, 28); tone.writeUInt16LE(1, 32); tone.writeUInt16LE(8, 34); tone.writeUInt16LE(0, 36);
tone.write('fact', 38); tone.writeUInt32LE(4, 42); tone.writeUInt32LE(24_000, 46); tone.write('data', 50); tone.writeUInt32LE(24_000, 54);
for (let i = 58; i < tone.length; i += 1) tone[i] = i % 16 < 8 ? 0x90 : 0x10;
check('voice note is stored', (await client.as('POST', `/jobs/${id}/voice`, tone)).body.voice?.seconds === 3);
check('a worker nearby can hear it, unchanged', Buffer.compare(Buffer.from((await rival.as('GET', `/jobs/${id}/voice`)).body), tone) === 0);
check('an offer keeps labour and materials apart', split.price === 9000 && split.materials === 3500);
const rivalView = (await rival.as('POST', `/jobs/${id}/offers`, { price: 7000, etaMinutes: 60 })).body;
const o2 = rivalView.offers[0].id;
check('a worker sees only their own offer', rivalView.offers.length === 1);
const race = await Promise.all([o1, o2].map((o) => client.as('POST', `/jobs/${id}/offers/${o}/accept`)));
check('two accepts at once give one match', race.map((r) => r.status).sort().join() === '200,409', race.map((r) => r.status));
const winner = race[0].status === 200 ? worker : rival; const loser = winner === worker ? rival : worker;
check('after the choice only that worker can hear the voice note', (await winner.as('GET', `/jobs/${id}/voice`)).status === 200 && (await loser.as('GET', `/jobs/${id}/voice`)).status === 404);
const won = (await winner.as('GET', `/jobs/${id}`)).body;
check('the chosen worker sees the exact place and phone', won.exactLocation && won.lat === place.lat && won.contactPhone === '+250780000002');
check('the other worker does not', (await loser.as('GET', `/jobs/${id}`)).body.contactPhone === null);
check('chat works', (await winner.as('POST', `/jobs/${id}/messages`, { body: 'On my way' })).status === 201 && (await client.as('GET', `/jobs/${id}/messages`)).body.length === 1);
check('the other worker cannot read it', (await loser.as('GET', `/jobs/${id}/messages`)).status === 404);
check('one side alone does not complete', (await winner.as('POST', `/jobs/${id}/done`)).body.status === 'matched');
check('both sides complete the job', (await client.as('POST', `/jobs/${id}/done`)).body.status === 'completed');
check('client reviews once', (await client.as('POST', `/jobs/${id}/reviews`, { stars: 5, comment: 'Smoke test' })).status === 201 && (await client.as('POST', `/jobs/${id}/reviews`, { stars: 1 })).status === 409);
check('alerts are stored', (await client.as('GET', '/alerts')).body.some((a) => a.key === 'alertCompleted' || a.key === 'alertConfirmed'));

check('client saves the worker', (await client.as('PUT', `/me/saved/${winner.id}`, {})).status === 204 && (await client.as('GET', '/me/saved')).body.some((p) => p.id === winner.id));
const startsAt = new Date(Date.now() + 48 * 3_600_000).toISOString();
const again = await client.as('POST', '/jobs', { ...form, requestKey: crypto.randomUUID(), title: 'Smoke test: ask again', urgency: 'flexible', startsAt, askedWorkerId: winner.id });
check('client asks the same worker for a chosen day', again.body.startsAt === startsAt, again.body);
const asked = async (w) => (await w.as('GET', `/jobs/${again.body.id}`)).body.askedForMe;
check('only that worker is told they were asked', (await asked(winner)) === true && (await asked(loser)) === false);
await client.as('POST', `/jobs/${again.body.id}/cancel`, {});
check('client removes the saved worker', (await client.as('DELETE', `/me/saved/${winner.id}`)).status === 204);

const second = (await client.as('POST', '/jobs', { ...form, requestKey: crypto.randomUUID(), title: 'Smoke test: report flow' })).body.id;
const free = !(await winner.as('GET', '/me')).body.needsPlan ? winner : loser;
const offer = (await free.as('POST', `/jobs/${second}/offers`, { price: 5000, etaMinutes: 30 })).body.offers?.[0]?.id;
await client.as('POST', `/jobs/${second}/offers/${offer}/accept`);
check('client reports a problem', (await client.as('POST', '/reports', { jobId: second, reason: 'other', details: 'Smoke test' })).status === 201);
check('the worker cannot close it', (await free.as('POST', `/jobs/${second}/cancel`)).status === 409);
const report = (await staff.as('GET', '/admin/reports')).body.find?.((r) => r.jobId === second);
check('staff resolves it', report && (await staff.as('POST', `/admin/reports/${report.id}/resolve`, { note: 'Smoke test', outcome: 'cancelled' })).status === 204);
check('the job is closed', (await client.as('GET', `/jobs/${second}`)).body.status === 'cancelled');
if (WEB_URL) {
  check('the session is kept away from scripts', !client.tokens.accessToken && client.cookies.length === 2 && client.cookies.every((c) => /httponly/i.test(c) && /secure/i.test(c) && /samesite/i.test(c)));
  const cookie = client.cookies.map((c) => c.split(';')[0]).join('; ');
  for (const page of ['/', '/login', '/app', '/app/new', '/app/work', '/plan', '/gold', '/privacy', '/terms', '/get', '/help', '/delete-account', '/sitemap.xml', '/manifest.webmanifest', '/app/qr.svg']) check(`page ${page} opens`, (await opens(page, cookie)) === 200);
  await client.as('POST', '/auth/logout');
  check('signing out ends the session', (await call(cookie.split('; ').find((c) => c.startsWith('pm_refresh')), 'GET', '/me')).status === 401);
} else {
const renewed = await call(null, 'POST', '/auth/refresh', { refreshToken: client.tokens.refreshToken });
check('session renews, and the old token stops working', renewed.status === 200 && (await call(null, 'POST', '/auth/refresh', { refreshToken: client.tokens.refreshToken })).status === 401);
}
console.log(failed ? `${failed} FAILED` : 'ALL PASSED'); process.exitCode = failed ? 1 : 0;
