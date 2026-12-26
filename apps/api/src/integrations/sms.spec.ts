import { Logger } from '@nestjs/common';

const OWNER = '+250788000111', TEST = '+250780000002', STRANGER = '+250788999999';
const answer = (statusCode: number, status: string) => ({ SMSMessageData: { Message: 'Sent to 1/1', Recipients: [{ statusCode, status, number: OWNER, cost: 'RWF 12' }] } });

async function service(body: unknown, http = 201) {
  vi.resetModules();
  const env = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(40), OTP_PEPPER: 'y'.repeat(20), NODE_ENV: 'production', APP_ENV: 'staging', SMS_PROVIDER: 'sandbox', SANDBOX_PHONES: `+250780000001, ${TEST}`, SANDBOX_CODE: '123456', SANDBOX_SMS_PHONES: '0788000111', AT_USERNAME: 'pointme', AT_API_KEY: 'k', PAYMENT_PROVIDER: 'mock' };
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const post = vi.fn(async (_url: string, _init: { body: URLSearchParams }) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: http }));
  vi.stubGlobal('fetch', post);
  const { SmsService } = await import('./integrations.js');
  return { sms: new SmsService(), post };
}

describe('sms on the test site', () => {
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  beforeAll(async () => { await import('./integrations.js'); }, 60_000); // The first load is slow, and is not what these tests measure.
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); log.mockClear(); });

  it('gives test numbers the shared code and sends nothing', async () => {
    const { sms, post } = await service(answer(101, 'Success'));
    expect(sms.code(TEST, '987654')).toBe('123456');
    await sms.send(TEST, 'hello');
    expect(post).not.toHaveBeenCalled();
  });
  it('sends a listed number its own code, on the live host', async () => {
    const { sms, post } = await service(answer(101, 'Success'));
    expect(sms.code(OWNER, '987654')).toBe('987654');
    await sms.send(OWNER, '987654 is your PointMe code.');
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]![0]).toBe('https://api.africastalking.com/version1/messaging');
    expect(Object.fromEntries(post.mock.calls[0]![1].body)).toEqual({ username: 'pointme', to: OWNER, message: '987654 is your PointMe code.' });
  });
  it('keeps everyone else out', async () => {
    const { sms } = await service(answer(101, 'Success'));
    expect(() => sms.code(STRANGER, '987654')).toThrow(/test site/);
  });
  it.each([
    ['no credit', answer(405, 'InsufficientBalance'), 201, /405 InsufficientBalance/],
    ['a refused sender name', { SMSMessageData: { Message: 'InvalidSenderId', Recipients: [] } }, 201, /InvalidSenderId/],
    ['an answer that is not JSON', 'oops', 201, /unreadable/],
    ['a wrong key', 'The supplied authentication is invalid', 401, /401/],
  ])('says so when nothing was sent: %s', async (_, body, http, reason) => {
    const { sms } = await service(body, http);
    await expect(sms.send(OWNER, '987654 is your PointMe code.')).rejects.toMatchObject({ response: { code: 'SMS_FAILED' } });
    const logged = String(log.mock.calls[0]![0]);
    expect(logged).toMatch(reason);
    expect(logged).not.toMatch(/788000111|987654/);
  });
});
