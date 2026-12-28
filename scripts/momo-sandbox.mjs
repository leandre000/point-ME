/**
 * Creates MTN MoMo sandbox access and tries one payment. No real money exists in the sandbox.
 * $env:MOMO_SUBSCRIPTION_KEY = "<primary key of your Collections subscription>"; node scripts/momo-sandbox.mjs
 * With --cases it only tries what MTN's test numbers answer (refused, cancelled, run out, slow) and changes nothing.
 * Copies the settings for Render to the clipboard, so the keys never stay on the screen. Do not commit or share them.
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const key = process.env.MOMO_SUBSCRIPTION_KEY;
if (!key) { console.error('Set MOMO_SUBSCRIPTION_KEY first: the primary key of your Collections subscription.'); process.exit(1); }
if (!/^[0-9a-f]{32}$/i.test(key)) { console.error("That is not a key: it must be 32 letters and digits. On the MTN page, press Show first, then copy it."); process.exit(1); }
const base = process.env.MOMO_BASE_URL ?? 'https://sandbox.momodeveloper.mtn.com';
const host = 'pointme-api-staging.onrender.com';
const stop = (message) => { console.error(message); process.exit(1); };
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
/** Tries again when the connection drops. The same ID goes out each time, so MTN never makes two: 409 then means the first try had arrived. */
async function call(step, method, path, headers = {}, body) {
  for (let attempt = 1; ; attempt++) {
    let r; let text;
    try {
      r = await fetch(base + path, { method, headers: { 'ocp-apim-subscription-key': key, 'content-type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) });
      text = await r.text();
    } catch (e) {
      const why = e.cause?.code ?? e.name;
      if (attempt === 6) stop(`${step}: no connection to MTN after 6 tries (${why}). Your key is fine so far. Try another network, such as your phone's hotspot, and turn off any VPN.`);
      console.log(`${step}: the connection dropped (${why}). Trying again, ${attempt} of 5.`);
      await pause(attempt * 1500);
      continue;
    }
    if (r.status === 409 && attempt > 1) return {};
    if (!r.ok) stop(`${step} was refused: ${r.status} ${text.slice(0, 300)}${r.status === 401 ? '\nCheck that this is the primary key of the Collections product.' : ''}`);
    return text ? JSON.parse(text) : {};
  }
}
const user = randomUUID();
await call('Creating the API user', 'POST', '/v1_0/apiuser', { 'x-reference-id': user }, { providerCallbackHost: host });
const { apiKey } = await call('Creating the API key', 'POST', `/v1_0/apiuser/${user}/apikey`);
const { access_token: token } = await call('Getting a token', 'POST', '/collection/token/', { authorization: `Basic ${Buffer.from(`${user}:${apiKey}`).toString('base64')}` });
const auth = { authorization: `Bearer ${token}`, 'x-target-environment': 'sandbox' };
if (process.argv.includes('--cases')) {
  // MTN's own test numbers. What each one answers has changed before, so the answers are shown, not assumed.
  const phones = { 'Any other number': '250780000003', 46733123450: '46733123450', 46733123451: '46733123451', 46733123452: '46733123452', 46733123453: '46733123453', 46733123454: '46733123454' };
  const seen = await Promise.all(Object.entries(phones).map(async ([name, partyId]) => {
    const id = randomUUID();
    await call(name, 'POST', '/collection/v1_0/requesttopay', { ...auth, 'x-reference-id': id }, { amount: '1000', currency: 'EUR', externalId: id, payer: { partyIdType: 'MSISDN', partyId }, payerMessage: 'PointMe test', payeeNote: 'PointMe test' });
    let r = { status: 'PENDING' };
    for (let i = 0; i < 10 && r.status === 'PENDING'; i++) { await pause(2000); r = await call(name, 'GET', `/collection/v1_0/requesttopay/${id}`, auth); }
    return [name, r.status, typeof r.reason === 'string' ? r.reason : r.reason?.code ?? ''];
  }));
  for (const [name, status, reason] of seen) console.log(`${name.padEnd(18)} ${status} ${reason}`);
  const statuses = seen.map(([, s]) => s);
  const known = statuses.every((s) => ['SUCCESSFUL', 'FAILED', 'PENDING'].includes(s));
  console.log(known && statuses.includes('SUCCESSFUL') && statuses.includes('FAILED') ? 'PointMe understands every answer.' : 'Something new: send me this list. It holds no secret.');
  process.exit(0);
}
const pay = randomUUID();
await call('Asking for a payment', 'POST', '/collection/v1_0/requesttopay', { ...auth, 'x-reference-id': pay }, { amount: '1000', currency: 'EUR', externalId: pay, payer: { partyIdType: 'MSISDN', partyId: '250780000003' }, payerMessage: 'PointMe test', payeeNote: 'PointMe test' });
let status = 'PENDING';
for (let i = 0; i < 10 && status === 'PENDING'; i++) { await pause(2000); ({ status } = await call('Reading the payment', 'GET', `/collection/v1_0/requesttopay/${pay}`, auth)); }
const settings = { PAYMENT_PROVIDER: 'momo', MOMO_BASE_URL: base, MOMO_SUBSCRIPTION_KEY: key, MOMO_API_USER: user, MOMO_API_KEY: apiKey, MOMO_TARGET_ENV: 'sandbox' };
const [copy, ...args] = { win32: ['clip'], darwin: ['pbcopy'] }[process.platform] ?? ['xclip', '-selection', 'clipboard'];
execFileSync(copy, args, { input: Object.entries(settings).map(([name, value]) => `${name}=${value}`).join('\n') });
console.log(`Test payment: ${status}`);
console.log('Six settings are on your clipboard. In Render, open pointme-api-staging, Environment, "Add from .env", and paste them.');
