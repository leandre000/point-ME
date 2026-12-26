/**
 * Creates MTN MoMo sandbox access and tries one payment. No real money exists in the sandbox.
 * $env:MOMO_SUBSCRIPTION_KEY = "<primary key of your Collections subscription>"; node scripts/momo-sandbox.mjs
 * Copies the settings for Render to the clipboard, so the keys never stay on the screen. Do not commit or share them.
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const key = process.env.MOMO_SUBSCRIPTION_KEY;
if (!key) throw new Error('Set MOMO_SUBSCRIPTION_KEY first: the primary key of your Collections subscription.');
const base = process.env.MOMO_BASE_URL ?? 'https://sandbox.momodeveloper.mtn.com';
const host = 'pointme-api-staging.onrender.com';
async function call(step, method, path, headers = {}, body) {
  const r = await fetch(base + path, { method, headers: { 'ocp-apim-subscription-key': key, 'content-type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${step} was refused: ${r.status} ${text.slice(0, 300)}${r.status === 401 ? '\nCheck that this is the primary key of the Collections product.' : ''}`);
  return text ? JSON.parse(text) : {};
}
const user = randomUUID();
await call('Creating the API user', 'POST', '/v1_0/apiuser', { 'x-reference-id': user }, { providerCallbackHost: host });
const { apiKey } = await call('Creating the API key', 'POST', `/v1_0/apiuser/${user}/apikey`);
const { access_token: token } = await call('Getting a token', 'POST', '/collection/token/', { authorization: `Basic ${Buffer.from(`${user}:${apiKey}`).toString('base64')}` });
const auth = { authorization: `Bearer ${token}`, 'x-target-environment': 'sandbox' };
const pay = randomUUID();
await call('Asking for a payment', 'POST', '/collection/v1_0/requesttopay', { ...auth, 'x-reference-id': pay }, { amount: '1000', currency: 'EUR', externalId: pay, payer: { partyIdType: 'MSISDN', partyId: '250780000003' }, payerMessage: 'PointMe test', payeeNote: 'PointMe test' });
let status = 'PENDING';
for (let i = 0; i < 10 && status === 'PENDING'; i++) { await new Promise((r) => { setTimeout(r, 2000); }); ({ status } = await call('Reading the payment', 'GET', `/collection/v1_0/requesttopay/${pay}`, auth)); }
const settings = { PAYMENT_PROVIDER: 'momo', MOMO_BASE_URL: base, MOMO_SUBSCRIPTION_KEY: key, MOMO_API_USER: user, MOMO_API_KEY: apiKey, MOMO_TARGET_ENV: 'sandbox' };
const [copy, ...args] = { win32: ['clip'], darwin: ['pbcopy'] }[process.platform] ?? ['xclip', '-selection', 'clipboard'];
execFileSync(copy, args, { input: Object.entries(settings).map(([name, value]) => `${name}=${value}`).join('\n') });
console.log(`Test payment: ${status}`);
console.log('Six settings are on your clipboard. In Render, open pointme-api-staging, Environment, "Add from .env", and paste them.');
