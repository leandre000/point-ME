import { z } from 'zod';

const optional = z.string().optional().transform((v) => (v ? v : undefined));
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  DATABASE_SSL: z.enum(['true', 'false']).default('false'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  OTP_PEPPER: z.string().min(16),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  /** Shared with the web server so it can pass on the real visitor's IP for rate limiting. */
  WEB_PROXY_SECRET: optional,
  SMS_PROVIDER: z.enum(['console', 'africastalking']).default('console'),
  AT_USERNAME: optional, AT_API_KEY: optional, AT_SENDER_ID: optional,
  PAYMENT_PROVIDER: z.enum(['mock', 'momo']).default('mock'),
  MOMO_BASE_URL: optional, MOMO_SUBSCRIPTION_KEY: optional, MOMO_API_USER: optional, MOMO_API_KEY: optional, MOMO_TARGET_ENV: optional,
  RESEND_API_KEY: optional, BREVO_API_KEY: optional, EMAIL_FROM: z.string().default('PointMe <onboarding@resend.dev>'),
  S3_ENDPOINT: optional, S3_REGION: z.string().default('auto'), S3_BUCKET: optional, S3_ACCESS_KEY_ID: optional, S3_SECRET_ACCESS_KEY: optional,
  AI_PROVIDER: z.enum(['rules', 'gemini']).default('rules'), AI_API_KEY: optional, AI_MODEL: optional,
}).superRefine((c, ctx) => {
  if (c.NODE_ENV !== 'production') return;
  if (c.SMS_PROVIDER === 'console') ctx.addIssue({ code: 'custom', message: 'SMS_PROVIDER=console would print login codes to the logs. Set a real provider in production.' });
  if (c.PAYMENT_PROVIDER === 'mock') ctx.addIssue({ code: 'custom', message: 'PAYMENT_PROVIDER=mock gives plans away for free. Set a real provider in production.' });
});

export type Config = z.infer<typeof schema>;
let cached: Config | undefined;
export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) throw new Error(`Invalid environment:\n${parsed.error.issues.map((i) => `- ${i.path.join('.')} ${i.message}`).join('\n')}`);
  return parsed.data;
}
export function config(): Config { return (cached ??= parseConfig(process.env)); }
