import { parseConfig } from './config.js';

const base = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(40), OTP_PEPPER: 'y'.repeat(20) };
describe('configuration', () => {
  it('works with development defaults', () => expect(parseConfig(base)).toMatchObject({ SMS_PROVIDER: 'console', PAYMENT_PROVIDER: 'mock' }));
  it('refuses to start production with development providers', () => {
    expect(() => parseConfig({ ...base, NODE_ENV: 'production' })).toThrow(/console[\s\S]*mock/);
    expect(() => parseConfig({ ...base, NODE_ENV: 'production', SMS_PROVIDER: 'africastalking', PAYMENT_PROVIDER: 'momo' })).not.toThrow();
  });
  it('refuses a weak signing secret', () => expect(() => parseConfig({ ...base, JWT_SECRET: 'short' })).toThrow(/32/));
});
