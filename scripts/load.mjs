/**
 * NF-01: 50 people active, 95% of requests under 500 ms. About 40 seconds.
 * API_URL=... TOKEN=... node scripts/load.mjs   (TOKEN is one signed-in worker's access token)
 * Each person reads something every second or two, as the apps do. PROXY_SECRET gives each person their own address, so the rate limit counts them separately.
 */
const { API_URL, TOKEN, PROXY_SECRET = '', PEOPLE = '50', SECONDS = '40' } = process.env;
const paths = ['/me', '/jobs/mine', '/jobs/nearby?lat=-1.9378&lng=30.1262&radiusKm=5', '/workers/nearby?lat=-1.9378&lng=30.1262&radiusKm=5', '/alerts'];
const times = []; const codes = {}; const stop = Date.now() + Number(SECONDS) * 1000;
await Promise.all(Array.from({ length: Number(PEOPLE) }, async (_, i) => {
  await new Promise((r) => setTimeout(r, i * 40));
  for (let n = i; Date.now() < stop; n++) {
    const t = performance.now();
    const status = await fetch(`${API_URL}/v1${paths[n % paths.length]}`, { headers: { authorization: `Bearer ${TOKEN}`, 'x-pm-proxy': PROXY_SECRET, 'x-pm-client-ip': `10.1.0.${i}` } }).then(async (r) => { await r.arrayBuffer(); return r.status; }, () => 'network');
    times.push(performance.now() - t); codes[status] = (codes[status] ?? 0) + 1;
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1000));
  }
}));
times.sort((a, b) => a - b);
const at = (p) => Math.round(times[Math.floor(times.length * p)]);
console.log(JSON.stringify({ people: Number(PEOPLE), requests: times.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), codes }));
process.exitCode = at(0.95) < 500 && Object.keys(codes).join() === '200' ? 0 : 1;
