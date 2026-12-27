// Makes the shared test client complete again: a name, a phone number and English. The journeys delete that account at their end.
// API_URL=https://... SANDBOX_CODE=... node scripts/test-client.mjs
const { API_URL, SANDBOX_CODE, CLIENT_EMAIL: email = 'client@pointme.test' } = process.env;
const call = (method, path, body, token) => fetch(`${API_URL}/v1${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) });
const must = async (what, r) => { if (!r.ok) throw new Error(`${what} answered ${r.status}`); return r.json(); };
let sent = await call('POST', '/auth/otp', { email });
if (sent.status === 429) { await new Promise((r) => setTimeout(r, 65_000)); sent = await call('POST', '/auth/otp', { email }); } // Someone asked for a code less than a minute ago and did not use it.
await must('The code', sent);
const { accessToken } = await must('Sign-in', await call('POST', '/auth/verify', { email, code: SANDBOX_CODE }));
await must('The profile', await call('PATCH', '/me', { name: 'Aline (test)', contactPhone: '0780000002', locale: 'en' }, accessToken));
console.log('The test client is ready.');
