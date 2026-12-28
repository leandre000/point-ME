import { expect, test, type Browser, type Page } from '@playwright/test';
import { getCategory, t, type Locale, type MessageKey, type ThemeName } from '@pointme/shared';

const CODE = process.env['SANDBOX_CODE']!;
const who = (role: 'client' | 'worker' | 'staff') => process.env[`${role.toUpperCase()}_EMAIL`] ?? `${role}@pointme.test`;
/** Each language and each theme once, and the slow connection where it hurts most: the first language of the site. */
const RUNS: Array<{ l: Locale; theme: ThemeName; slow: boolean }> = [{ l: 'rw', theme: 'white', slow: true }, { l: 'en', theme: 'dark', slow: false }, { l: 'fr', theme: 'green', slow: false }];

/** About what a cheap phone gets on a bad day: 400 ms away, 750 kbit/s down, 250 up. */
async function slowDown(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 750_000 / 8, uploadThroughput: 250_000 / 8 });
}
/** Exact words, or the start of them when something changes at the end. */
const say = (l: Locale) => (key: MessageKey, vars?: Record<string, string | number>) => t(l, key, vars);
const quoted = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

async function signIn(browser: Browser, role: 'client' | 'worker' | 'staff', name: string, phone: string, { l, theme, slow }: (typeof RUNS)[number]): Promise<Page> {
  const s = say(l);
  const context = await browser.newContext({ viewport: role === 'staff' ? { width: 1280, height: 850 } : { width: 360, height: 740 }, geolocation: { latitude: -1.9366, longitude: 30.1301 }, permissions: ['geolocation'] });
  await context.addCookies([{ name: 'pm_look', value: theme, url: process.env['WEB_URL']! }]);
  const page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  if (slow) await slowDown(page);
  // One code a minute for each address, so a second round may have to wait.
  await page.goto(`/login?lang=${l}`);
  await page.getByLabel(s('emailAddress')).fill(who(role));
  await expect(async () => {
    if (!await page.locator('input[autocomplete=one-time-code]').isVisible()) await page.getByRole('button', { name: s('sendCode') }).click();
    await expect(page.locator('input[autocomplete=one-time-code]')).toBeVisible({ timeout: 20_000 });
  }).toPass({ timeout: 100_000 });
  await page.locator('input[autocomplete=one-time-code]').fill(CODE);
  await page.getByRole('button', { name: s('signIn'), exact: true }).click();
  await expect(page).toHaveURL(/\/app/);
  const ask = page.getByLabel(s('yourName'));
  await expect(ask.or(page.getByRole('navigation').first())).toBeVisible();
  if (await ask.isVisible()) { await ask.fill(name); await page.getByRole('button', { name: s('continue') }).click(); await page.getByRole('button', { name: s('lookAround') }).click(); await expect(page.getByRole('navigation').first()).toBeVisible(); }
  expect(await page.evaluate(async (b) => (await fetch('/api/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).status, { contactPhone: phone, locale: l })).toBe(200);
  await page.goto('/app');
  return page;
}
/** The journey is about a worker whose ID was seen. The test site has one. An empty copy needs it done here, and staff must give a reason. */
async function checkId(staff: Page, worker: Page) {
  const get = (page: Page, path: string, body?: object) => page.evaluate(async ([p, b]) => (await fetch(`/api${p}`, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: b } : undefined)).text(), [path, body ? JSON.stringify(body) : ''] as const);
  const me = JSON.parse(await get(worker, '/me')) as { id: string; worker: { idVerified: boolean } };
  if (!me.worker.idVerified) await get(staff, `/admin/workers/${me.id}/verify`, { reason: 'Live journey, test accounts' });
}
async function see(page: Page, name: string) {
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `screens-live/${name}.png` });
}

for (const run of RUNS) test(`${run.l}, ${run.theme}${run.slow ? ', slow connection' : ''}: from sign-up to a deleted account`, async ({ browser }) => {
  const { l } = run; const s = say(l); const mark = `${l}-${run.theme}`;
  const [client, worker, staff] = [await signIn(browser, 'client', 'Aline (test)', '0780000002', run), await signIn(browser, 'worker', 'Eric (test)', '0780000003', run), await signIn(browser, 'staff', 'Diane (test)', '0780000001', { l: 'en', theme: run.theme, slow: false })];
  await see(client, `${mark}-home`);
  await worker.goto('/app/work/profile');
  await worker.getByLabel(s('headline')).fill('Pipes and taps (test account)');
  const plumbing = worker.getByRole('button', { name: new RegExp(`^${getCategory('plumbing').label[l]}`) });
  if (await plumbing.getAttribute('aria-pressed') !== 'true') await plumbing.click();
  await worker.getByRole('button', { name: s('useMyLocation') }).click();
  await worker.getByRole('button', { name: s('save'), exact: true }).click();
  await expect(worker).toHaveURL(/\/app\/work$/);
  await checkId(staff, worker);

  // Once is enough for the plan. On the test site this goes through MTN's sandbox, which moves no real money.
  if (l === 'en') {
    await worker.goto('/plan');
    const paid = worker.waitForResponse(async (r) => r.url().endsWith('/confirm') && (await r.json() as { status: string }).status === 'paid', { timeout: 120_000 });
    await worker.getByRole('button', { name: s('paySandbox') }).first().click();
    await paid;
    await expect(worker.getByText(quoted(s('planActive', { date: '' }).trim())).last()).toBeVisible();
    await see(worker, `${mark}-paid`);
  }

  const post = async (words: string) => {
    await client.goto('/app/new');
    await client.getByLabel(s('ownWords')).fill(words);
    await client.getByRole('button', { name: s('continue') }).click();
    await client.getByRole('textbox', { name: s('wouldPay') }).fill('8000');
    await client.getByLabel(s('area'), { exact: true }).fill('Kimironko');
    await client.getByRole('button', { name: s('useMyLocation') }).click();
    await client.getByRole('button', { name: s('post'), exact: true }).click();
    await expect(client.getByText(s('asking'))).toBeVisible();
    return client.url();
  };
  const offer = async (url: string) => {
    await worker.goto(url);
    await worker.getByRole('button', { name: s('sendOffer') }).click();
    await expect(worker.getByText(s('offerSent'))).toBeVisible();
    await expect(client.getByRole('heading', { name: s('chooseWho') })).toBeVisible();
  };
  const url = await post('My kitchen pipe is leaking');
  await offer(url); await see(client, `${mark}-offers`);
  const accept = client.getByRole('article').getByRole('button').first();
  await accept.click();
  await expect(client.getByRole('heading', { name: s('confirmDone') })).toBeVisible();
  await worker.reload();
  await worker.getByLabel(s('writeMessage')).fill('On my way');
  await worker.getByRole('button', { name: s('send'), exact: true }).click();
  await expect(client.getByText('On my way')).toBeVisible();
  await see(worker, `${mark}-matched`);
  await worker.getByRole('button', { name: s('done'), exact: true }).click();
  await client.getByRole('button', { name: s('done'), exact: true }).click();
  await expect(client.getByRole('heading', { name: s('fixed') })).toBeVisible();
  await client.getByRole('radio', { name: s('starsOf', { n: 5 }) }).check({ force: true });
  await client.getByRole('button', { name: s('sendReview') }).click();
  await expect(client.getByText(s('reviewed'))).toBeVisible();
  await see(client, `${mark}-reviewed`);

  // The person who hired them opens the private link and endorses them. The worker reads it first.
  const link = await worker.evaluate(async () => ((await (await fetch('/api/me/endorse-link', { method: 'POST' })).json()) as { endorseToken: string }).endorseToken);
  await client.goto(`/app/endorse/${link}`);
  const [mayWrite, already] = [client.getByRole('button', { name: s('enClient') }), client.getByText(s('error.ALREADY_ENDORSED'))];
  await expect(mayWrite.or(already)).toBeVisible();
  // Each person may endorse once. A run that was cut off leaves its words, and the next one goes on from there. The end of this journey deletes them.
  if (await mayWrite.isVisible()) {
    await mayWrite.click();
    await client.getByRole('button', { name: getCategory('plumbing').label[l], exact: true }).click();
    await client.getByLabel(s('enNote')).fill('On time and careful (test).');
    await client.getByRole('button', { name: s('enSend') }).click();
    // The worker's account stays between runs and keeps the name it has.
    const { name } = await worker.evaluate(async () => (await (await fetch('/api/me')).json()) as { name: string });
    await expect(client.getByText(s('enThanks', { name }))).toBeVisible();
  }
  await worker.goto('/app/work/details');
  const mine = worker.getByRole('region', { name: s('pfEndorsements') });
  await expect(mine.getByText(s('pfHired'))).toBeVisible(); // A finished job proves it.
  const show = mine.getByRole('button', { name: s('pfShow') });
  if (await show.isVisible()) await show.click();
  await expect(mine.getByText(s('pfShown'))).toBeVisible();
  await see(worker, `${mark}-endorsed`);

  await offer(await post('My bathroom pipe is leaking'));
  await accept.click();
  await client.getByRole('button', { name: s('safety') }).click();
  await client.getByRole('button', { name: s('sendReport') }).click();
  await expect(client.getByText(s('disputedNote'))).toBeVisible();
  await staff.goto('/admin/reports');
  await staff.getByLabel('What did you find and do?').first().fill('Live journey, test accounts');
  await staff.getByRole('button', { name: 'Resolve', exact: true }).first().click();
  await expect(client.getByText(s('disputedNote'))).toHaveCount(0); // The person's own page shows that it is closed.

  await client.goto('/contact');
  await client.getByLabel(s('contactTopic')).selectOption('job');
  const words = `Live journey ${Date.now()}, please ignore`;
  await client.getByLabel(s('contactMessage')).fill(words);
  await client.getByLabel(s('contactEmail')).fill(who('client'));
  await client.getByRole('button', { name: s('send'), exact: true }).click();
  await expect(client.getByRole('heading', { name: /PM-\d{4}/ })).toBeVisible();
  await staff.goto('/admin/support');
  await staff.getByRole('button', { name: quoted(words) }).click();
  await staff.getByLabel('Message', { exact: true }).fill('This is a test answer.');
  await staff.getByRole('button', { name: 'Send answer' }).click();
  await staff.getByRole('button', { name: 'Mark as solved' }).click();
  await see(staff, `${mark}-staff-support`);
  await client.goto('/app/account/requests');
  // An earlier run that was cut off may have left its own requests on this account.
  await expect(client.getByRole('main').getByRole('listitem').filter({ hasText: words }).filter({ hasText: 'This is a test answer.' })).toBeVisible();
  await see(client, `${mark}-requests`);

  await client.goto('/app/account/privacy');
  const file = client.waitForEvent('download');
  await client.getByRole('button', { name: s('exportData') }).click();
  expect((await file).suggestedFilename()).toContain('.json');
  await client.getByRole('button', { name: s('deleteAccount') }).click();
  await expect(client).toHaveURL(/\/(\?.*)?$/);
  await client.goto('/app');
  await expect(client).toHaveURL(/\/login/);
});
