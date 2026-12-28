/**
 * Fails when a public page gets slow on a mid-range phone (NF-01). Needs the website running.
 *   node scripts/speed.mjs [http://localhost:3000]
 * Google's Lighthouse slows the network and the processor down. The middle of three runs counts, because one run can be unlucky.
 */
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';

const site = process.argv[2] ?? 'http://localhost:3000';
const LIGHTHOUSE = 'lighthouse@13.9.1';
/** Largest picture, layout shift, delay after a tap, and script to download. The first three are Google's "good" limits. */
const LIMITS = { score: 90, lcp: 2500, cls: 0.1, inp: 200, scriptKb: 290 };
const PAGES = ['/', '/help', '/login', '/get'];
const run = promisify(execFile);
const { chromium } = createRequire(new URL('../apps/web/package.json', import.meta.url))('@playwright/test');
const middle = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];
const problems = [];
/** On Windows, point LIGHTHOUSE_CLI at an installed copy: npx cannot be started from a script there. */
const [command, ...first] = process.env.LIGHTHOUSE_CLI ? [process.execPath, process.env.LIGHTHOUSE_CLI] : ['npx', '--yes', LIGHTHOUSE];

async function lighthouse(path) {
  const { stdout } = await run(command, [...first, site + path, '--quiet', '--output=json', '--only-categories=performance', '--chrome-flags=--headless=new --no-sandbox'], { maxBuffer: 64e6, env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH ?? chromium.executablePath() } });
  const { audits, categories } = JSON.parse(stdout);
  return { score: Math.round(categories.performance.score * 100), lcp: Math.round(audits['largest-contentful-paint'].numericValue), cls: audits['cumulative-layout-shift'].numericValue };
}

/** Real taps and typing on a processor four times slower. Lighthouse alone does not tap. */
async function delayAfterTap(browser, path) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript(() => { window.slowest = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.slowest = Math.max(window.slowest, e.duration); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); });
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(site + path, { waitUntil: 'networkidle' });
  // Plain mouse events: the test tool's own click first inspects the page, and that would be counted as our delay.
  const tap = async (what) => { await what.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); const at = await what.boundingBox(); await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2); await page.waitForTimeout(400); };
  for (const s of (await page.locator('summary').all()).slice(0, 3)) await tap(s);
  const box = page.locator('input[type=email], input[type=search], [role=search] input').first();
  if (await box.count()) { await tap(box); await page.keyboard.type('laundry', { delay: 60 }); }
  await page.waitForTimeout(500);
  const slowest = await page.evaluate(() => window.slowest);
  await page.close();
  return Math.round(slowest);
}

async function scriptKb(path) {
  const html = await (await fetch(site + path)).text();
  const files = new Set([...html.matchAll(/(?:src|href)="(\/(?:_next\/static|text)\/[^"]+\.js(?:\?[^"]*)?)"/g)].map((m) => m[1]));
  let bytes = 0;
  for (const f of files) bytes += gzipSync(Buffer.from(await (await fetch(site + f)).arrayBuffer())).length;
  return Math.round(bytes / 1024);
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
for (const path of PAGES) {
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await lighthouse(path));
  const got = { score: middle(runs.map((r) => r.score)), lcp: middle(runs.map((r) => r.lcp)), cls: Number(middle(runs.map((r) => r.cls)).toFixed(3)), inp: await delayAfterTap(browser, path), scriptKb: await scriptKb(path) };
  console.log(`${path.padEnd(8)} score ${got.score}, largest picture ${got.lcp} ms, shift ${got.cls}, after a tap ${got.inp} ms, scripts ${got.scriptKb} KB`);
  for (const [what, limit] of Object.entries(LIMITS)) if (what === 'score' ? got[what] < limit : got[what] > limit) problems.push(`${path}: ${what} is ${got[what]}, the limit is ${limit}`);
}
await browser.close();
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
