import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const PHONE = { width: 360, height: 740 };
const DESK = { width: 1280, height: 850 };
const SITE = process.env['WEB_URL'] ?? 'http://localhost:3000';
const CODE = process.env['SANDBOX_CODE'] ?? '246810';
const sql = (q: string) => execFileSync('psql', [process.env['E2E_DATABASE_URL']!, '-v', 'ON_ERROR_STOP=1', '-c', q]);
/** One value out of the database. */
const value = (q: string) => execFileSync('psql', [process.env['E2E_DATABASE_URL']!, '-Atc', q]).toString().trim();

/** Every screen a test stops on is checked the same way: accessible, no sideways scroll, and pictured. */
async function look(page: Page, name: string) {
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined);
  // An offer that has just arrived fades in. Colours are measured once it is there.
  await page.waitForFunction(() => ![...document.querySelectorAll('[style*=opacity]')].some((e) => getComputedStyle(e).opacity !== '1'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  // As tall as the page itself, so the bars that stay in place cover nothing and every button is measured whole.
  const size = page.viewportSize()!; const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  if (tall > size.height && !await page.locator('dialog[open]').count()) await page.setViewportSize({ width: size.width, height: tall });
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).exclude('.maplibregl-map').analyze();
  await page.setViewportSize(size);
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), name).toEqual([]);
  await page.screenshot({ path: `screens/${name}.png`, fullPage: true });
}
/** A small real picture, made in the page, so the whole way from file to profile is tried. */
const picture = (page: Page) => page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d')!; x.fillStyle = '#1F6B50'; x.fillRect(0, 0, 400, 300); return c.toDataURL('image/png').split(',')[1]!; });

/** Test accounts are told apart by the last digit of their number, which is also what other people see. */
const mail = (phone: string) => `person${phone.slice(-1)}@pointme.test`;
async function person(browser: Browser, phone: string, name: string, viewport = PHONE): Promise<Page> {
  // Each person has their own address, as real visitors do, so the sign-in limit counts them separately.
  // Only our own site gets the header: the map server's browser rules refuse unknown ones.
  const context = await browser.newContext({ viewport });
  await context.route(`${SITE}/api/**`, (r) => r.continue({ headers: { ...r.request().headers(), 'x-forwarded-for': `10.0.0.${phone.slice(-1)}` } }));
  const page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  await page.goto('/login');
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await page.getByLabel('Email address').fill(mail(phone));
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill(CODE);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/app/);
  const ask = page.getByLabel('Your name');
  await expect(ask.or(page.getByRole('navigation'))).toBeVisible();
  if (await ask.isVisible()) { await ask.fill(name); await page.getByRole('button', { name: 'Continue' }).click(); await expect(page.getByRole('heading', { name: 'What brings you here?' })).toBeVisible(); await look(page, 'first-use'); await page.getByRole('button', { name: 'Look around first' }).click(); await expect(page.getByRole('navigation')).toBeVisible(); }
  expect(await page.evaluate(async (contactPhone) => (await fetch('/api/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contactPhone }) })).status, phone)).toBe(200);
  await page.reload();
  return page;
}
async function becomeWorker(page: Page) {
  await page.goto('/app/work/profile');
  await page.getByLabel('What do you do best?').fill('Pipes and taps');
  const plumbing = page.getByRole('button', { name: 'Plumbing' });
  if (await plumbing.getAttribute('aria-pressed') !== 'true') await plumbing.click(); // An earlier test may have chosen it already.
  await page.getByRole('button', { name: 'Use my location' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/app\/work$/);
}
/** No price is suggested until enough jobs are finished, so the person always writes one. */
async function pay(page: Page, rwf: number) {
  const price = page.getByRole('textbox', { name: 'What would you like to pay?' });
  await expect(price).toHaveValue('');
  await price.fill(String(rwf));
}
async function postJob(page: Page, words: string): Promise<string> {
  await page.goto('/app/new');
  await page.getByLabel('Describe it in your own words').fill(words);
  await page.getByRole('button', { name: 'Continue' }).click();
  await pay(page, 8000);
  await expect(page.locator('[data-map=ready]'), 'map tiles are drawn').toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Neighbourhood').fill('Kimironko');
  await page.getByRole('button', { name: 'Use my location' }).click();
  await look(page, `job-form-${page.viewportSize()!.width}`);
  await page.getByRole('button', { name: 'Send to nearby workers' }).click();
  await expect(page.getByText('Asking people nearby')).toBeVisible();
  return page.url();
}

for (const [size, viewport] of [['phone', PHONE], ['desktop', DESK]] as const) test(`public pages at ${size} width`, async ({ page }) => {
  await page.setViewportSize(viewport);
  for (const path of ['/', '/login', '/plan', '/gold', '/privacy', '/terms', '/get', '/help', '/contact', '/delete-account', '/security', '/nothing-here']) { await page.goto(path); await look(page, `public${path.replace('/', '-')}-${size}`); }
});

test('public pages: what is typed never goes into the address, also before the script has loaded', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/contact?lang=en', '/login?lang=en']) {
    await page.goto(path);
    await page.locator('main input[type=email]').first().fill('someone@example.com');
    for (const box of await page.locator('main textarea').all()) await box.fill('My private words');
    await page.locator('main form').first().evaluate((f: HTMLFormElement) => f.submit());
    await page.waitForLoadState();
    expect(page.url()).not.toMatch(/someone|private/);
  }
  await context.close();
});
test('public pages in three languages', async ({ page }) => {
  await page.goto('/');
  for (const [lang, words] of [['rw', 'Injira'], ['fr', 'Se connecter'], ['en', 'Sign in']] as const) { await page.getByRole('combobox').selectOption(lang); await expect(page.getByRole('link', { name: words })).toBeVisible(); }
});

test('website: a shared link keeps its language, the search opens the form, and nothing in the hero waits for a script', async ({ page, browser }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/?lang=fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page).toHaveTitle('PointMe : trouvez un bon artisan près de chez vous');
  expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toContain('/share/fr.png');
  const factsOf = async () => JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() ?? '') as { '@type'?: string; '@graph': Array<Record<string, unknown>> };
  const facts = await factsOf();
  expect(facts['@graph'].map((f) => f['@type'])).toEqual(['Organization', 'WebSite', 'Service']);
  expect(JSON.stringify(facts)).not.toMatch(/rating|review/i); // We have none to show.
  await page.getByRole('combobox').selectOption('en'); // The choice wins over the link.
  await expect(page.getByRole('heading', { level: 1, name: 'Find a good worker near you.' })).toBeVisible();
  await page.goto('/help');
  await expect(page.getByRole('heading', { name: 'How can we help?' })).toBeVisible();
  expect((await factsOf())['@type']).toBe('FAQPage');
  await page.goto('/?lang=xx');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  for (const l of ['en', 'rw', 'fr']) expect((await page.request.get(`/share/${l}.png`)).headers()['content-type']).toBe('image/png');

  await page.getByLabel('What do you need done?').fill('laundry');
  await expect(page.getByRole('search').getByRole('link', { name: 'Laundry and ironing' })).toHaveAttribute('href', '/app/new?kind=laundry');

  // The search is whole on the first screen, and the headline stays short, on a small phone and on a computer.
  for (const [width, height, lines] of [[360, 640, 3], [1280, 720, 2]] as const) {
    await page.setViewportSize({ width, height });
    for (const l of ['en', 'rw', 'fr']) {
      await page.goto(`/?lang=${l}`);
      const box = (await page.getByRole('search').getByRole('button').boundingBox())!;
      expect(box.y + box.height, `${l} at ${width}: search on the first screen`).toBeLessThanOrEqual(height);
      expect(await page.locator('h1').evaluate((h) => Math.round(h.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(h).lineHeight))), `${l} at ${width}: headline lines`).toBeLessThanOrEqual(lines);
    }
  }
  const shape = () => page.locator('.pin-icon path').first().getAttribute('d');
  const before = await shape();
  await page.locator('input[name=text]').fill('coiffure');
  await expect.poll(shape, 'the pin shows the work being typed').not.toBe(before);

  const plain = await (await browser.newContext({ javaScriptEnabled: false, viewport: PHONE })).newPage();
  await plain.goto('/');
  await expect(plain.locator('.pin-icon')).toBeVisible();
  await expect(plain.getByRole('search').getByRole('link')).toHaveCount(5);
  await expect(plain.getByRole('link', { name: 'Get the app' })).toBeVisible();
  await plain.getByLabel('What do you need done?').fill('Wash my curtains');
  await plain.getByLabel('What do you need done?').press('Enter');
  await expect(plain).toHaveURL(/\/app\/new\?text=Wash/);
});

test('help assistant: fetched on the first tap, answers in three languages, puts 112 first and admits what it does not know', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const scripts: string[] = [];
  page.on('response', (r) => { if (r.url().endsWith('.js')) scripts.push(r.url()); });
  await page.goto('/help?lang=en', { waitUntil: 'networkidle' });
  const before = new Set(scripts);
  await page.getByRole('button', { name: 'Ask a question' }).click();
  const chat = page.getByRole('dialog');
  await expect(chat.getByText('Hello, I am Pim')).toBeVisible();
  expect(scripts.some((s) => !before.has(s))).toBe(true);
  const sent: string[] = [];
  page.on('request', (r) => { if (/smoke|leaking|France/i.test(r.url() + (r.postData() ?? ''))) sent.push(r.url()); });
  const ask = async (q: string) => { await chat.getByRole('textbox').fill(q); await chat.getByRole('textbox').press('Enter'); };
  await ask('There is smoke from the socket');
  await expect(chat.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
  await ask('What is the capital of France');
  await expect(chat.getByText('I am not sure')).toBeVisible();
  await expect(chat.getByRole('link', { name: 'Contact support' }).last()).toHaveAttribute('href', '/contact');
  await ask('How much is a plumber?');
  await expect(chat.getByText('We cannot promise a price')).toBeVisible();
  await look(page, 'help-chat-390');
  await ask('My tap is leaking');
  expect(sent).toEqual([]); // Questions stay on the device.
  await chat.getByRole('link', { name: 'Post a job' }).last().click();
  await expect(page).toHaveURL(/\/login\?next=.*kind/);

  for (const [lang, open, hello] of [['rw', 'Baza ikibazo', 'ndi Pim'], ['fr', 'Poser une question', 'je suis Pim']] as const) {
    await page.goto(`/help?lang=${lang}`);
    await page.getByRole('button', { name: open }).click();
    await expect(chat.getByText(hello)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(chat).toBeHidden();
    await expect(page.getByRole('button', { name: open })).toBeFocused();
  }
});

test('ask Pim: one button after sign-in, away from forms, fitting questions, and a person when asked', async ({ browser }) => {
  test.setTimeout(120_000);
  const p = await person(browser, '+250788300008', 'Tom Target');
  await becomeWorker(p); // Without a work profile /app/work leads to its long form, where the button steps aside.
  const open = p.getByRole('button', { name: 'Ask Pim' });
  await p.goto('/app/account');
  await expect(open).toBeVisible();
  await expect(p.getByRole('button', { name: 'Ask a question' })).toHaveCount(0);
  await look(p, 'ask-pim-button');
  // On every page without a long form, also the ones with a search box or one short field, on a phone and on a wide screen.
  for (const size of [PHONE, { width: 1280, height: 800 }]) {
    await p.setViewportSize(size);
    for (const path of ['/app', '/app/find?q=tap', '/app/work', '/app/alerts', '/app/account', '/app/account/settings', '/app/account/settings/display', '/app/account/privacy', '/app/account/requests', '/app/verify', '/app/invite']) { await p.goto(path); await expect(open, `${path} at ${size.width}`).toBeVisible(); }
  }
  await p.setViewportSize(PHONE);
  await p.goto('/app/new'); // A form: the button steps aside.
  await expect(p.locator('main form')).toBeVisible();
  await expect(open).toHaveCount(0);

  await p.goto('/app/account/settings');
  await open.click();
  const chat = p.getByRole('dialog');
  await expect(chat.getByRole('button', { name: 'How do I block someone?' })).toBeVisible();
  await expect(chat.getByText(/\bAI\b/)).toHaveCount(0);
  await look(p, 'ask-pim-panel');
  const ask = async (q: string) => { await chat.getByRole('textbox').fill(q); await chat.getByRole('textbox').press('Enter'); };
  await ask('there is smoke from the socket');
  await expect(chat.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
  await ask('are you a robot?');
  await expect(chat.getByText('Our team wrote my answers')).toBeVisible();
  await ask('I lost my phone');
  await expect(chat.getByText('The lost phone is signed out at once', { exact: false })).toBeVisible();
  await look(p, 'ask-pim-answer');
  // A few words after an answer are understood from it, and an unclear question gets close ones.
  await ask('how can I make money here'); await ask('how much?');
  await expect(chat.getByText('Your first two finished jobs are free.', { exact: false })).toBeVisible();
  await ask('xyzzy'); await expect(chat.getByText('I am not sure about that', { exact: false })).toBeVisible();

  // The conversation goes along only after the person ticks the box.
  let sent = '';
  p.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/api/support')) sent = r.postData() ?? ''; });
  await chat.getByRole('button', { name: 'Talk to a person' }).last().click();
  await expect(chat.getByRole('checkbox', { name: 'Send this conversation too' })).not.toBeChecked();
  await chat.getByLabel('Your message').fill('Please help me sign out everywhere.');
  await chat.getByRole('checkbox', { name: 'Send this conversation too' }).check();
  await look(p, 'ask-pim-person');
  await chat.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(chat.getByText(/We received it. Your number: PM-\d{4}/)).toBeVisible();
  expect(JSON.parse(sent)).toMatchObject({ topic: 'safety', message: expect.stringContaining('- I lost my phone') as unknown });
  await chat.getByRole('link', { name: 'View my request' }).click();
  await expect(p.getByText('Please help me sign out everywhere.')).toBeVisible();

  // A complaint: a kind word, three questions, and a number. No promise of money.
  await p.goto('/app/account'); await open.click(); await ask('the plumber never showed up');
  await expect(chat.getByText('I am sorry this happened', { exact: false })).toBeVisible();
  const other = chat.getByRole('button', { name: 'Something else' }); if (await other.isVisible()) await other.click();
  await chat.getByLabel('What happened?').fill('He said nine, and nobody came all day.'); await chat.getByRole('button', { name: 'Continue' }).click();
  await chat.getByRole('button', { name: 'PointMe hears both of us' }).click();
  await expect(chat.getByText('They hear both sides before they decide anything', { exact: false })).toBeVisible();
  await look(p, 'ask-pim-complaint');
  await chat.getByRole('button', { name: 'Send to our team' }).click();
  await expect(chat.getByText(/We received it. Your number: PM-\d{4}/)).toBeVisible();
  expect(JSON.parse(sent)).toMatchObject({ message: expect.stringContaining('nobody came all day') as unknown });
  await chat.getByRole('link', { name: 'View my request' }).click(); await expect(p).toHaveURL(/requests/);
});

test('earnings and level: one next step at first, then the money by day, the jobs behind it and a checklist', async ({ browser }) => {
  test.setTimeout(120_000);
  const w = await person(browser, '+250788300008', 'Tom Target');
  await becomeWorker(w);
  await expect(w.getByRole('heading', { name: 'Your first job starts here' })).toBeVisible();
  await expect(w.getByText('RWF 0')).toHaveCount(0);
  await expect(w.getByRole('link', { name: 'Add a photo' })).toHaveAttribute('href', '/app/account/profile');
  await look(w, 'earnings-start');
  const me = `(SELECT id FROM users WHERE "loginEmail" = '${mail('8')}')`;
  const done = (title: string, price: number, days: number) => sql(`INSERT INTO jobs ("clientId", "workerId", category, title, "suggestedPrice", "agreedPrice", urgency, status, area, lat, lng, "completedAt", "expiresAt") VALUES (${me}, ${me}, 'plumbing', '${title}', ${price}, ${price}, 'today', 'completed', 'Kimironko', -1.93781, 30.12624, now() - interval '${days} days', now())`);
  done('Fix the kitchen tap', 9000, 0); done('Change a shower', 15_000, 3); done('New water tank', 40_000, 20);
  sql(`UPDATE worker_profiles SET "jobsCompleted" = 3, "ratingSum" = 9, "ratingCount" = 2 WHERE "userId" = ${me}`);
  try {
    await w.reload();
    const card = w.getByRole('region', { name: 'Earned' });
    await expect(card.getByText('RWF 24,000', { exact: true })).toBeVisible();
    await expect(card.getByText('Paid to you directly by clients', { exact: false })).toBeVisible();
    await card.getByRole('button', { name: '30 days' }).click();
    await expect(card.getByText('RWF 64,000', { exact: true })).toBeVisible();
    await card.getByRole('button', { name: 'Finished jobs: 3' }).click();
    await expect(card.getByRole('link', { name: /New water tank/ })).toBeVisible();
    const level = w.getByRole('region', { name: 'Your level' });
    await expect(level.getByText('Finished jobs: 3 of 3')).toBeVisible();
    await expect(level.getByRole('link', { name: 'ID check' })).toBeVisible(); // Still open, so it leads on.
    await expect(level.getByRole('link', { name: /Rating/ })).toHaveCount(0); // 4.5: done.
    await look(w, 'earnings');
  } finally { sql(`DELETE FROM jobs WHERE "workerId" = ${me} AND "clientId" = ${me}`); sql(`DELETE FROM worker_profiles WHERE "userId" = ${me}`); }
});

test('work profile: built step by step, endorsed by a private link, opened to the public and closed again', async ({ browser }) => {
  test.setTimeout(180_000);
  const w = await person(browser, '+250788300008', 'Tom Target');
  await becomeWorker(w);
  const friend = await person(browser, '+250788300006', 'Mia Member', DESK);
  const visitor = await (await browser.newContext({ viewport: PHONE, locale: 'en' })).newPage();
  try {
    await w.goto('/app/account');
    await w.getByRole('link', { name: 'Your work profile' }).click();
    await expect(w.getByRole('heading', { name: /Your profile is \d+% ready/ })).toBeVisible();
    await look(w, 'details-start');
    await w.getByLabel(/How long you have worked/).fill('Call me on 0788123456');
    await w.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(w.getByText('Leave out phone numbers', { exact: false })).toBeVisible();
    await w.getByLabel(/How long you have worked/).fill('Eight years of pipes and pumps.');
    await w.getByLabel('A skill').fill('Fixing pumps');
    await w.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(w.getByRole('button', { name: 'Remove: Fixing pumps' })).toBeVisible();
    await w.getByRole('button', { name: 'Add experience' }).click();
    await w.getByLabel('Job title').fill('Hotel plumber');
    await w.getByLabel('Employer', { exact: false }).fill('A hotel in Kigali');
    await w.getByLabel('First month: 1-12').selectOption('March');
    await w.getByLabel('First month: Year').selectOption('2019');
    await look(w, 'details-experience');
    await w.getByRole('region', { name: 'Experience' }).getByRole('button', { name: 'Save' }).click();
    await expect(w.getByText('A hotel in Kigali. March 2019 – today')).toBeVisible();
    await w.getByRole('button', { name: 'Make my link' }).click();
    await expect(w.getByRole('button', { name: 'Share my link' })).toBeVisible();
    const link = value(`SELECT "endorseToken" FROM worker_profiles WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('8')}')`);

    await friend.goto(`/app/endorse/${link}`);
    await expect(friend.getByRole('heading', { name: 'Endorse Tom Target' })).toBeVisible();
    await friend.getByRole('button', { name: 'I was their boss' }).click();
    await friend.getByRole('button', { name: 'Fixing pumps' }).click();
    await friend.getByLabel('A short note').fill('Careful, on time, and honest about prices.');
    await look(friend, 'endorse-form');
    await friend.getByRole('button', { name: 'Send my endorsement' }).click();
    await expect(friend.getByText('Thank you. Tom Target will read it.')).toBeVisible();
    await look(friend, 'endorse-thanks');

    await w.goto('/app/alerts');
    await w.getByRole('link', { name: /Mia Member wrote an endorsement/ }).first().click();
    await expect(w).toHaveURL(/\/app\/work\/details/);
    await w.getByRole('button', { name: 'Show on my profile' }).click();
    await expect(w.getByText('On your profile')).toBeVisible();
    await w.getByRole('button', { name: 'Turn on my public page' }).click();
    const page = await w.getByRole('link', { name: 'Open my page' }).getAttribute('href');
    await look(w, 'details-full');

    await visitor.goto(page!);
    await expect(visitor.getByRole('heading', { name: 'Tom Target' })).toBeVisible();
    await expect(visitor.getByText('Mia. Former boss')).toBeVisible(); // Only a first name outside.
    await expect(visitor.getByText('Not checked by PointMe', { exact: true })).toBeVisible();
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    expect(await visitor.content()).not.toMatch(/0788|\+250|pointme\.test/);
    await look(visitor, 'public-profile');
    await friend.getByRole('link', { name: 'Home' }).last().click();
    const id = value(`SELECT id FROM users WHERE "loginEmail" = '${mail('8')}'`);
    await friend.goto(`/app/people/${id}`);
    await look(friend, 'person-full');

    await w.getByRole('button', { name: 'Turn it off now' }).click();
    await expect(w.getByRole('button', { name: 'Turn on my public page' })).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByText('This page is not open.', { exact: false })).toBeVisible();
    await look(visitor, 'public-closed');
  } finally {
    await visitor.context().close();
    sql(`DELETE FROM endorsements; DELETE FROM experiences; DELETE FROM worker_profiles WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('8')}')`);
  }
});

test('invites: closed at first, then a code is used, a first job counts, and Gold costs less', async ({ browser }) => {
  test.setTimeout(180_000);
  const id = (n: string) => value(`SELECT id FROM users WHERE "loginEmail" = '${mail(n)}'`);
  const ann = await person(browser, '+250788300008', 'Tom Target');
  const boss = await person(browser, '+250788300009', 'Bea Boss', DESK);
  try {
    await ann.goto('/app/account');
    await expect(ann.getByRole('heading', { name: 'Your account' })).toBeVisible();
    await expect(ann.getByRole('link', { name: 'Invite friends' })).toHaveCount(0);
    role('9', 'super');
    await boss.goto('/admin/invites');
    await expect(boss.getByText('Invites are off.', { exact: false })).toBeVisible();
    await boss.getByLabel('Invites are on').check();
    await boss.getByLabel('Step 1: invites').fill('12'); // More than step 2 asks for.
    await expect(boss.getByText('Each step must ask for more', { exact: false })).toBeVisible();
    await expect(boss.getByRole('button', { name: 'Save the rules' })).toBeDisabled();
    await boss.getByLabel('Step 1: invites').fill('2');
    await boss.getByLabel('Reason, for the permanent record').fill('Browser test');
    await boss.getByRole('button', { name: 'Save the rules' }).click();
    await expect(boss.getByText('Invites are on. Every', { exact: false })).toBeVisible();
    await look(boss, 'staff-invites');

    await ann.reload();
    await ann.getByRole('link', { name: 'Invite friends' }).click();
    await expect(ann.getByText('Nobody yet.', { exact: false })).toBeVisible();
    await expect(ann.getByText('2 more invites for 5% off PointMe Gold')).toBeVisible();
    await look(ann, 'invite-empty');
    const code = value(`SELECT "inviteCode" FROM users WHERE id = '${id('8')}'`);
    const guest = await (await browser.newContext({ viewport: PHONE, locale: 'en' })).newPage();
    await guest.goto(`/i/${code}`);
    await expect(guest.getByRole('heading', { name: 'Tom invites you to PointMe' })).toBeVisible();
    await look(guest, 'invite-welcome');
    sql(`UPDATE users SET "createdAt" = now() WHERE "loginEmail" = '${mail('6')}'; DELETE FROM otp_codes WHERE phone = '${mail('6')}'`);
    await guest.getByRole('link', { name: 'Join PointMe' }).click();
    await guest.getByRole('button', { name: 'Email me a code' }).click();
    await guest.getByLabel('Email address').fill(mail('6'));
    await guest.getByRole('button', { name: 'Send code' }).click();
    await guest.getByLabel('6-digit code').fill(CODE);
    await guest.getByRole('button', { name: 'Sign in' }).click();
    const name = guest.getByLabel('Your name');
    await expect(name.or(guest.getByLabel('Invite code'))).toBeVisible();
    if (await name.isVisible()) { await name.fill('Mia Member'); await guest.getByRole('button', { name: /start|continue/i }).click(); }
    await expect(guest.getByLabel('Invite code')).toHaveValue(code); // From the link, through the sign-in.
    await look(guest, 'invite-claim');
    await guest.getByRole('button', { name: 'Use this code' }).click();
    await expect(guest.getByText('Tom invited you.')).toBeVisible();
    await guest.context().close();

    // A first job of the invited person with somebody else. The jobs journey finishes one by hand.
    sql(`INSERT INTO jobs ("clientId", "workerId", category, title, "suggestedPrice", "agreedPrice", urgency, status, area, lat, lng, "matchedAt", "completedAt", "expiresAt") SELECT '${id('6')}', '${id('9')}', 'plumbing', 'Invite test job', 5000, 5000, 'today', 'completed', 'Remera', -1.95, 30.11, now() - interval '3 hours', now(), now();
      UPDATE invites SET state = 'checking', doubt = 'fast' WHERE "inviterId" = '${id('8')}'`);
    await boss.reload();
    await boss.getByRole('button', { name: 'Approve' }).click();
    await boss.getByRole('dialog').getByLabel('Reason, for the permanent record').fill('A real job');
    await boss.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
    await expect(boss.getByRole('cell', { name: /^Counted(?!,)/ })).toBeVisible();
    await ann.goto('/app/alerts');
    await ann.getByRole('link', { name: /Someone you invited finished a first job/ }).first().click();
    await expect(ann).toHaveURL(/\/app\/invite/);
    await expect(ann.getByText('1 more invite for 5% off PointMe Gold')).toBeVisible();
    await look(ann, 'invite-counted');
    sql(`INSERT INTO invites ("inviterId", "invitedId", state, "decidedAt") VALUES ('${id('8')}', '${id('9')}', 'done', now())`);
    await ann.reload();
    await expect(ann.getByText('You get 5% off your next month of PointMe Gold.')).toBeVisible();
    await expect(ann.getByText('8 more invites for 10% off PointMe Gold')).toBeVisible();
    await look(ann, 'invite-discount');
    await ann.getByRole('link', { name: 'PointMe Gold', exact: true }).last().click();
    await expect(ann.getByText('5% off, because of the people you invited')).toBeVisible();
    await expect(ann.getByText('RWF 9,500')).toBeVisible();
    await look(ann, 'gold-discount');
    await ann.getByRole('link', { name: 'Invite friends and pay less for Gold' }).click();
    await expect(ann).toHaveURL(/\/app\/invite/);
  } finally {
    sql(`TRUNCATE point_entries, invites, invite_rules; DELETE FROM jobs WHERE title = 'Invite test job'; DELETE FROM subscriptions WHERE "userId" = '${id('8')}'; DELETE FROM worker_profiles WHERE "userId" = '${id('8')}'`);
    role('9', 'member');
  }
});

test('maps: a list and a map of jobs, pins that group, a full screen, an area searched, and the list when the map fails', async ({ browser }) => {
  test.setTimeout(180_000);
  const id = (n: string) => value(`SELECT id FROM users WHERE "loginEmail" = '${mail(n)}'`);
  const mia = await person(browser, '+250788300006', 'Mia Member');
  const tom = await person(browser, '+250788300008', 'Tom Target');
  const map = tom.locator('[data-map=ready]');
  const pin = (title: string) => tom.locator('.pm-pin').and(tom.getByRole('button', { name: title }));
  try {
    await becomeWorker(tom);
    sql(`INSERT INTO jobs ("clientId", category, title, description, "suggestedPrice", urgency, status, area, lat, lng, "expiresAt") SELECT '${id('6')}', 'plumbing', x.title, 'Water', 7000, 'now', 'open', 'Map Street', w.lat + x.up, w.lng, now() + interval '5 hours' FROM worker_profiles w, (VALUES ('Map job one', 0.012), ('Map job two', 0.012), ('Map job three', -0.012)) x(title, up) WHERE w."userId" = '${id('8')}'`);
    await tom.goto('/app/work');
    await expect(tom.getByRole('button', { name: 'List', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await tom.getByRole('button', { name: 'Map', exact: true }).click();
    await expect(map).toBeVisible({ timeout: 30_000 });
    await expect(tom.getByRole('img', { name: 'Your work place' })).toBeVisible();
    // Strangers see the place rounded, never the exact one.
    const seen = await tom.evaluate(async () => (await (await fetch('/api/jobs/nearby?lat=-1.95&lng=30.1&radiusKm=20')).json() as Array<{ title: string; lat: number; exactLocation: boolean }>).find((j) => j.title === 'Map job three')!);
    expect(seen.exactLocation).toBe(false);
    expect(seen.lat).not.toBe(Number(value("SELECT lat FROM jobs WHERE title = 'Map job three' LIMIT 1")));

    await pin('Map job three').click();
    await expect(pin('Map job three')).toHaveAttribute('aria-pressed', 'true');
    await expect(tom.locator('#jobs > li').first()).toContainText('Map job three');
    await expect(tom.locator('#jobs > li').first()).toHaveAttribute('aria-current', 'true');
    await look(tom, 'map-jobs');
    // Two jobs at one place are one pin with a number. It comes closer, then goes from one to the next.
    const both = tom.getByRole('button', { name: '2 here. Tap to see them' });
    for (let i = 0; i < 4 && (await tom.locator('#jobs > li').first().innerText()).includes('Map job three'); i++) { await both.click(); await tom.waitForTimeout(900); }
    await expect(tom.locator('#jobs > li').first()).toContainText(/Map job (one|two)/);

    await tom.getByRole('button', { name: 'Full-screen map' }).click();
    const box = (await map.boundingBox())!;
    expect(box.height).toBeGreaterThan(700);
    await tom.mouse.move(box.x + 180, box.y + 400); await tom.mouse.down(); await tom.mouse.move(box.x + 180, box.y + 150, { steps: 6 }); await tom.mouse.up();
    await tom.getByRole('button', { name: 'Search this area' }).click();
    await look(tom, 'map-full');
    await tom.keyboard.press('Escape');
    await expect(tom.getByText(/^Around /)).toBeVisible();
    await tom.getByRole('button', { name: 'Back to me' }).click();
    await expect(tom.getByText(/^Around /)).toHaveCount(0);
    await expect(tom.getByRole('link', { name: 'Map job three' })).toBeVisible();

    // The wheel still scrolls the page while the mouse is on the map.
    await map.hover(); const before = await tom.evaluate(() => scrollY); await tom.mouse.wheel(0, 400);
    await expect.poll(() => tom.evaluate(() => scrollY)).toBeGreaterThan(before);

    // Without tiles the list answers.
    await tom.context().route('https://tiles.openfreemap.org/**', (r) => r.abort());
    await tom.reload();
    await tom.getByRole('button', { name: 'Map', exact: true }).click();
    await expect(tom.getByText('The map is not loading. Here is the list.')).toBeVisible({ timeout: 20_000 });
    await expect(tom.getByRole('link', { name: 'Map job three' })).toBeVisible();

    // The place of a new job: a name, then the words that confirm it.
    await mia.goto('/app/new?kind=cleaning');
    await mia.getByLabel('Describe it in your own words').fill('Clean two rooms');
    await mia.getByRole('button', { name: 'Continue' }).click();
    await mia.getByLabel('Search for a place').fill('kimiro');
    await mia.getByRole('button', { name: 'Kimironko' }).click();
    await expect(mia.getByText('The pin is near Kimironko.')).toBeVisible();
    await expect(mia.getByLabel('Neighbourhood')).toHaveValue('Kimironko');
    await expect(mia.locator('[data-map=ready]')).toBeVisible({ timeout: 30_000 });
    await look(mia, 'map-place');
    await mia.getByLabel('Search for a place').fill('paris');
    await expect(mia.getByText('We do not know this name.', { exact: false })).toBeVisible();
  } finally {
    sql(`DELETE FROM jobs WHERE "clientId" = '${id('6')}' AND title LIKE 'Map job%'; DELETE FROM worker_profiles WHERE "userId" = '${id('8')}'`);
    await mia.context().close(); await tom.context().close();
  }
});

test('finding work and workers: filters, saved jobs, a search in three languages, post again, and three columns', async ({ browser }) => {
  test.setTimeout(180_000);
  const id = (n: string) => value(`SELECT id FROM users WHERE "loginEmail" = '${mail(n)}'`);
  const mia = await person(browser, '+250788300006', 'Mia Member');
  const tom = await person(browser, '+250788300008', 'Tom Target');
  try {
    await becomeWorker(tom);
    sql(`INSERT INTO jobs ("clientId", category, title, description, "suggestedPrice", urgency, status, area, lat, lng, "expiresAt") SELECT '${id('6')}', 'plumbing', x.title, 'Water everywhere', 7000, x.urgency, x.status, 'Layout Street', w.lat, w.lng, now() + interval '5 hours' FROM worker_profiles w, (VALUES ('Layout job now', 'now', 'open'), ('Layout job later', 'flexible', 'open'), ('Layout job over', 'today', 'cancelled')) AS x(title, urgency, status) WHERE w."userId" = '${id('8')}'`);
    await tom.goto('/app/work');
    const card = (title: string) => tom.getByRole('listitem').filter({ hasText: title });
    await expect(card('Layout job later')).toBeVisible();
    await tom.getByLabel('When').selectOption('now');
    await expect(card('Layout job later')).toHaveCount(0);
    await expect(card('Layout job now')).toBeVisible();
    await card('Layout job now').getByRole('button', { name: 'Save job' }).click();
    await expect(card('Layout job now').getByRole('button', { name: 'Saved' })).toBeVisible();
    await tom.getByLabel('Distance').selectOption('1');
    await look(tom, 'work-filters');
    await tom.getByRole('button', { name: 'Saved jobs' }).click();
    await expect(card('Layout job now')).toBeVisible();
    await expect(card('Layout job later')).toHaveCount(0);
    await tom.getByRole('link', { name: 'Layout job now' }).click();
    await expect(tom).toHaveURL(/\/app\/jobs\//);
    await expect(tom.getByRole('button', { name: /^Saved ?: Layout job now/ })).toBeVisible();
    await expect(tom.getByRole('heading', { name: 'Your offer' })).toBeVisible();
    await look(tom, 'work-job');

    // The client: one box for services and people, and an earlier job sent again without typing it twice.
    await mia.goto('/app');
    await expect(mia.getByRole('heading', { name: 'Waiting for offers' })).toBeVisible();
    await mia.goto('/app/find?q=plumber'); // Plumbing needs an ID check, so nobody is promised who may not come.
    await expect(mia.getByText('No worker for this near you right now.')).toBeVisible();
    sql(`UPDATE worker_profiles SET "idVerifiedAt" = now() WHERE "userId" = '${id('8')}'`);
    for (const word of ['amazi', 'plomberie', 'plumber']) {
      await mia.goto('/app');
      await mia.getByRole('searchbox').fill(word);
      await mia.getByRole('button', { name: 'Search' }).click();
      await expect(mia.getByRole('link', { name: 'Post a job: Plumbing' })).toBeVisible();
      await expect(mia.getByRole('link', { name: 'Tom Target' })).toBeVisible();
    }
    await look(mia, 'find');
    await mia.getByRole('searchbox').fill('xyzzy');
    await mia.getByRole('button', { name: 'Search' }).click();
    await expect(mia.getByText('Nothing found.', { exact: false })).toBeVisible();
    await mia.goto('/app');
    await mia.getByRole('link', { name: /^Post it again ?: Layout job over/ }).click();
    await expect(mia.getByLabel('Describe it in your own words')).toHaveValue('Water everywhere');
    await mia.getByRole('button', { name: 'Continue' }).click();
    await expect(mia.getByLabel('Neighbourhood')).toHaveValue('Layout Street');

    await tom.setViewportSize({ width: 1280, height: 900 });
    await tom.goto('/app/work');
    await expect(tom.getByRole('complementary', { name: 'Shortcuts' }).getByRole('link', { name: 'Get verified' })).toBeVisible();
    await expect(tom.getByRole('complementary', { name: 'Good to know' })).toBeVisible();
    await expect(card('Layout job later')).toBeVisible();
    await look(tom, 'work-wide');
    await mia.setViewportSize({ width: 1280, height: 900 });
    await mia.goto('/app');
    await expect(mia.getByRole('complementary', { name: 'Shortcuts' })).toBeVisible();
    await look(mia, 'home-wide');
    await mia.goto('/app/new'); // A form keeps the whole attention.
    await expect(mia.getByRole('complementary', { name: 'Shortcuts' })).toHaveCount(0);
  } finally {
    sql(`DELETE FROM jobs WHERE title LIKE 'Layout job%'; DELETE FROM worker_profiles WHERE "userId" = '${id('8')}'`);
  }
});

test('get verified: a worker asks for a time, staff agree a place, and the check is recorded', async ({ browser }) => {
  test.setTimeout(150_000);
  const w = await person(browser, '+250788300008', 'Tom Target');
  await becomeWorker(w);
  const boss = await person(browser, '+250788300009', 'Bea Boss', DESK);
  role('9', 'super');
  const asker = await person(browser, '0780000002', 'Aline Client');
  const wanted = await postJob(asker, 'My sink is leaking');
  try {
    // An offer that would be refused is never asked for: the way to get checked stands in its place.
    await w.goto(wanted);
    await expect(w.getByRole('main').getByRole('link', { name: 'Get verified' }).first()).toBeVisible();
    await expect(w.getByRole('button', { name: 'Send offer' })).toHaveCount(0);
    await look(w, 'job-needs-id');
    sql(`UPDATE jobs SET status = 'cancelled' WHERE title = 'My sink is leaking'`); // Out of the way of the next journeys.
    await w.goto('/app/work');
    await expect(w.getByText('Before you can send offers for Plumbing', { exact: false })).toBeVisible();
    await w.getByRole('link', { name: 'Get verified' }).click();
    await expect(w.getByText('Not started')).toBeVisible();
    await expect(w.getByText('We will contact you to agree a place.')).toBeVisible();
    await look(w, 'verify-none');

    await boss.goto('/admin/workers');
    await boss.getByRole('button', { name: 'Add a place' }).click();
    await boss.getByLabel('Name of the place').fill('Test desk');
    await boss.getByLabel('Neighbourhood').fill('Kimironko');
    await boss.getByRole('textbox', { name: 'Reason, for the permanent record' }).fill('Our first place');
    await look(boss, 'staff-place');
    await boss.getByRole('button', { name: 'Save' }).click();
    await expect(boss.getByText('Test desk')).toBeVisible();

    await w.reload();
    await w.getByRole('button', { name: 'Ask for a time' }).click();
    const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    await w.getByLabel('When suits you?').fill(`${day}T10:00`);
    await expect(w.getByRole('radio', { name: /Test desk/ })).toBeChecked();
    await look(w, 'verify-ask');
    await w.getByRole('button', { name: 'Send the request' }).click();
    await expect(w.getByText('Requested', { exact: true })).toBeVisible();

    await boss.reload();
    const meeting = boss.getByRole('listitem').filter({ hasText: 'Tom Target' }).first();
    await meeting.getByRole('button', { name: 'Confirm a time' }).click();
    await look(boss, 'staff-booking');
    await meeting.getByRole('textbox', { name: 'Reason, for the permanent record' }).fill('Agreed by phone');
    await meeting.getByRole('button', { name: 'Confirm and tell the worker' }).click();
    await expect(meeting.getByText('Booked:', { exact: false })).toBeVisible();

    await w.goto('/app/alerts');
    await w.getByRole('link', { name: /Your ID check is booked/ }).first().click();
    await expect(w).toHaveURL(/\/app\/verify/);
    await expect(w.getByRole('main').getByText('Test desk, Kimironko', { exact: true }).first()).toBeVisible();
    await look(w, 'verify-booked');

    await meeting.getByRole('button', { name: 'ID checked' }).click();
    await look(boss, 'staff-seen');
    await boss.getByRole('dialog').getByLabel('Reason, for the permanent record').fill('Met at the desk');
    await boss.getByRole('dialog').getByRole('button', { name: 'ID checked' }).click();
    await expect(boss.getByText('Nobody has asked for a time.')).toBeVisible();
    await w.reload();
    await expect(w.getByText('Checked', { exact: true })).toBeVisible();
    await look(w, 'verify-checked');
  } finally {
    role('9', 'member');
    sql(`DELETE FROM id_checks; DELETE FROM meeting_places; DELETE FROM worker_profiles WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('8')}')`);
  }
});

test('support: a visitor writes without an account, staff answer, and a member finds the answer', async ({ browser, page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize(PHONE);
  await page.goto('/help?lang=en');
  await page.getByLabel('Search help').fill('Mobile Money');
  await expect(page.getByText('Does it cost anything to ask for help?')).toBeVisible();
  await page.getByLabel('Search help').fill('zzzz');
  await expect(page.getByText('Nothing found.')).toBeVisible();
  await look(page, 'help-search-none');
  await page.getByRole('main').getByRole('link', { name: 'Contact support' }).first().click();
  await expect(page.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
  const write = async (p: Page, message: string, email: string) => {
    await p.getByLabel('What is it about?').selectOption('signin');
    await p.getByLabel('Your message').fill(message);
    await p.getByLabel('Email for our answer').fill(email);
    await p.getByRole('button', { name: 'Send' }).click();
  };
  // Without a connection nothing typed is lost, and the address to write to is there.
  await page.route('**/api/support', (r) => r.abort());
  await write(page, 'My code never arrives.', 'visitor@pointme.test');
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Your message')).toHaveValue('My code never arrives.');
  await look(page, 'contact-offline');
  await page.unroute('**/api/support');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('heading', { name: /We received it. Your number: PM-\d{4}/ })).toBeFocused();
  await look(page, 'contact-sent');

  const member = await person(browser, '+250788300006', 'Mia Member');
  await member.goto('/app/account/requests');
  await expect(member.getByText('You have not written to us yet.')).toBeVisible();
  await look(member, 'requests-empty');
  await member.getByRole('main').getByRole('link', { name: 'Contact support' }).click();
  await expect(member.getByLabel('Email for our answer')).toHaveValue(mail('6'));
  await write(member, 'How do I change my name?', mail('6'));
  await member.getByRole('link', { name: 'View my request' }).click();
  await expect(member).toHaveURL(/\/requests\/\d+$/);
  await expect(member.getByText('How do I change my name?')).toBeVisible();
  await look(member, 'request');

  const staff = await person(browser, '+250788300007', 'Sam Staff', DESK);
  await staff.goto('/admin/support');
  await expect(staff.getByText('This page is for PointMe staff.')).toBeVisible(); // Not staff yet.
  sql(`UPDATE users SET "isAdmin" = true WHERE "loginEmail" = '${mail('7')}'`);
  await staff.reload();
  await look(staff, 'support-inbox');
  await staff.getByRole('button', { name: /How do I change my name/ }).click();
  await staff.getByRole('radio', { name: 'Private note' }).check();
  await staff.getByLabel('Message', { exact: true }).fill('Checked the account.');
  await staff.getByRole('button', { name: 'Save note' }).click();
  await expect(staff.getByText('Checked the account.')).toBeVisible();
  await staff.getByRole('radio', { name: 'Answer the person' }).check();
  await staff.getByLabel('Message', { exact: true }).fill('Open Account, then Edit profile.');
  await staff.getByRole('button', { name: 'Send answer' }).click();
  await expect(staff.getByText('Open Account, then Edit profile.')).toBeVisible();
  const box = staff.getByRole('dialog');
  await staff.getByRole('button', { name: 'Hand over' }).click();
  await box.getByLabel('Assigned to').selectOption({ label: 'Sam Staff' });
  await box.getByLabel('Reason, for the permanent record').fill('Knows the answer');
  await box.getByRole('button', { name: 'Hand over' }).click();
  await expect(staff.getByText('Assigned to: Sam Staff')).toBeVisible();
  await look(staff, 'support-ticket');
  await staff.setViewportSize(PHONE); await look(staff, 'support-ticket-phone');
  await staff.getByRole('button', { name: 'Mark as solved' }).click();
  await box.getByLabel('Reason, for the permanent record').fill('Answered');
  await box.getByRole('button', { name: 'Mark as solved' }).click();
  await expect(staff.getByRole('button', { name: 'Open again' })).toBeVisible();

  // The list tells one request from another, and keeps what was written to itself.
  await member.goto('/app/account/requests');
  await expect(member.getByText('New answer')).toBeVisible();
  await expect(member.getByText('How do I change my name?')).toHaveCount(0);
  await look(member, 'requests');
  const number = (await member.getByRole('main').getByText(/^PM-\d+$/).innerText()).slice(3);
  await member.getByRole('searchbox', { name: 'Search by number' }).fill('99999999');
  await expect(member.getByText('No request like that.')).toBeVisible();
  await member.getByRole('searchbox', { name: 'Search by number' }).fill(`pm ${Number(number)}`);
  await expect(member.getByRole('link', { name: new RegExp(`PM-${number}`) })).toBeVisible();
  await member.goto('/app/alerts');
  await member.getByRole('link', { name: /PointMe answered your request PM-/ }).click();
  await expect(member).toHaveURL(new RegExp(`/requests/${Number(number)}$`));
  await expect(member.getByText('Open Account, then Edit profile.')).toBeVisible();
  await expect(member.getByText('Checked the account.')).toHaveCount(0);
  await expect(member.getByText('Solved')).toBeVisible();
  await member.getByRole('button', { name: 'Write again' }).click();
  await member.getByLabel('Your message').fill('Thank you, it worked.');
  await member.getByRole('button', { name: 'Send' }).click();
  await expect(member.getByText('We are working on it')).toBeVisible();
  // Asks first, then it is cancelled for both sides. The number stays.
  await member.getByRole('button', { name: 'Cancel this request' }).click();
  const ask = member.getByRole('dialog');
  await look(member, 'request-cancel');
  await ask.getByRole('button', { name: 'Keep it' }).click();
  await expect(member.getByText('We are working on it')).toBeVisible();
  await member.getByRole('button', { name: 'Cancel this request' }).click();
  await ask.getByRole('button', { name: 'Cancel this request' }).click();
  await expect(member.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(member.getByRole('button', { name: 'Cancel this request' })).toHaveCount(0);
  await member.getByRole('link', { name: 'My requests' }).first().click();
  await expect(member.getByText('New answer')).toHaveCount(0);
  await member.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(member.getByText('No request like that.')).toBeVisible();
  await member.getByRole('button', { name: 'Cancelled' }).click();
  await expect(member.getByRole('link', { name: new RegExp(`PM-${number}`) })).toBeVisible();
  await staff.goto('/admin/support');
  await staff.getByRole('button', { name: 'Cancelled' }).click();
  await staff.getByRole('button', { name: /Thank you, it worked/ }).click();
  await expect(staff.getByText('The person cancelled this request.', { exact: false })).toBeVisible();
  await look(staff, 'support-cancelled');
  // Somebody else's number looks like one that does not exist.
  const other = await person(browser, '+250788300005', 'Olga Other');
  await other.goto(`/app/account/requests/${Number(number)}`);
  await expect(other.getByRole('main').getByRole('alert')).toContainText('We could not find that.');
  await expect(other.getByText('How do I change my name?')).toHaveCount(0);
  sql(`UPDATE users SET "isAdmin" = false WHERE "loginEmail" = '${mail('7')}'`);
});

/** A super admin made here has already opened the staff pages. The journey "staff actions" goes through that door itself. */
const role = (phone: string, to: string) => sql(`UPDATE users SET role = '${to}', "isAdmin" = ${to === 'admin' || to === 'super'} WHERE "loginEmail" = '${mail(phone)}'; UPDATE refresh_tokens SET "staffAt" = now() WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail(phone)}')`);
test('staff pages: each role sees its own, on a phone and a wide screen', async ({ browser }) => {
  test.setTimeout(150_000);
  const boss = await person(browser, '+250788300007', 'Sam Staff', DESK);
  role('7', 'support');
  await boss.goto('/admin');
  const nav = boss.getByRole('navigation', { name: 'Staff pages' });
  await expect(nav.getByRole('link')).toHaveText(['Today', 'Support', 'People', 'Jobs', 'Services', 'Ratings', 'My account']);
  role('7', 'super');
  await boss.reload();
  await expect(nav.getByRole('link')).toHaveCount(16);
  // Staff never land on the pages for clients and workers.
  for (const path of ['/app', '/app/work', '/app/new', '/app/find']) { await boss.goto(path); await expect(boss, path).toHaveURL(/\/admin$/); }
  await boss.goto('/app/account');
  await expect(boss.getByRole('navigation', { name: 'PointMe' }).getByRole('link')).toHaveText(['Dashboard', /^Alerts/, /Account$/]);
  await expect(boss.getByRole('link', { name: 'Offer your skills' })).toHaveCount(0);
  await expect(boss.getByRole('button', { name: 'Ask Pim' })).toHaveCount(0);
  await look(boss, 'staff-account');
  for (const [size, viewport] of [['phone', PHONE], ['desktop', DESK]] as const) {
    await boss.setViewportSize(viewport);
    for (const page of ['', '/people', '/workers', '/endorsements', '/jobs', '/reports', '/support', '/payments', '/invites', '/services', '/staff', '/log', '/system']) { await boss.goto(`/admin${page}`); await expect(boss.getByRole('heading', { level: 1 })).toBeVisible(); await expect(boss.getByRole('main').getByRole('alert')).toHaveCount(0); await look(boss, `staff${page.replace('/', '-')}-${size}`); }
  }
  await boss.setViewportSize(PHONE);
  await boss.goto('/admin/people');
  await boss.getByRole('button', { name: /People/ }).first().click();
  await look(boss, 'staff-menu-phone');
  await nav.getByRole('link', { name: 'Jobs' }).click();
  await expect(boss.getByRole('heading', { level: 1 })).toHaveText('Jobs');
  await expect(nav.getByRole('link', { name: 'Reports' })).toBeHidden(); // The menu closes after a choice.
  // A file needs a reason too.
  await boss.setViewportSize(DESK);
  await boss.goto('/admin/people');
  await boss.getByRole('button', { name: 'Export' }).click();
  await boss.getByRole('dialog').getByLabel('Reason, for the permanent record').fill('Browser test');
  const file = boss.waitForEvent('download');
  await boss.getByRole('dialog').getByRole('button', { name: 'Export' }).click();
  expect((await file).suggestedFilename()).toMatch(/^pointme-people-.*\.csv$/);
  await boss.goto('/admin/log');
  await boss.getByLabel('Action or words in the note').fill('table.exported');
  await boss.getByRole('button', { name: 'Search' }).click();
  await expect(boss.getByRole('row', { name: /people, \d+ rows: Browser test/ })).toBeVisible();
  role('7', 'member');
});

test('staff actions: a suspension needs a reason and a recent sign-in, and works at once', async ({ browser }) => {
  test.setTimeout(120_000);
  const target = await person(browser, '+250788300008', 'Tom Target');
  const boss = await person(browser, '+250788300009', 'Bea Boss', DESK);
  role('9', 'super');
  await boss.goto('/admin/people');
  await boss.getByLabel('Name, email or phone').fill('Tom Target');
  await boss.getByRole('button', { name: 'Search' }).click();
  await boss.getByRole('button', { name: /Tom Target/ }).click();
  await boss.getByRole('button', { name: 'Suspend' }).click();
  const box = boss.getByRole('dialog');
  await look(boss, 'staff-suspend');
  await box.getByRole('button', { name: 'Suspend' }).click();
  await expect(box).toBeVisible(); // No reason, no suspension.
  await box.getByLabel('Reason, for the permanent record').fill('Browser test');
  sql(`UPDATE refresh_tokens SET "signedInAt" = now() - interval '1 hour' WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('9')}')`);
  await box.getByRole('button', { name: 'Suspend' }).click();
  await expect(box.getByRole('alert')).toHaveText('For your safety, sign in again to do this.');
  await box.getByRole('button', { name: 'Sign in again' }).click();
  await boss.getByRole('button', { name: 'Email me a code' }).click();
  await boss.getByLabel('Email address').fill(mail('9'));
  sql(`DELETE FROM otp_codes WHERE phone = '${mail('9')}'`);
  await boss.getByRole('button', { name: 'Send code' }).click();
  await boss.getByLabel('6-digit code').fill(CODE);
  await boss.getByRole('button', { name: 'Sign in' }).click();
  // Signed in, but the staff pages want their own password. The first time it is chosen here, after a code.
  await expect(boss.getByRole('heading', { name: 'Choose your staff password' })).toBeVisible();
  await expect(boss.getByRole('navigation', { name: 'Staff pages' })).toHaveCount(0);
  await look(boss, 'staff-door-new');
  await boss.getByLabel('New password').fill('blue goats 9');
  await boss.getByRole('button', { name: 'Send code' }).click();
  await expect(boss.getByRole('alert').first()).toHaveText('A super admin needs at least 14 characters.');
  await boss.getByLabel('New password').fill('blue goats walk home');
  sql(`DELETE FROM otp_codes WHERE phone = '${mail('9')}'`);
  await boss.getByRole('button', { name: 'Send code' }).click();
  await boss.getByLabel(/^6-digit code/).fill(CODE);
  await boss.getByRole('button', { name: 'Confirm' }).click();
  await expect(boss.getByRole('heading', { name: 'Tom Target' })).toBeVisible(); // Back where they were.
  // Later the door is shut again. This browser is known, so the password is enough.
  sql(`UPDATE refresh_tokens SET "staffAt" = NULL WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('9')}')`);
  await boss.reload();
  await boss.getByLabel('Password', { exact: true }).fill('not the right one');
  await boss.getByRole('button', { name: 'Open' }).click();
  await expect(boss.getByRole('alert').first()).toBeVisible();
  await look(boss, 'staff-door');
  await boss.getByLabel('Password', { exact: true }).fill('blue goats walk home');
  await boss.getByRole('button', { name: 'Open' }).click();
  await expect(boss.getByRole('heading', { name: 'Tom Target' })).toBeVisible();
  await boss.getByRole('button', { name: 'Suspend' }).click();
  await box.getByLabel('Reason, for the permanent record').fill('Browser test');
  await box.getByRole('button', { name: 'Suspend' }).click();
  await expect(boss.getByText('person.suspended')).toBeVisible();
  await target.goto('/app');
  await expect(target.getByRole('alert')).toBeVisible();
  await boss.getByRole('button', { name: 'Restore' }).click();
  await box.getByLabel('Reason, for the permanent record').fill('Browser test over');
  await box.getByRole('button', { name: 'Restore' }).click();
  await boss.getByRole('button', { name: 'Change role' }).click();
  await box.getByRole('combobox', { name: 'Role' }).selectOption('support');
  await box.getByLabel('Reason, for the permanent record').fill('Helps with requests');
  await box.getByRole('button', { name: 'Change role' }).click();
  await expect(boss.getByText('member to support: Helps with requests')).toBeVisible();
  await boss.goto('/admin/staff');
  await expect(boss.getByRole('link', { name: /Tom Target/ })).toBeVisible();
  for (const p of ['8', '9']) role(p, 'member');
});

test('an error on a page reaches staff, without what the person wrote', async ({ page }) => {
  await page.goto('/help?q=Aline');
  await page.waitForLoadState('networkidle'); // The page listens once its scripts have started.
  const sent = page.waitForResponse('**/api/problems');
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('Aline 0788123456'), filename: `${location.origin}/x.js` })));
  const res = await sent;
  expect(res.status()).toBe(204);
  expect(JSON.parse(res.request().postData()!)).toEqual({ source: 'web', what: 'TypeError', place: '/help', requestId: null, version: 'local' });
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('From an add-on'), filename: 'chrome-extension://x/y.js' })));
  expect(String(sql(`SELECT source || ' ' || what || ' ' || place FROM problems`))).toContain('web TypeError /help');
});

test('a sleeping server: a note explains the wait, and what was typed stays', async ({ page }) => {
  await page.route('**/api/auth/**', async (route) => { await new Promise((r) => { setTimeout(r, 6000); }); await route.fulfill({ status: 502, json: { code: 'API_DOWN', message: '' } }); });
  await page.goto('/login?lang=en');
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await page.getByLabel('Email address').fill('someone@pointme.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText('PointMe is waking up. This can take a minute.')).toBeVisible();
  await expect(page.getByText('Try again in a moment.')).toBeVisible();
  await expect(page.getByText('This can take a minute.')).toBeHidden();
  await expect(page.getByLabel('Email address')).toHaveValue('someone@pointme.test');
});

test('a slow phone: what is typed before the page is ready stays, and the button waits', async ({ page }) => {
  await page.route('**/_next/static/**/*.js', async (route) => { await new Promise((r) => { setTimeout(r, 3000); }); await route.continue(); });
  await page.goto('/login?lang=en', { waitUntil: 'commit' });
  await page.getByLabel('Email address').fill('early@pointme.test');
  for (const name of ['Sign in', 'Email me a code']) await expect(page.getByRole('button', { name })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByLabel('Email address')).toHaveValue('early@pointme.test');
  const sent = page.waitForRequest('**/api/auth/otp');
  await page.getByRole('button', { name: 'Send code' }).click();
  expect((await sent).postDataJSON()).toMatchObject({ email: 'early@pointme.test' });
  await page.goto('/contact?lang=en', { waitUntil: 'commit' });
  await page.getByLabel('Your message').fill('I cannot sign in on my old phone.');
  await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByLabel('Your message')).toHaveValue('I cannot sign in on my old phone.');
});

test('refusals: signed out, unknown address, wrong code, not staff', async ({ page, browser }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await page.getByLabel('Email address').fill('stranger@example.com');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.locator('p[role=alert]')).toBeVisible();
  await page.getByLabel('Email address').fill(mail('0780000007'));
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill('000000');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('p[role=alert]')).toBeVisible();
  await look(page, 'login-wrong-code');
  const client = await person(browser, '0780000005', 'Uwase Client');
  await client.goto('/admin');
  await expect(client.getByText('This page is for PointMe staff.')).toBeVisible();
  await expect(client.getByRole('navigation', { name: 'Staff pages' })).toHaveCount(0);
  // A form on another website, or in a frame without an address, may not act for them.
  for (const origin of ['https://evil.example', 'null']) expect((await client.request.post('/api/auth/logout', { headers: { origin } })).status(), origin).toBe(403);
});

test('client, worker and staff: from request to review, then a report', async ({ browser }) => {
  test.setTimeout(120_000);
  test.setTimeout(150_000);
  const client = await person(browser, '0780000002', 'Aline Client');
  const worker = await person(browser, '0780000003', 'Eric Plumber');
  await look(client, 'client-home-empty');
  await becomeWorker(worker);
  await look(worker, 'worker-feed-empty');

  const url = await postJob(client, 'My kitchen pipe is leaking a lot');
  await look(client, 'client-waiting');
  await worker.reload();
  await expect(worker.getByRole('heading', { name: /pipe/i })).toBeVisible();
  await look(worker, 'worker-feed');
  await worker.getByRole('button', { name: 'Send offer' }).click();
  // Plumbing needs a checked ID (FR-23), so the way to get checked stands where the form will be.
  await expect(worker.getByRole('listitem').getByRole('link', { name: 'Get verified' })).toBeVisible();
  await expect(worker.getByLabel(/^Materials in this price/)).toHaveCount(0);
  const staff = await person(browser, '0780000001', 'Staff Member', DESK);
  sql(`UPDATE users SET "isAdmin" = true WHERE "loginEmail" = '${mail('1')}'`);
  await staff.goto('/admin/workers');
  await staff.getByRole('button', { name: 'ID checked' }).first().click();
  await staff.getByRole('dialog').getByLabel('Reason, for the permanent record').fill('Met at the market');
  await staff.getByRole('dialog').getByRole('button', { name: 'ID checked' }).click();
  await expect(staff.getByText('Nobody waiting.')).toBeVisible();
  await worker.reload();
  await worker.getByRole('button', { name: 'Send offer' }).click();
  // Materials are part of the price, so they can never be the whole of it.
  await worker.getByLabel(/^Materials in this price/).fill('900000');
  await expect(worker.getByText('Materials must cost less than the whole price.')).toBeVisible();
  await expect(worker.getByRole('button', { name: 'Send offer' })).toBeDisabled();
  await worker.getByLabel(/^Materials in this price/).fill('500');
  await look(worker, 'worker-offer');
  await worker.getByRole('button', { name: 'Send offer' }).click();
  await expect(worker.getByText('Your offer is with the client.')).toBeVisible();

  await expect(client.getByRole('heading', { name: 'Choose who comes' })).toBeVisible();
  await expect(client.getByText(/^Labour RWF [\d,]+ \+ materials RWF 500$/)).toBeVisible();
  await look(client, 'client-offers');
  await client.getByRole('button', { name: /^Accept RWF/ }).click();
  await expect(client.getByRole('heading', { name: 'Is the work finished and paid?' })).toBeVisible();
  await expect(client.getByText(/materials RWF 500$/)).toBeVisible();
  await worker.goto(url);
  await expect(worker.getByRole('link', { name: /\+250780000002 \(not confirmed\)/ })).toBeVisible();
  await worker.getByLabel('Write a message').fill('On my way');
  await worker.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(client.getByText('On my way')).toBeVisible();
  await look(worker, 'worker-matched');
  await worker.getByRole('button', { name: 'Mark as done' }).click();
  await client.getByRole('button', { name: 'Mark as done' }).click();
  await expect(client.getByRole('heading', { name: 'All done!' })).toBeVisible();
  await look(client, 'client-finished');
  await client.getByRole('radio', { name: '5 of 5' }).check({ force: true });
  await client.getByRole('button', { name: 'Send review' }).click();
  await expect(client.getByText('Finished and reviewed.')).toBeVisible();
  await client.getByRole('link', { name: 'Ask Eric Plumber' }).click();
  await expect(client.getByText('You are asking Eric Plumber first.')).toBeVisible();
  await client.goto('/app/alerts');
  await expect(client.getByRole('heading', { name: 'Today' })).toBeVisible();
  await look(client, 'client-alerts');
  // An alert opens the part it is about, and is read from then on.
  await client.getByRole('link', { name: /sent an offer/ }).first().click();
  await expect(client).toHaveURL(/\/app\/jobs\/.*#offers$/);
  await client.goto('/app/alerts');
  await client.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(client.getByRole('button', { name: 'Mark all as read' })).toHaveCount(0);
  await client.goto('/app/jobs/00000000-0000-4000-8000-000000000000');
  await expect(client.getByRole('heading', { name: 'This job is no longer here' })).toBeVisible();
  await look(client, 'job-gone');
  await client.goto('/app/account');
  await look(client, 'client-account');

  const second = await postJob(client, 'The bathroom tap is broken');
  await worker.goto(second);
  await worker.getByRole('button', { name: 'Send offer' }).click();
  await client.getByRole('button', { name: /^Accept RWF/ }).click();
  await client.getByRole('button', { name: 'Get help' }).click();
  await look(client, 'client-safety');
  await client.getByRole('button', { name: 'Send report' }).click();
  await expect(client.getByText('Our team is looking into this')).toBeVisible();

  await staff.goto('/admin/reports');
  await expect(staff.getByRole('button', { name: 'Resolve', exact: true })).toBeVisible();
  await look(staff, 'staff-desktop');
  await staff.getByLabel('What did you find and do?').fill('Called both people');
  await staff.getByRole('button', { name: 'Resolve', exact: true }).click();
  await expect(staff.getByText('None open.')).toBeVisible();
  await client.reload();
  await expect(client.getByText('Our team is looking into this')).toHaveCount(0);
});

test('voice note: a client speaks instead of writing, and only the chosen worker keeps hearing it', async ({ browser }) => {
  test.setTimeout(120_000);
  const client = await person(browser, '0780000002', 'Aline Client');
  const worker = await person(browser, '0780000003', 'Eric Plumber');
  await becomeWorker(worker);
  await client.goto('/app/new');
  await client.getByRole('button', { name: 'Record a voice note' }).click();
  await expect(client.getByText('Recording. 0:02 of 1:00')).toBeVisible();
  await look(client, 'voice-recording');
  await client.getByRole('button', { name: 'Stop' }).click();
  // Heard before it is sent, and it can be thrown away.
  await client.getByRole('button', { name: /^Play voice note, 0:0/ }).click();
  await expect(client.getByRole('button', { name: 'Pause voice note' })).toBeVisible();
  await client.getByRole('button', { name: 'Remove' }).click();
  await client.getByRole('button', { name: 'Record a voice note' }).click();
  await expect(client.getByText('Recording. 0:02 of 1:00')).toBeVisible();
  await client.getByRole('button', { name: 'Stop' }).click();
  // The recording is not listened to, so the kind of work is asked for.
  await client.getByRole('button', { name: 'Continue' }).click();
  await expect(client.getByText('Choose the kind of work first.')).toBeVisible();
  await client.getByLabel('Search for a service').fill('robine');
  await client.getByRole('button', { name: 'Plumbing' }).click();
  await look(client, 'voice-ready');
  await client.getByRole('button', { name: 'Continue' }).click();
  await expect(client.getByRole('heading', { name: 'Check your request' })).toBeVisible();
  await expect(client.getByLabel('Title')).toHaveValue('Plumbing: voice note');
  await pay(client, 7000);
  await client.getByLabel('Neighbourhood').fill('Kimironko');
  await client.getByRole('button', { name: 'Use my location' }).click();
  await client.getByRole('button', { name: 'Send to nearby workers' }).click();
  await expect(client.getByText('Asking people nearby')).toBeVisible();
  await expect(client.getByRole('button', { name: /^Play voice note/ })).toBeVisible();
  await look(client, 'voice-client-job');

  await worker.goto('/app/work');
  const card = worker.getByRole('listitem').filter({ hasText: 'Plumbing: voice note' });
  const heard = worker.waitForResponse((r) => r.url().endsWith('/voice'));
  await card.getByRole('button', { name: /^Play voice note/ }).click();
  expect((await heard).headers()['cache-control']).toBe('no-store');
  await expect(card.getByRole('button', { name: 'Pause voice note' })).toBeVisible();
  // The microphone sound really made the trip: a recording of silence would be all one value.
  expect(await worker.evaluate(async (u) => new Set(new Uint8Array(await (await fetch(u)).arrayBuffer()).slice(58)).size, (await heard).url())).toBeGreaterThan(20);
  await look(worker, 'voice-worker-feed');
  await client.getByRole('button', { name: 'Remove voice note' }).click();
  await expect(client.getByRole('button', { name: 'Record a voice note' })).toBeVisible();
  expect(await worker.evaluate(async (u) => (await fetch(u)).status, (await heard).url())).toBe(404);
  await client.getByRole('button', { name: 'Cancel job' }).click();
  await expect(client.getByRole('link', { name: 'Post it again' })).toBeVisible();
});

test('paywall: free jobs used, a declined payment gives nothing, a paid plan opens offers', async ({ browser }) => {
  const worker = await person(browser, '0780000009', 'Jean Declined', DESK); // sandbox payments decline numbers ending in 9
  await becomeWorker(worker);
  sql(`UPDATE worker_profiles SET "jobsCompleted" = 2 WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('9')}')`);
  await worker.reload();
  await expect(worker.getByRole('link', { name: 'Choose a plan to send more offers' })).toBeVisible();
  await look(worker, 'worker-plan-needed-desktop');
  await worker.goto('/plan');
  await worker.getByRole('button').filter({ hasText: 'Pay (test, no real money)' }).first().click();
  await expect(worker.getByText('The payment did not go through. No plan was added.')).toBeVisible();
  await look(worker, 'plan-declined-desktop');

  const paid = await person(browser, '0780000004', 'Marie Paid');
  await becomeWorker(paid);
  sql(`UPDATE worker_profiles SET "jobsCompleted" = 2 WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('4')}')`);
  await paid.goto('/plan');
  await paid.getByRole('button').filter({ hasText: 'Pay (test, no real money)' }).first().click();
  await expect(paid.getByText(/^Plan active until/).first()).toBeVisible();
  await paid.goto('/app/work');
  await expect(paid.getByRole('link', { name: 'Choose a plan to send more offers' })).toHaveCount(0);
});

test('Gold: the exact result before paying, a refused and an approved payment, the badge, and what the super admin sees', async ({ browser }) => {
  test.setTimeout(180_000);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto('/gold');
  await expect(visitor.getByText('RWF 10,000')).toBeVisible();
  await expect(visitor.getByText('Asking for help stays free', { exact: false })).toBeVisible();
  await expect(visitor.getByRole('main').getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login?next=/gold');

  const no = await person(browser, '+250788300009', 'Bea Boss', DESK);
  await no.goto('/gold');
  await no.getByRole('button', { name: 'Pay (test, no real money)' }).click();
  await expect(no.getByText('The payment did not go through. Nothing was added.')).toBeVisible();

  const g = await person(browser, '0780000004', 'Marie Paid');
  await becomeWorker(g);
  await g.goto('/plan');
  await g.getByRole('button', { name: 'Pay (test, no real money)' }).last().click();
  await expect(g.getByText(/^Plan active until/).first()).toBeVisible();
  await g.goto('/app/account');
  await g.getByRole('link', { name: 'PointMe Gold' }).click();
  await expect(g).toHaveURL(/\/gold$/);
  await expect(g.getByText(/Plan days that wait until Gold ends: \d+\./)).toBeVisible();
  await look(g, 'gold-before');
  await g.getByRole('button', { name: 'Pay (test, no real money)' }).click();
  await expect(g.getByText('Thank you. You are a Gold member until', { exact: false })).toBeVisible();
  await look(g, 'gold-paid');
  await g.goto('/app/account');
  await expect(g.getByText('Gold member', { exact: true })).toBeVisible();
  await look(g, 'gold-account');
  const id = value(`SELECT id FROM users WHERE "loginEmail" = '${mail('4')}'`);
  await no.goto(`/app/people/${id}`);
  await expect(no.getByText('It is not an ID check and not a skill level.', { exact: false })).toBeVisible();
  await look(no, 'gold-profile-desktop');
  try {
    role('9', 'super');
    await no.goto('/admin/gold');
    await expect(no.getByRole('cell', { name: 'Marie Paid' }).or(no.getByText('Marie Paid')).first()).toBeVisible();
    await no.getByLabel('Price for 30 days, in RWF').fill('12000');
    await no.getByLabel('Reason, for the permanent record').fill('Trying another price in the test');
    await no.getByRole('button', { name: 'Save' }).click();
    await visitor.reload();
    await expect(visitor.getByText('RWF 12,000')).toBeVisible();
    await no.getByLabel('Gold can be bought').uncheck();
    await no.getByLabel('Reason, for the permanent record').fill('Closing it in the test');
    await no.getByRole('button', { name: 'Save' }).click();
    await expect(no.getByText('Gold is off.', { exact: false })).toBeVisible();
    await look(no, 'staff-gold');
    await visitor.reload();
    await expect(visitor.getByText('Gold cannot be bought now.', { exact: false })).toBeVisible();
  } finally { role('9', 'member'); sql('DELETE FROM gold_rules; UPDATE users SET "goldEndsAt" = NULL'); } // Later journeys expect every worker to hear about a job at once.
});

test('rating: asked once after a finished job, a low one offers help, and a comment is public only when allowed and chosen', async ({ browser }) => {
  test.setTimeout(180_000);
  const id = (n: string) => value(`SELECT id FROM users WHERE "loginEmail" = '${mail(n)}'`);
  const p = await person(browser, '+250788300005', 'Rosa Rater'); const boss = await person(browser, '+250788300009', 'Bea Boss', DESK);
  sql(`DELETE FROM app_ratings; UPDATE users SET "rateAskedAt" = NULL; UPDATE jobs SET status = 'cancelled' WHERE status IN ('matched', 'disputed') AND '${id('5')}' IN ("clientId", "workerId"); UPDATE support_tickets SET status = 'solved' WHERE "userId" = '${id('5')}'; UPDATE payments SET status = 'failed' WHERE status = 'pending'`);
  await p.goto('/get'); await expect(p.getByRole('heading', { name: 'What people say' })).toHaveCount(0); // Nothing invented.
  await p.goto('/app'); await p.waitForLoadState('networkidle'); await expect(p.getByText('How is PointMe working for you?')).toHaveCount(0);
  sql(`INSERT INTO jobs ("clientId", "workerId", category, title, "suggestedPrice", "agreedPrice", urgency, status, area, lat, lng, "matchedAt", "completedAt", "expiresAt") VALUES ('${id('5')}', '${id('9')}', 'plumbing', 'Rating test job', 5000, 5000, 'today', 'completed', 'Remera', -1.95, 30.1, now(), now(), now())`);
  await p.goto('/app'); await expect(p.getByText('How is PointMe working for you?')).toBeVisible();
  await look(p, 'rate-ask');
  await p.getByRole('button', { name: 'Not now' }).click(); await expect(p.getByText('How is PointMe working for you?')).toHaveCount(0);
  await p.reload(); await p.waitForLoadState('networkidle'); await expect(p.getByText('How is PointMe working for you?')).toHaveCount(0);

  await p.goto('/app/account'); await expect(p.getByRole('link', { name: 'Get the mobile app' })).toHaveAttribute('href', '/get'); await look(p, 'account-app');
  await p.getByRole('link', { name: 'Rate PointMe' }).click(); await expect(p.getByRole('heading', { name: 'Rate PointMe' })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
  await p.getByRole('radio', { name: '2 of 5' }).check({ force: true }); await p.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(p.getByText('Sorry that it is not going well.', { exact: false })).toBeVisible(); await expect(p.getByRole('main').getByRole('link', { name: 'Contact support' }).first()).toHaveAttribute('href', '/contact');
  await look(p, 'rate-low');
  await p.getByRole('button', { name: 'Change', exact: true }).click(); await p.getByRole('radio', { name: '4 of 5' }).check({ force: true });
  await p.getByLabel('Add a comment').fill('Somebody came within the hour.'); await p.getByLabel('PointMe may show my comment', { exact: false }).check(); await look(p, 'rate-form');
  await p.getByRole('button', { name: 'Send', exact: true }).click(); await expect(p.getByText('Thank you. You can change this at any time.')).toBeVisible(); await expect(p.getByText('Sorry that it is not going well.', { exact: false })).toHaveCount(0);
  await p.reload(); await expect(p.getByLabel('Add a comment')).toHaveValue('Somebody came within the hour.');

  await p.goto('/get'); await p.waitForLoadState('networkidle'); await expect(p.getByText('Somebody came within the hour.')).toHaveCount(0); // Not before staff looked.
  role('9', 'super'); await boss.goto('/admin/ratings'); await expect(boss.getByText('Somebody came within the hour.')).toBeVisible();
  await boss.getByRole('button', { name: 'Show', exact: true }).click(); const box = boss.getByRole('dialog', { name: 'Show the comment of Rosa Rater?' }); await box.getByLabel('Reason', { exact: false }).fill('Browser test'); await box.getByRole('button', { name: 'Show', exact: true }).click();
  await expect(boss.getByRole('button', { name: 'Hide', exact: true })).toBeVisible(); await look(boss, 'staff-ratings');
  await p.reload(); await expect(p.getByRole('heading', { name: 'What people say' })).toBeVisible(); await expect(p.getByText('4 of 5. Ratings: 1')).toBeVisible(); await expect(p.getByText('Rosa', { exact: true })).toBeVisible(); await look(p, 'get-ratings');
  await p.goto('/get?plain=1'); await expect(p.getByRole('main')).toBeVisible(); await expect(p.locator('a[href*="/plan"], a[href*="/gold"]')).toHaveCount(0);
  sql('DELETE FROM app_ratings'); role('9', 'member');
});

test('offline: the page says so and keeps what was typed', async ({ browser }) => {
  const client = await person(browser, '0780000006', 'Offline Client');
  await client.goto('/app/new');
  await client.getByLabel('Describe it in your own words').fill('The door lock is stuck');
  await client.context().setOffline(true);
  await client.getByRole('button', { name: 'Continue' }).click();
  await expect(client.locator('p[role=alert]')).toBeVisible();
  await expect(client.getByLabel('Describe it in your own words')).toHaveValue('The door lock is stuck');
  await look(client, 'offline');
  await client.context().setOffline(false);
  await client.getByRole('button', { name: 'Continue' }).click();
  await expect(client.getByLabel('Neighbourhood')).toBeVisible();
});

test('hire again: save a worker, ask them by name for a chosen day', async ({ browser }) => {
  // Runs after the first journey, so these two know each other and Eric's ID is checked.
  const client = await person(browser, '0780000002', 'Aline Client');
  const worker = await person(browser, '0780000003', 'Eric Plumber');
  await client.goto('/app');
  await client.getByRole('link', { name: /pipe/i }).first().click();
  await client.locator('a[href^="/app/people/"]').first().click();
  await client.getByRole('button', { name: 'Save worker' }).click();
  await expect(client.getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true');
  await look(client, 'person-saved');
  await client.goto('/app');
  await expect(client.getByRole('heading', { name: 'Your saved workers' })).toBeVisible();
  await look(client, 'client-home-saved');
  await client.getByRole('link', { name: 'Ask Eric Plumber' }).click();
  await client.getByLabel('Describe it in your own words').fill('Fit a new kitchen tap');
  await client.getByRole('button', { name: 'Continue' }).click();
  await client.getByLabel('When').selectOption('day');
  const day = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  await client.getByLabel('Day and time').fill(`${day}T09:30`);
  await pay(client, 8000);
  await client.getByLabel('Neighbourhood').fill('Kimironko');
  await client.getByRole('button', { name: 'Use my location' }).click();
  await look(client, 'job-form-day');
  await client.getByRole('button', { name: 'Send to nearby workers' }).click();
  await expect(client.getByText(/^Starts .*09:30/)).toBeVisible();
  await worker.goto('/app/work');
  await expect(worker.getByText('Asked for you')).toBeVisible();
  await look(worker, 'worker-feed-asked');
  await worker.getByRole('button', { name: 'Send offer' }).first().click();
  await expect(worker.getByLabel('When can you arrive?')).toHaveCount(0); // the client already chose
  await worker.getByRole('button', { name: 'Send offer' }).first().click();
  await expect(worker.getByText('Your offer is with the client.').first()).toBeVisible();
  await client.getByRole('button', { name: /^Accept RWF/ }).click();
  await client.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  await client.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined }); });
  await client.getByRole('button', { name: 'Tell someone you trust' }).click();
  await expect(client.getByText('Copied. Paste it in a message.')).toBeVisible();
  const shared = await client.evaluate(() => navigator.clipboard.readText());
  expect(shared).toContain('Eric Plumber');
  expect(shared).not.toMatch(/\+?250|-1\.9/); // never a phone number or an exact place
  await look(client, 'client-matched-tell');
});

test('join by email: correct the address, ask for a new code, paste it, then add a number people can call', async ({ page }) => {
  sql(`DELETE FROM users WHERE "loginEmail" = 'email@pointme.test'`);
  await page.setViewportSize(PHONE);
  await page.goto('/login?next=/app/new');
  await look(page, 'login-email');
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await page.getByLabel('Email address').fill('person8@pointme.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText(/^You can ask for a new code in \d+ s$/)).toBeVisible();
  await look(page, 'login-code');
  await page.getByRole('button', { name: 'Use another email' }).click();
  await page.getByLabel('Email address').fill('Email@PointMe.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill(` ${CODE.slice(0, 3)} ${CODE.slice(3)} `); // As a mail app copies it.
  await expect(page.getByLabel('6-digit code')).toHaveValue(CODE);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Your name').fill('Diane Email');
  await page.getByRole('button', { name: 'Continue' }).click();
  // A person who came to post a job goes on with it, without a question first.
  await expect(page.getByRole('heading', { name: 'What number can people call?' })).toBeVisible();
  await look(page, 'needs-contact');
  await page.getByLabel('Phone number').fill('12');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('p[role=alert]')).toBeVisible();
  await page.getByLabel('Phone number').fill('0788 000 006');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Describe it in your own words')).toBeVisible();
  await page.goto('/app/account/profile');
  await expect(page.getByLabel('Phone number')).toHaveValue('+250788000006');
  await page.goto('/app/account/settings');
  await expect(page.getByText('email@pointme.test').first()).toBeVisible();
  await look(page, 'account-ways-in');
});

test('passwords: join with one, sign in, forget it, choose another, and change it in Settings', async ({ page }) => {
  test.setTimeout(120_000);
  const fresh = () => sql(`DELETE FROM otp_codes WHERE phone = 'email@pointme.test'; DELETE FROM password_tries`);
  const enter = async (password: string) => { await page.getByLabel('Email address').fill('email@pointme.test'); await page.getByLabel('Password', { exact: true }).fill(password); await page.getByRole('button', { name: 'Sign in' }).click(); };
  const code = async (button: string) => { await page.getByLabel('6-digit code').fill(CODE); await page.getByRole('button', { name: button }).click(); };
  sql(`DELETE FROM users WHERE "loginEmail" = 'email@pointme.test'`); fresh();
  await page.setViewportSize(PHONE);
  await page.goto('/login?lang=en&next=/app/alerts');
  await look(page, 'login-password');
  await enter('quiet hens 7');
  await expect(page.locator('p[role=alert]')).toHaveText('The email address or the password is not right.');
  await page.getByRole('button', { name: 'New here? Make an account' }).click();
  await expect(page.getByLabel('Email address')).toHaveValue('email@pointme.test'); // Not typed twice.
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.locator('p[role=alert]')).toHaveText('That password is easy to guess. Choose another one.');
  await page.getByRole('button', { name: 'Show the password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await look(page, 'login-join');
  await page.getByLabel('Password', { exact: true }).fill('quiet hens 7');
  await page.getByRole('button', { name: 'Send code' }).click();
  await code('Make my account');
  await page.getByLabel('Your name').fill('Diane Email');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/app\/alerts/);
  // The language is saved a moment after the page opens. Without it the next visit starts in Kinyarwanda.
  await expect.poll(() => value(`SELECT locale FROM users WHERE "loginEmail" = 'email@pointme.test'`)).toBe('en');
  await page.goto('about:blank'); await page.context().clearCookies(); await page.goto('/app/account/settings'); // They come back to the page they wanted.
  await enter('quiet hens 7');
  await expect(page).toHaveURL(/\/app\/account\/settings/);
  // A change ends the other sessions, not this one.
  fresh(); await page.getByRole('button', { name: 'Change: Password' }).click();
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('New password').fill('a wet road home');
  await look(page, 'account-password');
  await code('Save password');
  await expect(page.getByText('Password saved. Your other devices are signed out.')).toBeVisible();
  await page.context().clearCookies(); await page.goto('/login?lang=en');
  await enter('quiet hens 7'); await expect(page.locator('p[role=alert]')).toBeVisible();
  fresh(); await page.getByRole('button', { name: 'Forgot password?' }).click();
  await look(page, 'login-forgot');
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('New password').fill('three brown cows');
  await look(page, 'login-forgot-code');
  await code('Save password');
  await expect(page).toHaveURL(/\/app$/);
  await page.goto('about:blank'); // The page would notice that the cookies are gone, and go to the sign-in by itself at the same moment.
  await page.context().clearCookies(); await page.goto('/login?lang=en');
  await enter('three brown cows'); await expect(page).toHaveURL(/\/app$/);
});

test('Google: the button leads to Google, and an answer this browser did not ask for is refused', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute('href', /^\/login\/google/);
  const start = await page.request.get('/login/google', { maxRedirects: 0 });
  const api = await page.request.get(start.headers()['location']!, { maxRedirects: 0 });
  const google = new URL(api.headers()['location']!);
  expect(google.origin).toBe('https://accounts.google.com');
  expect(google.searchParams.get('scope')).toBe('openid email profile');
  await page.goto(`/login/google/done?code=${'x'.repeat(43)}`);
  await expect(page.getByText('Google sign-in did not finish. Please try again.')).toBeVisible();
  await look(page, 'login-google-failed');
});

test('any service: search, an honest answer when nobody is near, and an alert when someone joins', async ({ browser }) => {
  test.setTimeout(120_000);
  const client = await person(browser, '0780000009', 'Grace Client');
  await client.goto('/app/new');
  await client.getByLabel('Describe it in your own words').fill('Gusuka umusatsi ku wa gatandatu');
  await client.getByRole('button', { name: 'Continue' }).click();
  await expect(client.getByRole('group', { name: 'Kind of work' })).toContainText('Hair at home');
  await expect(client.getByText('We do not have enough finished jobs to suggest a price yet.')).toBeVisible();
  await client.getByRole('button', { name: 'Change' }).click();
  await look(client, 'services');
  await client.getByLabel('Search for a service').fill('zzzz');
  await expect(client.getByText('We have no service with that name.')).toBeVisible();
  await client.getByLabel('Search for a service').fill('maquillage');
  await client.getByRole('button', { name: 'Nails and make-up' }).click();
  await expect(client.getByText('Nobody near you offers this yet.')).toBeVisible();
  await client.getByRole('button', { name: 'Tell me when someone joins' }).click();
  await expect(client.getByText('We will tell you when someone near you offers this.')).toBeVisible();
  await look(client, 'nobody-near');

  const worker = await person(browser, '0780000005', 'Diane Nails');
  await worker.goto('/app/work/profile');
  await worker.getByLabel('What do you do best?').fill('Nails and make-up');
  await worker.getByLabel('Search for a service').fill('inzara');
  await worker.getByRole('button', { name: 'Nails and make-up' }).click();
  await worker.getByLabel('Search for a service').fill('');
  await look(worker, 'worker-services');
  await worker.getByRole('button', { name: 'Use my location' }).click();
  await worker.getByRole('button', { name: 'Save' }).click();
  await expect(worker.getByText(/Before you can send offers for .*Nails and make-up.*we need to see your ID/)).toBeVisible();
  sql(`UPDATE worker_profiles SET "idVerifiedAt" = now() WHERE "userId" = (SELECT id FROM users WHERE "loginEmail" = '${mail('0780000005')}')`);
  await worker.goto('/app/work/profile');
  await worker.getByRole('button', { name: 'Save' }).click();
  await expect(worker).toHaveURL(/\/app\/work$/);
  await client.goto('/app/alerts');
  await client.getByRole('link', { name: /Someone near you now offers this: Nails and make-up/ }).click();
  await expect(client).toHaveURL(/\/app\/new\?kind=beauty/);
});

test('account: profile, photo, alerts, devices, blocking, privacy and my data', async ({ browser }) => {
  test.setTimeout(120_000);
  const me = await person(browser, '0780000000', 'Keza Account');
  await me.getByRole('navigation', { name: 'PointMe', exact: true }).getByRole('link', { name: 'Account' }).click();
  await look(me, 'account');
  await me.getByRole('link', { name: 'Your profile' }).click();
  await me.locator('input[type=file]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(await picture(me), 'base64') });
  const face = me.locator('main img').first();
  await expect(face).toBeVisible();
  await expect.poll(() => face.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await me.locator('input[type=file]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(me.locator('p[role=alert]')).toBeVisible();
  await me.getByLabel('Neighbourhood').fill('Remera');
  await me.getByRole('button', { name: 'Kiswahili' }).click();
  await me.getByRole('button', { name: 'Save' }).click();
  await expect(me.getByText('Saved.')).toBeVisible();
  await look(me, 'account-profile');

  await me.goto('/app/work/profile');
  await me.getByLabel('What do you do best?').fill('Weddings and curtains');
  const painting = me.getByRole('button', { name: 'Painting' });
  if (await painting.getAttribute('aria-pressed') !== 'true') await painting.click();
  await me.getByRole('button', { name: 'Use my location' }).click();
  await me.getByLabel('Show my working hours').check();
  await me.getByRole('button', { name: 'Saturday' }).click();
  await look(me, 'worker-hours');
  await me.getByRole('button', { name: 'Save' }).click();
  await expect(me).toHaveURL(/\/app\/work$/);
  const id = await me.evaluate(async () => ((await (await fetch('/api/me')).json()) as { id: string }).id);

  const other = await person(browser, '0780000005', 'Uwase Client');
  await other.goto(`/app/people/${id}`);
  await expect(other.getByText('Monday to Friday. 08:00 to 18:00')).toBeVisible();
  await expect(other.getByText('Kiswahili', { exact: true })).toBeVisible();
  await expect(other.getByText('Remera')).toBeVisible();
  await look(other, 'person-details');
  await other.getByRole('button', { name: 'Block Keza Account' }).click();
  await expect(other.getByText('You blocked this person.')).toBeVisible();
  await expect(other.getByRole('link', { name: 'Ask Keza Account' })).toHaveCount(0);
  await other.goto('/app/account/settings');
  await other.getByRole('button', { name: 'Unblock Keza Account' }).click();
  await expect(other.getByText('Nobody. You can block someone from their profile.')).toBeVisible();

  await me.goto('/app/account/settings');
  const messages = me.getByRole('switch', { name: 'Messages' });
  await expect(messages).toHaveAttribute('aria-checked', 'true');
  await messages.click();
  await expect(messages).toHaveAttribute('aria-checked', 'false');
  // A second sign-in, then signed out from here.
  sql(`DELETE FROM otp_codes WHERE phone = '${mail('0')}'`);
  const second = await person(browser, '0780000000', 'Keza Account');
  await me.reload();
  await expect(me.getByRole('switch', { name: 'Messages' })).toHaveAttribute('aria-checked', 'false');
  await expect(me.getByText('This one')).toBeVisible();
  await look(me, 'account-settings');
  await me.getByRole('button', { name: 'Sign out everywhere else' }).click();
  await expect(me.getByText('You are signed in only here.')).toBeVisible();
  await second.goto('/app');
  await expect(second).toHaveURL(/\/login/);

  await me.goto('/app/account/privacy');
  await look(me, 'account-privacy');
  const [file] = await Promise.all([me.waitForEvent('download'), me.getByRole('button', { name: 'Download my data' }).click()]);
  expect(file.suggestedFilename()).toBe('pointme-my-data.json');
  await me.getByRole('button', { name: 'Delete account' }).click();
  await expect(me).toHaveURL(`${SITE}/`);
});

test('navigation: one bar on every page, one tab for each, every link leads somewhere, and leaving asks first', async ({ browser }) => {
  test.setTimeout(240_000);
  const me = await person(browser, '0780000006', 'Nadia Nav');
  await becomeWorker(me);
  const own = await me.evaluate(async () => (await (await fetch('/api/me')).json() as { id: string }).id);
  const job = await me.evaluate(async () => (await (await fetch('/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ category: 'plumbing', title: 'Navigation job', description: 'A tap', urgency: 'today', suggestedPrice: 5000, lat: -1.9366, lng: 30.1301, area: 'Remera' }) })).json() as { id?: string }).id);
  expect(job, 'a job to look at').toBeTruthy();
  const pages: Array<[string, string]> = [['/app', 'Home'], ['/app/new', 'Home'], ['/app/find?q=tap', 'Home'], [`/app/people/${own}`, 'Home'], ['/app/work', 'Jobs'], [`/app/jobs/${job}`, 'Jobs'], ['/app/alerts', 'Alerts'], ['/app/account', 'Account'], ['/app/account/profile', 'Account'], ['/app/account/settings', 'Account'], ['/app/account/settings/display', 'Account'], ['/app/account/privacy', 'Account'], ['/app/account/requests', 'Account'], ['/app/work/profile', 'Account'], ['/app/work/details', 'Account'], ['/app/verify', 'Account'], ['/app/invite', 'Account'], ['/plan', 'Account']];
  const found = new Map<string, string>();
  /** What sticks out on the right, by name, so a failure says what to repair. */
  const wide = () => me.evaluate(() => document.documentElement.scrollWidth <= innerWidth ? [] : [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => `${e.tagName} ${e.className} ${(e.textContent ?? '').slice(0, 30)}`).slice(0, 5));
  for (const [path, tab] of pages) {
    await me.setViewportSize(PHONE); await me.goto(path);
    const nav = me.getByRole('navigation', { name: 'PointMe', exact: true });
    await expect(nav.locator('[aria-current]'), path).toHaveCount(1); await expect(nav.locator('[aria-current]'), path).toContainText(tab);
    await expect(me.getByRole('heading', { level: 1 }).or(me.locator('main h2')).first(), path).toBeVisible();
    for (const [width, height] of [[320, 640], [360, 740], [768, 1024], [1024, 768], [1280, 800]] as const) {
      await me.setViewportSize({ width, height }); await expect.poll(wide, `${path} at ${width}`).toEqual([]);
      const bar = (await me.locator('header').boundingBox())!; expect(bar.height, `${path} at ${width}`).toBeLessThanOrEqual(60); expect(bar.width).toBe(width);
      const box = (await nav.boundingBox())!; if (width < 768) expect(Math.round(box.y + box.height), `the tabs are at the bottom at ${width}`).toBe(height); else expect(box.y).toBeGreaterThanOrEqual(bar.y - 1);
    }
    // Twice the text size, as a person with weak eyes sets it.
    await me.setViewportSize(PHONE); await me.addStyleTag({ content: 'html{font-size:200%}' }); await expect.poll(wide, `${path} with large text`).toEqual([]); // The page needs a moment to notice its new width.
    for (const href of await me.locator('a[href^="/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!))) if (!found.has(href)) found.set(href, path);
  }
  const dead: string[] = [];
  for (const [href, from] of found) {
    let r = await me.request.get(href, { maxRedirects: 0 }); const next = r.headers()['location'];
    if (next && new URL(next, SITE).origin === SITE) r = await me.request.get(next, { maxRedirects: 3 }); // Google is where the redirect to another site leads.
    if (r.status() >= 400) dead.push(`${href} on ${from}: ${r.status()}`);
  }
  expect(dead).toEqual([]); expect(found.size).toBeGreaterThan(20);
  // Back goes where the person came from, and leads somewhere too when a link opened the page.
  await me.goto(`/app/jobs/${job}`); await me.getByRole('link', { name: 'Back', exact: true }).click(); await expect(me).toHaveURL(/\/app$/);
  await me.getByRole('navigation', { name: 'PointMe', exact: true }).getByRole('link', { name: 'Alerts' }).click(); await expect(me).toHaveURL(/alerts$/);
  await me.goto('/help'); await me.getByRole('banner').getByRole('link', { name: 'Home', exact: true }).click(); await expect(me).toHaveURL(/\/app$/); // Not "Sign in" for somebody who is.
  await me.evaluate((x) => fetch(`/api/jobs/${x}/cancel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), job);
  // Leaving asks first. Afterwards the wanted page is where the next sign-in ends.
  await me.goto('/app/account'); await me.getByRole('button', { name: 'Sign out' }).click();
  const ask = me.getByRole('dialog', { name: 'Sign out of PointMe?' }); await look(me, 'sign-out');
  await ask.getByRole('button', { name: 'Cancel' }).click(); await expect(ask).toBeHidden(); await expect(me).toHaveURL(/account$/);
  await me.getByRole('button', { name: 'Sign out' }).click(); await ask.getByRole('button', { name: 'Sign out' }).click(); await expect(me).toHaveURL(`${SITE}/`);
  await me.goto('/app/account/settings/display'); await expect(me).toHaveURL(/\/login\?next=/);
  await me.getByRole('button', { name: 'Email me a code' }).click();
  await me.getByLabel('Email address').fill(mail('0780000006')); await me.getByRole('button', { name: 'Send code' }).click();
  await me.getByLabel('6-digit code').fill(CODE); await me.getByRole('button', { name: 'Sign in' }).click(); await expect(me).toHaveURL(/settings\/display$/);
});

test('theme: White first, also on a dark phone, then Green and Dark, readable everywhere and right from the first byte', async ({ browser }) => {
  test.setTimeout(180_000);
  const me = await person(browser, '0780000000', 'Keza Account');
  const paint = () => me.evaluate(() => getComputedStyle(document.body).backgroundColor);
  // Someone new starts with White, whatever their phone is set to.
  await me.emulateMedia({ colorScheme: 'dark' }); await me.reload();
  await expect.poll(paint).toBe('rgb(255, 255, 255)');
  const problems: string[] = [];
  me.on('pageerror', (e) => problems.push(e.message)); me.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) problems.push(m.text()); });
  const bar = (p = me) => p.evaluate(() => getComputedStyle(document.querySelector('header')!).backgroundColor);
  await me.goto('/app/account/settings');
  await me.getByRole('link', { name: 'Display' }).click();
  const list = me.getByRole('group', { name: 'Theme' });
  await expect(list.getByRole('radio', { name: 'White' })).toBeChecked();
  const tab = await me.context().newPage(); await tab.goto('/app/account'); await expect(tab.getByRole('link', { name: 'Display White' })).toBeVisible();
  // Without any connection the colours still change at once, here and in the other open page, and nothing is asked of the server.
  await me.context().setOffline(true);
  await list.getByRole('radio', { name: 'Dark' }).check();
  expect(await paint()).toBe('rgb(22, 34, 29)');
  await expect.poll(() => bar(tab)).toBe('rgb(22, 34, 29)');
  await expect(tab.getByRole('link', { name: 'Display Dark' })).toBeVisible();
  await me.context().setOffline(false);
  // The next page comes in the right colours from its first byte. Only the name of the theme changes.
  expect(await (await me.request.get('/app')).text()).toMatch(/<html[^>]*data-theme="dark"/);
  // A slow connection holds back every answer of the server. The colours do not wait for it.
  await me.route('**/*', async (r) => { await new Promise((done) => { setTimeout(done, 4000); }); await r.continue().catch(() => undefined); });
  const before = Date.now(); await list.getByRole('radio', { name: 'Green' }).check();
  expect(await bar()).toBe('rgb(11, 59, 46)'); expect(Date.now() - before).toBeLessThan(2000);
  await me.unroute('**/*', undefined);
  await me.reload(); await expect(list.getByRole('radio', { name: 'Green' })).toBeChecked(); expect(await bar()).toBe('rgb(11, 59, 46)');
  // The back button brings an older page. It wears the new colours too.
  await list.getByRole('radio', { name: 'White' }).check(); await me.goBack(); await expect.poll(bar).toBe('rgb(255, 255, 255)');
  expect(problems).toEqual([]); await tab.close();
  // People who chose Lake or Clay earlier now have White.
  for (const old of ['lake.dark', 'clay.light']) { await me.context().addCookies([{ name: 'pm_look', value: old, url: SITE }]); await me.goto('/app'); await expect.poll(paint).toBe('rgb(255, 255, 255)'); }
  // A cookie somebody edited changes nothing else on the page.
  await me.context().addCookies([{ name: 'pm_look', value: 'x}body{display:none', url: SITE }]);
  expect(await (await me.request.get('/')).text()).not.toContain('display:none}');
  for (const theme of ['white', 'green', 'dark']) {
    await me.context().addCookies([{ name: 'pm_look', value: theme, url: SITE }]);
    for (const path of ['/', '/help', '/login', '/app', '/app/new', '/app/account', '/app/account/settings', '/app/account/settings/display', '/plan', '/gold']) { await me.goto(path); await look(me, `look-${theme}${path.replaceAll('/', '-')}`); }
  }
});
