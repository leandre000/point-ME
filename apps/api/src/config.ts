import { phoneSchema } from '@pointme/shared';
import { z } from 'zod';

const optional = z.string().optional().transform((v) => (v ? v : undefined));
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** staging allows the labelled sandbox providers on a public test site. production never does. */
  APP_ENV: z.enum(['local', 'staging', 'production']).optional(),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  DATABASE_SSL: z.enum(['true', 'false']).default('false'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  OTP_PEPPER: z.string().min(16),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  /** Shared with the web server so it can pass on the real visitor's IP for rate limiting. */
  WEB_PROXY_SECRET: optional,
  /** Off: nobody signs in by phone. The adapter stays, so it can be switched on again without new code. */
  SMS_PROVIDER: z.enum(['off', 'console', 'sandbox', 'africastalking']).default('off'),
  /** Staging only: the one code that every listed test account uses. */
  SANDBOX_CODE: optional,
  /** Staging only, with SMS_PROVIDER=sandbox: the numbers that may sign in, separated by commas. */
  SANDBOX_PHONES: optional,
  /** Staging only: real numbers, such as the owner's, that get their own code by SMS. Everyone else is still kept out. */
  SANDBOX_SMS_PHONES: z.string().optional().transform((v, ctx) => (v ?? '').split(',').filter((p) => p.trim()).map((p) => {
    const phone = phoneSchema.safeParse(p);
    if (!phone.success) ctx.addIssue({ code: 'custom', message: 'needs Rwandan mobile numbers, separated by commas.' });
    return phone.data ?? '';
  })),
  /** Staging only: test addresses that sign in with SANDBOX_CODE. Nothing is sent to them. */
  SANDBOX_EMAILS: z.string().optional().transform((v) => (v ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)),
  /** The one super admin. Given only after this address is proven by a code or by Google. */
  SUPER_ADMIN_EMAIL: z.string().optional().transform((v) => v?.trim().toLowerCase() || undefined),
  /** Sign in with Google. Both or neither: without them the button is hidden. */
  GOOGLE_CLIENT_ID: optional, GOOGLE_CLIENT_SECRET: optional,
  /** Where Google sends people back to. Render fills in RENDER_EXTERNAL_URL by itself. */
  API_PUBLIC_URL: optional, RENDER_EXTERNAL_URL: optional,
  AT_USERNAME: optional, AT_API_KEY: optional, AT_SENDER_ID: optional,
  PAYMENT_PROVIDER: z.enum(['mock', 'momo']).default('mock'),
  /** During the launch: everyone may send offers, and nobody can pay. The owner decides when it starts and ends. */
  PLANS_FREE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  MOMO_BASE_URL: optional, MOMO_SUBSCRIPTION_KEY: optional, MOMO_API_USER: optional, MOMO_API_KEY: optional, MOMO_TARGET_ENV: optional,
  EXPO_ACCESS_TOKEN: optional, RESEND_API_KEY: optional, BREVO_API_KEY: optional, EMAIL_FROM: z.string().default('PointMe <onboarding@resend.dev>'),
  /** What the email plan allows in a day. Brevo's free plan: 300. */
  EMAIL_DAILY_LIMIT: z.coerce.number().int().min(1).default(300),
  S3_ENDPOINT: optional, S3_REGION: z.string().default('auto'), S3_BUCKET: optional, S3_ACCESS_KEY_ID: optional, S3_SECRET_ACCESS_KEY: optional,
  AI_PROVIDER: z.enum(['rules', 'gemini']).default('rules'), AI_API_KEY: optional, AI_MODEL: optional,
}).superRefine((c, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
  if (c.SMS_PROVIDER === 'sandbox' && (!c.SANDBOX_PHONES || !/^\d{6}$/.test(c.SANDBOX_CODE ?? ''))) fail('SMS_PROVIDER=sandbox needs SANDBOX_PHONES and a 6-digit SANDBOX_CODE.');
  if (c.SMS_PROVIDER === 'sandbox' && c.SANDBOX_SMS_PHONES.length && (!c.AT_USERNAME || !c.AT_API_KEY)) fail('SANDBOX_SMS_PHONES needs AT_USERNAME and AT_API_KEY.');
  if (c.SMS_PROVIDER === 'africastalking' && c.NODE_ENV === 'production' && (!c.AT_USERNAME || !c.AT_API_KEY)) fail('SMS_PROVIDER=africastalking needs AT_USERNAME and AT_API_KEY.');
  if (Boolean(c.GOOGLE_CLIENT_ID) !== Boolean(c.GOOGLE_CLIENT_SECRET)) fail('Google sign-in needs both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.');
  if (c.SANDBOX_EMAILS.length && !/^\d{6}$/.test(c.SANDBOX_CODE ?? '')) fail('SANDBOX_EMAILS needs a 6-digit SANDBOX_CODE.');
  if (c.SUPER_ADMIN_EMAIL && c.SANDBOX_EMAILS.includes(c.SUPER_ADMIN_EMAIL)) fail('SUPER_ADMIN_EMAIL must not be in SANDBOX_EMAILS: everyone who knows the shared code could become super admin.');
  if (c.BREVO_API_KEY && c.EMAIL_FROM.includes('resend.dev')) fail('BREVO_API_KEY needs EMAIL_FROM: an address that is confirmed as a sender in Brevo.');
  if (c.PAYMENT_PROVIDER === 'momo' && c.NODE_ENV === 'production' && !(c.MOMO_BASE_URL && c.MOMO_SUBSCRIPTION_KEY && c.MOMO_API_USER && c.MOMO_API_KEY && c.MOMO_TARGET_ENV)) fail('PAYMENT_PROVIDER=momo needs every MOMO_ setting.');
  if (c.NODE_ENV !== 'production') return;
  if (c.SMS_PROVIDER === 'console') fail('SMS_PROVIDER=console would print login codes to the logs. Set a real provider in production.');
  if (c.APP_ENV === 'staging') return;
  if (!c.RESEND_API_KEY && !c.BREVO_API_KEY) fail('Nobody could sign in: set BREVO_API_KEY or RESEND_API_KEY, and EMAIL_FROM.');
  if (c.SANDBOX_EMAILS.length) fail('SANDBOX_EMAILS lets listed addresses in with a shared code. It is for APP_ENV=staging only.');
  if (c.SMS_PROVIDER === 'sandbox') fail('SMS_PROVIDER=sandbox lets listed numbers in with a shared code. It is for APP_ENV=staging only.');
  if (c.PAYMENT_PROVIDER === 'momo' && c.MOMO_TARGET_ENV === 'sandbox') fail('MOMO_TARGET_ENV=sandbox is for APP_ENV=staging only.');
  if (c.PAYMENT_PROVIDER === 'mock' && !c.PLANS_FREE) ctx.addIssue({ code: 'custom', message: 'PAYMENT_PROVIDER=mock gives plans away for free. Set a real provider in production.' });
});

export type Config = z.infer<typeof schema>;
let cached: Config | undefined;
export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) throw new Error(`Invalid environment:\n${parsed.error.issues.map((i) => `- ${i.path.join('.')} ${i.message}`).join('\n')}`);
  return parsed.data;
}
export function config(): Config { return (cached ??= parseConfig(process.env)); }
/** True when money or test accounts are pretend. The apps show a banner. No SMS at all is not a test. */
export const isSandbox = (c = config()): boolean => c.SMS_PROVIDER === 'console' || c.SMS_PROVIDER === 'sandbox' || c.SANDBOX_EMAILS.length > 0 || (c.PAYMENT_PROVIDER === 'mock' && !c.PLANS_FREE) || c.MOMO_TARGET_ENV === 'sandbox';
/** Email codes need a provider. On a computer in development they are printed instead. */
export const canEmail = (c = config()): boolean => Boolean(c.RESEND_API_KEY || c.BREVO_API_KEY) || c.NODE_ENV !== 'production';
/** The website this API belongs to: the first allowed origin. */
export const webUrl = (c = config()): string => c.CORS_ORIGINS.split(',')[0]!.trim().replace(/\/$/, '');
export const apiUrl = (c = config()): string => (c.API_PUBLIC_URL ?? c.RENDER_EXTERNAL_URL ?? `http://localhost:${c.PORT}`).replace(/\/$/, '');

/** The release that is running, as a short Git commit. */
export const VERSION = (process.env['RENDER_GIT_COMMIT'] ?? 'local').slice(0, 7);
