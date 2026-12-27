import { readFileSync } from 'node:fs';
import { apiUrl, canEmail, isSandbox, parseConfig, webUrl } from './config.js';

const base = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(40), OTP_PEPPER: 'y'.repeat(20) };
const mail = { BREVO_API_KEY: 'k', EMAIL_FROM: 'PointMe <hello@pointme.rw>' };
const sms = { ...mail, SMS_PROVIDER: 'africastalking', AT_USERNAME: 'u', AT_API_KEY: 'k' };
const momo = { PAYMENT_PROVIDER: 'momo', MOMO_BASE_URL: 'https://x', MOMO_SUBSCRIPTION_KEY: 'k', MOMO_API_USER: 'u', MOMO_API_KEY: 'k', MOMO_TARGET_ENV: 'mtnrwanda' };
const sandbox = { SMS_PROVIDER: 'sandbox', SANDBOX_PHONES: '+250780000002', SANDBOX_CODE: '123456' };

describe('configuration', () => {
  it('works with development defaults', () => expect(parseConfig(base)).toMatchObject({ SMS_PROVIDER: 'off', PAYMENT_PROVIDER: 'mock' }));
  it('starts production with real providers', () => { const c = parseConfig({ ...base, NODE_ENV: 'production', ...sms, ...momo }); expect(isSandbox(c)).toBe(false); });
  it('starts production without any SMS, and that is not a test site', () => { const c = parseConfig({ ...base, NODE_ENV: 'production', ...mail, ...momo }); expect([c.SMS_PROVIDER, isSandbox(c)]).toEqual(['off', false]); });
  it('refuses to start production when nobody could sign in', () => {
    expect(() => parseConfig({ ...base, NODE_ENV: 'production', ...momo })).toThrow(/Nobody could sign in/);
    expect(() => parseConfig({ ...base, NODE_ENV: 'production', ...momo, BREVO_API_KEY: 'k' })).toThrow(/confirmed as a sender/);
  });
  it('lets listed test addresses in on staging without any SMS', () => {
    const c = parseConfig({ ...base, NODE_ENV: 'production', APP_ENV: 'staging', ...momo, SANDBOX_EMAILS: 'Client@PointMe.test', SANDBOX_CODE: '123456' });
    expect([c.SANDBOX_EMAILS, isSandbox(c), canEmail(c)]).toEqual([['client@pointme.test'], true, false]);
    expect(() => parseConfig({ ...base, SANDBOX_EMAILS: 'a@pointme.test' })).toThrow(/SANDBOX_CODE/);
    // Off until the owner decides. When on, production can open without a payment provider, and it is no test site.
    const live = { ...base, NODE_ENV: 'production', APP_ENV: 'production', BREVO_API_KEY: 'x', EMAIL_FROM: 'PointMe <a@example.com>' };
    expect(() => parseConfig(live)).toThrow(/mock gives plans away/); expect(parseConfig(base).PLANS_FREE).toBe(false);
    expect(isSandbox(parseConfig({ ...live, PLANS_FREE: 'true' }))).toBe(false);
    // The shared code would open the most powerful account to everyone who knows it.
    expect(() => parseConfig({ ...base, SANDBOX_EMAILS: 'a@pointme.test', SANDBOX_CODE: '123456', SUPER_ADMIN_EMAIL: 'A@pointme.test ' })).toThrow(/super admin/);
    expect(parseConfig({ ...base, SUPER_ADMIN_EMAIL: '' }).SUPER_ADMIN_EMAIL).toBeUndefined();
  });
  it('refuses to start production with test providers', () => {
    const start = (env: object) => () => parseConfig({ ...base, NODE_ENV: 'production', ...env });
    expect(start({ ...mail, SMS_PROVIDER: 'console' })).toThrow(/console[\s\S]*mock/);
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

describe('email and Google sign-in settings', () => {
  const live = { NODE_ENV: 'production', APP_ENV: 'staging', DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(32), OTP_PEPPER: 'x'.repeat(16), SMS_PROVIDER: 'sandbox', SANDBOX_PHONES: '+250780000001', SANDBOX_CODE: '123456' };
  it('shows email only when something can send it', () => {
    expect(canEmail(parseConfig({ ...live, SANDBOX_EMAILS: 'a@pointme.test' }))).toBe(false);
    expect(canEmail(parseConfig({ ...live, ...mail }))).toBe(true);
  });
  it('wants both Google settings, or neither', () => { expect(() => parseConfig({ ...live, GOOGLE_CLIENT_ID: 'only' })).toThrow(/both/); });
  it('never lets shared test addresses near real sign-in', () => { expect(() => parseConfig({ ...live, APP_ENV: 'production', ...momo, ...mail, SMS_PROVIDER: 'off', SANDBOX_EMAILS: 'a@pointme.test' })).toThrow(/SANDBOX_EMAILS/); });
  it('starts with the settings of the production file, and that file names no test setting', () => {
    const file = readFileSync(new URL('../../../render.production.yaml', import.meta.url), 'utf8');
    const env = Object.fromEntries([...file.matchAll(/key: (\w+), (?:value: "?([^"}]+?)"? \}|(?:sync|generateValue))/g)].map(([, key, value]) => [key!, value ?? 'filled-in-by-the-owner-in-render-0123']));
    expect(Object.keys(env).filter((k) => k.startsWith('SANDBOX'))).toEqual([]);
    const c = parseConfig({ ...env, EMAIL_FROM: 'PointMe <hello@example.com>', SUPER_ADMIN_EMAIL: 'owner@example.com' });
    expect(c).toMatchObject({ APP_ENV: 'production', PAYMENT_PROVIDER: 'momo', PLANS_FREE: false }); expect(isSandbox(c)).toBe(false);
  });
  it('knows its own address and the website it serves', () => {
    const c = parseConfig({ ...live, RENDER_EXTERNAL_URL: 'https://api.example/', CORS_ORIGINS: 'https://web.example, https://other.example' });
    expect([apiUrl(c), webUrl(c)]).toEqual(['https://api.example', 'https://web.example']);
  });
});
