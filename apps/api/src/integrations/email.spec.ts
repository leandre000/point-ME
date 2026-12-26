import { Logger } from '@nestjs/common';

const TEST = 'client@pointme.test', STRANGER = 'aline@example.com';

async function service(extra: Record<string, string> = {}, http = 201) {
  vi.resetModules();
  const env = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(40), OTP_PEPPER: 'y'.repeat(20), NODE_ENV: 'production', APP_ENV: 'staging', PAYMENT_PROVIDER: 'mock', SANDBOX_EMAILS: TEST, SANDBOX_CODE: '123456', ...extra };
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const post = vi.fn(async (_url: string, _init: { body: string }) => new Response('{}', { status: http }));
  vi.stubGlobal('fetch', post);
  const { EmailService } = await import('./integrations.js');
  return { mail: new EmailService(), post };
}
const brevo = { BREVO_API_KEY: 'k', EMAIL_FROM: 'PointMe <hello@pointme.rw>' };

describe('sign-in by email', () => {
  const log = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  beforeAll(async () => { await import('./integrations.js'); }, 60_000); // The first load is slow, and is not what these tests measure.
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); log.mockClear(); });

  it('gives test addresses the shared code and sends nothing', async () => {
    const { mail, post } = await service(brevo);
    mail.check(TEST); expect(mail.code(TEST, '987654')).toBe('123456');
    await mail.sendCode(TEST, '123456', 'en');
    expect(post).not.toHaveBeenCalled();
  });
  it('sends everyone else their own code through Brevo, designed and plain, in their language', async () => {
    const { mail, post } = await service(brevo);
    mail.check(STRANGER); expect(mail.code(STRANGER, '987654')).toBe('987654');
    await mail.sendCode(STRANGER, '987654', 'fr');
    const [url, init] = post.mock.calls[0]!;
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ sender: { name: 'PointMe', email: 'hello@pointme.rw' }, to: [{ email: STRANGER }], subject: '987654 est votre code PointMe' });
    expect(body.textContent).toContain('987654'); expect(body.htmlContent).toContain('<html lang="fr">');
  });
  it('refuses unlisted addresses while there is no email key, and never shares the test code', async () => {
    for (const NODE_ENV of ['production', 'development']) {
      const { mail } = await service({ NODE_ENV });
      expect(() => mail.check(STRANGER)).toThrow(expect.objectContaining({ code: 'TEST_ACCOUNTS_ONLY' }));
      expect(mail.code(STRANGER, '987654')).toBe('987654');
    }
    const { mail } = await service({ SANDBOX_EMAILS: '' });
    expect(() => mail.check(STRANGER)).toThrow(expect.objectContaining({ code: 'EMAIL_OFF' }));
  });
  it('says so when Brevo refuses, without the address or the code in the log', async () => {
    const { mail } = await service(brevo, 401);
    await expect(mail.sendCode(STRANGER, '987654', 'rw')).rejects.toMatchObject({ code: 'EMAIL_FAILED' });
    expect(log).toHaveBeenCalled(); expect(JSON.stringify(log.mock.calls)).not.toMatch(/987654|aline/);
  });
});
