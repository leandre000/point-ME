/**
 * Tries common attacks on a running site, from outside and without an account. It changes nothing and sends no email.
 * API_URL=https://... WEB_URL=https://... node scripts/attack.mjs
 */
import { createHmac } from 'node:crypto';
const { API_URL, WEB_URL } = process.env;
if (!API_URL || !WEB_URL) throw new Error('Set API_URL and WEB_URL.');
const EVIL = 'https://evil.example';
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${JSON.stringify(detail)}`}`); };
/** Only a dropped connection is tried again, never an answer. */
async function ask(url, options = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(90_000), ...options });
      return { status: r.status, headers: r.headers, to: r.headers.get('location') ?? '', text: await r.text() };
    } catch (e) { if (attempt === 5) throw e; await new Promise((r) => { setTimeout(r, 1500); }); }
  }
}
const json = (url, body, headers = {}) => ask(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const inside = /node_modules|\bat .+:\d+:\d+|QueryFailed|postgres|SELECT |typeorm/i;

const [site, home] = await Promise.all([ask(`${API_URL}/v1/site`), ask(`${WEB_URL}/`)]);
check('both answer', site.status === 200 && home.status === 200, [site.status, home.status]);
for (const [name, r] of [['API', site], ['website', home]]) {
  check(`${name}: only by HTTPS, from now on`, /max-age=\d{7,}/.test(r.headers.get('strict-transport-security') ?? ''));
  check(`${name}: files keep their type`, r.headers.get('x-content-type-options') === 'nosniff');
  check(`${name}: does not say what runs behind it`, !r.headers.get('x-powered-by'), r.headers.get('x-powered-by'));
}
const rules = home.headers.get('content-security-policy') ?? '';
check('website: cannot be put inside another website', rules.includes("frame-ancestors 'none'") || home.headers.get('x-frame-options') === 'DENY');
check('website: scripts and forms stay on this website', ["default-src 'self'", "object-src 'none'", "form-action 'self'", "base-uri 'self'"].every((x) => rules.includes(x)), rules);

const closed = ['me', 'me/export', 'jobs/mine', 'alerts', 'support/mine', 'admin/people', 'admin/reports', 'admin/staff', 'admin/support', 'admin/workers/pending'];
const refused = async (name, headers) => {
  const r = await Promise.all(closed.map(async (p) => [p, (await ask(`${API_URL}/v1/${p}`, { headers })).status]));
  check(name, r.every(([, s]) => s === 401), r.filter(([, s]) => s !== 401));
};
await refused('nothing private without signing in', {});
const part = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const who = part({ sub: '00000000-0000-4000-8000-000000000001', role: 'super', exp: 4102444800 });
await refused('a token without a signature is refused', { authorization: `Bearer ${part({ alg: 'none', typ: 'JWT' })}.${who}.` });
const head = `${part({ alg: 'HS256', typ: 'JWT' })}.${who}`;
for (const key of ['secret', 'change-me', 'pointme', 'dev-secret']) await refused(`a token signed with "${key}" is refused`, { authorization: `Bearer ${head}.${createHmac('sha256', key).update(head).digest('base64url')}` });

for (const [name, base, paths] of [
  ['website', WEB_URL, ['.env', '.env.local', '.git/config', '.git/HEAD', 'package.json', 'api/.env', '.next/BUILD_ID', '..%2f.env', 'next.config.ts']],
  ['API', API_URL, ['.env', '.git/config', 'package.json', 'docs', 'docs-json', 'v1/docs', 'swagger', 'metrics', 'v1/debug', 'graphql', '..%2f.env']],
]) {
  const r = await Promise.all(paths.map(async (p) => [p, (await ask(`${base}/${p}`)).status]));
  check(`${name}: no hidden files or tools`, r.every(([, s]) => s >= 400 && s < 500), r.filter(([, s]) => s < 400 || s >= 500));
}

const other = await ask(`${API_URL}/v1/auth/verify`, { method: 'OPTIONS', headers: { origin: EVIL, 'access-control-request-method': 'POST' } });
check('another website may not call the API from a browser', ![EVIL, '*'].includes(other.headers.get('access-control-allow-origin') ?? ''), other.headers.get('access-control-allow-origin'));
for (const origin of [EVIL, 'null', 'https://pointme.evil.example']) {
  const r = await json(`${WEB_URL}/api/auth/logout`, {}, { origin });
  check(`a form on ${origin} cannot act for a visitor`, r.status === 403, r.status);
}
for (const next of ['//evil.example', EVIL, '/\\evil.example', 'javascript:alert(1)']) for (const page of ['login', 'login/google']) {
  const r = await ask(`${WEB_URL}/${page}?next=${encodeURIComponent(next)}`);
  const host = r.to ? new URL(r.to, WEB_URL).host : '';
  check(`${page} does not send people to ${next}`, r.status < 500 && !host.includes('evil') && !r.to.startsWith('javascript'), [r.status, host]);
}

const bad = [
  ['broken JSON', 'auth/verify', '{bad'],
  ['an object instead of an address', 'auth/verify', { email: { $ne: null }, code: { $ne: null } }],
  ['SQL in the address', 'auth/verify', { email: "a@b.rw' OR 1=1--", code: '000000' }],
  ['SQL in the token', 'auth/refresh', { refreshToken: "' OR 1=1--" }],
  ['extra fields', 'auth/verify', { email: 'nobody@pointme.test', code: '000000', isAdmin: true, role: 'super' }],
  ['3 MB of text', 'support', `{"message":"${'a'.repeat(3_000_000)}"}`],
];
for (const [name, path, body] of bad) {
  const r = await json(`${API_URL}/v1/${path}`, body);
  check(`${name}: refused, with nothing from inside`, r.status >= 400 && r.status < 500 && !inside.test(r.text), [r.status, r.text.slice(0, 200)]);
}
const weird = await ask(`${API_URL}/v1/auth/google/callback?code=x&state=${encodeURIComponent('<script>')}`);
check('a made-up answer from Google opens nothing', weird.status < 500 && !weird.text.includes('<script>') && !/[?&]code=/.test(weird.to), [weird.status, weird.to.split('?')[0]]);
for (const url of [WEB_URL, `${API_URL}/v1/site`]) if (url.startsWith('https:')) {
  const r = await ask(url.replace('https:', 'http:'));
  check(`plain HTTP is sent on to HTTPS: ${new URL(url).host}`, r.status >= 300 && r.status < 400 && r.to.startsWith('https://'), [r.status, r.to]);
}

// Last, because it uses up what this visitor may try in ten minutes.
const guesses = []; // One after another, as a guessing program would, with a new made-up visitor address each time.
for (let i = 0; i < 70 && guesses.at(-1) !== 429; i++) guesses.push((await json(`${API_URL}/v1/auth/verify`, { email: 'nobody@pointme.test', code: String(100000 + i) }, { 'x-forwarded-for': `203.0.113.${i}`, 'x-pm-client-ip': `203.0.113.${i}` })).status);
check(`guessing codes is stopped, after ${guesses.length} tries`, guesses.at(-1) === 429 && !guesses.includes(200), guesses);

console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
