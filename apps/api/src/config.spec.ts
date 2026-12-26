import { isSandbox, parseConfig } from './config.js';

const base = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(40), OTP_PEPPER: 'y'.repeat(20) };
const sms = { SMS_PROVIDER: 'africastalking', AT_USERNAME: 'u', AT_API_KEY: 'k' };
const momo = { PAYMENT_PROVIDER: 'momo', MOMO_BASE_URL: 'https://x', MOMO_SUBSCRIPTION_KEY: 'k', MOMO_API_USER: 'u', MOMO_API_KEY: 'k', MOMO_TARGET_ENV: 'mtnrwanda' };
const sandbox = { SMS_PROVIDER: 'sandbox', SANDBOX_PHONES: '+250780000002', SANDBOX_CODE: '123456' };

describe('configuration', () => {
  it('works with development defaults', () => expect(parseConfig(base)).toMatchObject({ SMS_PROVIDER: 'console', PAYMENT_PROVIDER: 'mock' }));
  it('starts production with real providers', () => { const c = parseConfig({ ...base, NODE_ENV: 'production', ...sms, ...momo }); expect(isSandbox(c)).toBe(false); });
  it('refuses to start production with test providers', () => {
    const start = (env: object) => () => parseConfig({ ...base, NODE_ENV: 'production', ...env });
    expect(start({})).toThrow(/console[\s\S]*mock/);
    expect(start({ ...sandbox, ...momo })).toThrow(/staging only/);
    expect(start({ ...sandbox, ...momo, APP_ENV: 'production' })).toThrow(/staging only/);
    expect(start({ ...sms, PAYMENT_PROVIDER: 'mock', APP_ENV: 'production' })).toThrow(/mock/);
    expect(start({ ...sms, ...momo, MOMO_TARGET_ENV: 'sandbox' })).toThrow(/sandbox/);
  });
  it('lets staging use the sandbox, but never print codes', () => {
    const staging = { ...base, NODE_ENV: 'production', APP_ENV: 'staging' };
    expect(isSandbox(parseConfig({ ...staging, ...sandbox }))).toBe(true);
    expect(() => parseConfig({ ...staging, SMS_PROVIDER: 'console' })).toThrow(/console/);
    expect(() => parseConfig({ ...staging, SMS_PROVIDER: 'sandbox' })).toThrow(/SANDBOX_PHONES/);
  });
  it('sends real codes on staging only to listed numbers, with the keys to do it', () => {
    const staging = { ...base, NODE_ENV: 'production', APP_ENV: 'staging', ...sandbox };
    expect(parseConfig(staging).SANDBOX_SMS_PHONES).toEqual([]);
    expect(parseConfig({ ...staging, SANDBOX_SMS_PHONES: '' }).SANDBOX_SMS_PHONES).toEqual([]);
    expect(parseConfig({ ...staging, AT_USERNAME: 'u', AT_API_KEY: 'k', SANDBOX_SMS_PHONES: '0788 000 111, +250738000222' }).SANDBOX_SMS_PHONES).toEqual(['+250788000111', '+250738000222']);
    expect(() => parseConfig({ ...staging, SANDBOX_SMS_PHONES: '0788000111' })).toThrow(/AT_API_KEY/);
    expect(() => parseConfig({ ...staging, AT_USERNAME: 'u', AT_API_KEY: 'k', SANDBOX_SMS_PHONES: '12345' })).toThrow(/Rwandan mobile/);
  });
  it('refuses missing keys and a weak signing secret', () => {
    expect(() => parseConfig({ ...base, NODE_ENV: 'production', SMS_PROVIDER: 'africastalking', ...momo })).toThrow(/AT_USERNAME/);
    expect(() => parseConfig({ ...base, JWT_SECRET: 'short' })).toThrow(/32/);
  });
});
