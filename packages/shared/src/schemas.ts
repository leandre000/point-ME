import { PASSWORD_MAX } from './password.js';
import { GIVEN_ROLES } from './roles.js';
import { z } from 'zod';
import { CATEGORY_IDS, MAX_SKILLS } from './catalog.js';
import { GOLD_MAX_DISCOUNT } from './gold.js';
import { cleanCode, isInviteCode } from './invites.js';
import { MAX_DAYS_AHEAD } from './domain.js';

/** Drops characters nobody types, which could hide text or change its direction. Line breaks stay. */
const plainText = (max: number, min = 1) => z.string().max(max * 2).transform((v) => v.replace(/\r\n?/g, '\n').replace(/(?![\n\u200c\u200d])[\p{Cc}\p{Cf}]/gu, ' ').trim()).pipe(z.string().min(min).max(max));

/** Accepts 078..., 25078... or +25078... and always returns +2507XXXXXXXX. */
export const phoneSchema = z.string().transform((v) => v.replace(/[\s-]/g, '')).transform((v) => (v.startsWith('07') ? `+25${v}` : v.startsWith('250') ? `+${v}` : v))
  .pipe(z.string().regex(/^\+2507[2389]\d{7}$/, 'Enter a valid Rwandan mobile number'));

export const point = { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) };
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
/** A code goes to a phone or to an email address, never to both. */
export type Contact = { phone: string; email?: undefined } | { email: string; phone?: undefined };
const contact = { phone: phoneSchema.optional(), email: emailSchema.optional() };
const one = (c: { phone?: string; email?: string }) => (c.phone === undefined) !== (c.email === undefined);
const locale = z.enum(['rw', 'en', 'fr']).optional();
export const requestOtpSchema = z.object({ ...contact, /** The language of the email. */ locale }).refine(one, { path: ['phone'], message: 'Give a phone number or an email address' });
/** Checked by `passwordProblem` when it is new. When signing in, any text is only right or wrong. */
const anyPassword = z.string().min(1).max(PASSWORD_MAX);
const sixDigits = z.string().regex(/^\d{6}$/);
export const passwordSignInSchema = z.object({ email: emailSchema, password: anyPassword });
export type PasswordSignIn = z.infer<typeof passwordSignInSchema>;
/** A new account and a forgotten password take the same road: the code proves the address, then the password is kept. */
export const passwordSetSchema = z.object({ email: emailSchema, code: sixDigits, password: anyPassword });
export type PasswordSet = z.infer<typeof passwordSetSchema>;
export const myPasswordSchema = z.object({ code: sixDigits, password: anyPassword });
export type MyPassword = z.infer<typeof myPasswordSchema>;
/** `device` is what the server gave this phone or browser the first time. */
export const staffDoorSchema = z.object({ password: anyPassword, /** Choose this password, new or instead of a forgotten one. The code proves the address. */ set: z.boolean().optional(), code: sixDigits.optional(), device: z.string().max(100).optional() });
export type StaffDoorInput = z.infer<typeof staffDoorSchema>;
export const verifyOtpSchema = z.object({ ...contact, code: z.string().regex(/^\d{6}$/) }).refine(one, { path: ['phone'], message: 'Give a phone number or an email address' });
/** The app or website keeps the verifier and sends only its fingerprint first, so a stolen code is useless. */
export const googleStartSchema = z.object({ challenge: z.string().regex(/^[\w-]{43}$/), to: z.enum(['web', 'app']) });
export const googleFinishSchema = z.object({ code: z.string().regex(/^[\w-]{43}$/), verifier: z.string().regex(/^[\w-]{43,128}$/) });
export const refreshSchema = z.object({ refreshToken: z.string().min(20) });
/** What people in Kigali speak with each other. Swahili is not an app language, but many workers speak it. */
export const SPOKEN_LANGUAGES = ['rw', 'en', 'fr', 'sw'] as const;
export type SpokenLanguage = (typeof SPOKEN_LANGUAGES)[number];
/** Alerts a person may silence. News about their own job, their account or their safety always reaches the phone. */
export const ALERT_TYPES = ['jobs', 'offers', 'messages', 'reminders'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];
const unique = <T>(list: T[]) => [...new Set(list)];

export const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  email: z.email().optional(),
  locale,
  /** The number a matched person may call. Typed, never checked, and it never signs anyone in. */
  contactPhone: phoneSchema.optional(),
  /** The neighbourhood on the profile. Empty removes it. */
  area: z.string().trim().max(60).transform((v) => v || null).optional(),
  languages: z.array(z.enum(SPOKEN_LANGUAGES)).max(8).transform(unique).optional(),
  mutedAlerts: z.array(z.enum(ALERT_TYPES)).max(8).transform(unique).optional(),
});
export const workerProfileSchema = z.object({
  headline: z.string().trim().min(3).max(80),
  skills: z.array(z.enum(CATEGORY_IDS)).min(1).max(MAX_SKILLS),
  ...point,
  radiusKm: z.number().int().min(1).max(20).default(5),
  isAvailable: z.boolean().default(true),
  /** Left out by older apps, which then keep what was saved. Null removes it. */
  hours: z.object({ days: z.array(z.number().int().min(1).max(7)).min(1).max(7).transform((d) => unique(d).sort((a, b) => a - b)), opensAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), closesAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }).refine((h) => h.opensAt < h.closesAt, { path: ['closesAt'], message: 'Closing time must be after opening time.' }).nullable().optional(),
});
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** How far ahead an ID check can be asked for or booked. */
export const MAX_CHECK_DAYS = 30;
const soon = z.iso.datetime({ offset: true }).refine((v) => { const h = (Date.parse(v) - Date.now()) / 3_600_000; return h > 0 && h <= MAX_CHECK_DAYS * 24; }, `Choose a time in the next ${MAX_CHECK_DAYS} days.`);
export const checkRequestSchema = z.object({ wantedAt: soon, placeId: z.uuid().optional(), wish: z.string().trim().max(200).default('') });
export type CheckRequestInput = z.infer<typeof checkRequestSchema>;
/** One of our places, or the place that was agreed, in words. */
export const bookCheckSchema = z.object({ meetAt: soon, placeId: z.uuid().optional(), place: z.string().trim().max(160).default(''), reason: plainText(500, 5) }).refine((b) => b.placeId || b.place.length >= 3, { path: ['place'], message: 'Choose or write a place.' });
export type BookCheckInput = z.infer<typeof bookCheckSchema>;
export const placeSchema = z.object({ reason: plainText(500, 5), name: z.string().trim().min(3).max(80), area: z.string().trim().min(2).max(80), directions: z.string().trim().max(200).default(''), days: z.array(z.number().int().min(1).max(7)).min(1).max(7).transform((d) => unique(d).sort((a, b) => a - b)), opensAt: clock, closesAt: clock, active: z.boolean().default(true) }).refine((p) => p.opensAt < p.closesAt, { path: ['closesAt'], message: 'Closing comes after opening.' });
export type PlaceInput = z.infer<typeof placeSchema>;
export const MAX_EXPERIENCES = 10;
export const MAX_CERTIFICATES = 10;
export const MAX_TALENTS = 10;
const line = (max: number, min = 0) => z.string().max(max * 2).transform((v) => v.replace(/\s+/g, ' ').trim()).pipe(z.string().min(min).max(max));
const paragraph = (max: number, min = 0) => z.string().max(max * 2).transform((v) => v.replace(/\r\n?/g, '\n').trim()).pipe(z.string().min(min).max(max));
export const aboutSchema = z.object({ about: paragraph(600), talents: z.array(line(40, 2)).max(MAX_TALENTS).transform(unique) });
const month = z.string().regex(/^(19[5-9]\d|20\d\d)-(0[1-9]|1[0-2])$/).refine((m) => m <= new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 7), 'Choose a month that has started.');
/** An empty employer means self-employed. No end means it goes on. */
export const experienceSchema = z.object({ title: line(80, 2), employer: line(80), from: month, to: month.nullable(), description: paragraph(400) }).refine((e) => !e.to || e.from <= e.to, { path: ['to'], message: 'The end comes after the start.' });
export type ExperienceInput = z.infer<typeof experienceSchema>;
export const certificateSchema = z.object({ name: line(100, 2), school: line(100, 2), year: z.number().int().min(1950).refine((y) => y <= new Date().getUTCFullYear(), 'Choose a year that has started.') });
export type CertificateInput = z.infer<typeof certificateSchema>;
export const ENDORSE_RELATIONS = ['boss', 'client'] as const;
export type EndorseRelation = (typeof ENDORSE_RELATIONS)[number];
export const endorseSchema = z.object({ relation: z.enum(ENDORSE_RELATIONS), skills: z.array(z.string().max(40)).min(1).max(5).transform(unique), note: paragraph(400, 10) });
export type EndorseInput = z.infer<typeof endorseSchema>;
export const publicSchema = z.object({ on: z.boolean() });
export const reportTextSchema = z.object({ details: paragraph(500, 5) });
export const createJobSchema = z.object({
  category: z.enum(CATEGORY_IDS),
  title: z.string().trim().min(5).max(80),
  description: z.string().trim().max(1000).default(''),
  suggestedPrice: z.number().int().min(1000).max(2_000_000),
  urgency: z.enum(['now', 'today', 'flexible']).default('today'),
  area: z.string().trim().min(2).max(80),
  ...point,
  /** Made by the client. Sending the same form twice returns the first job instead of making a second. */
  requestKey: z.uuid().optional(),
  /** When the worker should come. The job then waits for offers until that moment. */
  startsAt: z.iso.datetime({ offset: true }).optional(),
  /** A saved or past worker to ask first. */
  askedWorkerId: z.uuid().optional(),
}).superRefine((j, ctx) => {
  if (!j.startsAt) return;
  const hours = (Date.parse(j.startsAt) - Date.now()) / 3_600_000;
  if (j.urgency !== 'flexible' || hours < 1 || hours > MAX_DAYS_AHEAD * 24) ctx.addIssue({ code: 'custom', path: ['startsAt'], message: `Choose a time from one hour to ${MAX_DAYS_AHEAD} days from now.` });
});
export const nearbySchema = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180), radiusKm: z.coerce.number().min(1).max(20).default(5), category: z.enum(CATEGORY_IDS).optional(), /** Jobs only. "today" holds what is needed right now too. */ when: z.enum(['now', 'today', 'flexible']).optional() });
export const searchSchema = z.object({ q: z.string().trim().min(2).max(60), lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) });
export const EARNING_PERIODS = ['week', 'month', 'all'] as const;
export type EarningPeriod = (typeof EARNING_PERIODS)[number];
export const earningsSchema = z.object({ period: z.enum(EARNING_PERIODS).default('week') });
export const createOfferSchema = z.object({
  /** The whole price, materials included. */
  price: z.number().int().min(1000).max(2_000_000),
  materials: z.number().int().min(0).default(0),
  etaMinutes: z.number().int().min(5).max(10080),
  message: z.string().trim().max(300).default(''),
}).refine((o) => o.materials < o.price, { path: ['materials'], message: 'Materials must cost less than the whole price.' });
export const messageSchema = z.object({ body: z.string().trim().min(1).max(1000) });
export const reviewSchema = z.object({ stars: z.number().int().min(1).max(5), comment: z.string().trim().max(500).default('') });
export const REPORT_REASONS = ['safety', 'identity', 'no_show', 'price', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const reportSchema = z.object({ jobId: z.uuid(), reason: z.enum(REPORT_REASONS), details: z.string().trim().max(1000).default('') });
/** The amount the person saw. The server refuses when it is not today's price. */
export const goldCheckoutSchema = z.object({ amount: z.number().int().positive() });
export const goldRulesSchema = z.object({ on: z.boolean(), price: z.number().int().min(1000).max(200_000), reason: plainText(500, 5) });
export type GoldRulesInput = z.infer<typeof goldRulesSchema>;
export const checkoutSchema = z.object({ plan: z.enum(['weekly', 'monthly']) });
/** Words, a kind of work, or both. Someone who records a voice note may only choose the kind of work. */
export const askHelpSchema = z.object({ text: z.string().trim().min(3).max(200) });
export const draftSchema = z.object({ text: z.string().trim().max(500).default(''), category: z.enum(CATEGORY_IDS).optional() }).refine((d) => d.text.length >= 5 || (d.category && !d.text), { path: ['text'], message: 'Describe the problem, or choose a kind of work.' });
export const pushTokenSchema = z.object({ token: z.string().regex(/^Expo(nent)?PushToken\[.+\]$/) });
export const resolveReportSchema = z.object({ note: z.string().trim().min(3).max(500), suspendUserId: z.uuid().optional(), outcome: z.enum(['completed', 'cancelled']).default('cancelled') });

/** Tell me when someone near this place offers this service. */
export const waitSchema = z.object({ category: z.enum(CATEGORY_IDS), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), radiusKm: z.number().int().min(1).max(20).default(5) });
export type WaitInput = z.infer<typeof waitSchema>;

export type CreateJob = z.infer<typeof createJobSchema>;
export type CreateOffer = z.infer<typeof createOfferSchema>;
export type WorkerProfileInput = z.infer<typeof workerProfileSchema>;

export const SUPPORT_TOPICS = ['signin', 'job', 'payment', 'account', 'safety', 'other'] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];
export const SUPPORT_STATUSES = ['new', 'open', 'solved'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export const supportSchema = z.object({ topic: z.enum(SUPPORT_TOPICS), message: plainText(2000, 10), email: emailSchema, locale, jobId: z.uuid().optional(), /** Made once for each form, so sending twice makes one request. */ requestKey: z.uuid() });
export type SupportInput = z.infer<typeof supportSchema>;
export const supportReplySchema = z.object({ body: plainText(2000) });
export const supportStatusSchema = z.object({ status: z.enum(SUPPORT_STATUSES), reason: plainText(500, 5) });
export const supportAssignSchema = z.object({ to: z.uuid().nullable(), reason: plainText(500, 5) });

/** Why staff did something. It goes in the permanent record, so it must say something. */
export const reasonSchema = z.object({ reason: plainText(500, 5) });
export const roleSchema = z.object({ role: z.enum(GIVEN_ROLES), reason: plainText(500, 5) });
export const PEOPLE_FILTERS = ['all', 'workers', 'staff', 'suspended'] as const;
/** Every staff table takes the same words, order and page. */
const table = <T extends [string, ...string[]]>(sorts: T) => ({ q: z.string().trim().max(100).default(''), sort: z.enum(sorts).default(sorts[0] as never), page: z.coerce.number().int().min(1).max(1000).default(1) });
export const STAFF_PAGE = 50;
export const findPeopleSchema = z.object({ ...table(['new', 'old', 'name']), show: z.enum(PEOPLE_FILTERS).default('all') });
export type FindPeople = z.infer<typeof findPeopleSchema>;
export const findJobsSchema = z.object({ ...table(['new', 'old', 'price']), status: z.enum(['open', 'matched', 'completed', 'cancelled', 'expired', 'disputed']).optional() });
export type FindJobs = z.infer<typeof findJobsSchema>;
export const findPaymentsSchema = z.object({ ...table(['new', 'old', 'amount']), status: z.enum(['pending', 'paid', 'failed']).optional() });
export type FindPayments = z.infer<typeof findPaymentsSchema>;
export const findGoldSchema = z.object({ ...table(['new', 'old', 'ends']), state: z.enum(['now', 'pending', 'paid', 'failed']).optional() });
export type FindGold = z.infer<typeof findGoldSchema>;
export const findInvitesSchema = z.object({ ...table(['new', 'old']), state: z.enum(['joined', 'checking', 'done', 'over', 'refused']).optional() });
export type FindInvites = z.infer<typeof findInvitesSchema>;
export const findTicketsSchema = z.object({ ...table(['new']), status: z.enum([...SUPPORT_STATUSES, 'cancelled']).default('new') });
export type FindTickets = z.infer<typeof findTicketsSchema>;
export const findAuditSchema = z.object({ ...table(['new', 'old']), /** Used by the page of the release before. */ before: z.iso.datetime().optional() });
export type FindAudit = z.infer<typeof findAuditSchema>;
export const EXPORTS = ['people', 'jobs', 'payments', 'audit'] as const;
export type ExportName = (typeof EXPORTS)[number];

export const inviteCodeSchema = z.object({ code: z.string().max(40).transform(cleanCode).refine(isInviteCode) });
const inviteStep = z.object({ invites: z.number().int().min(1).max(10_000), percent: z.number().int().min(1).max(GOLD_MAX_DISCOUNT) });
/** Each step asks for more invites and gives more. */
const rising = (steps: Array<z.infer<typeof inviteStep>>) => steps.every((s, i) => !i || (s.invites > steps[i - 1]!.invites && s.percent > steps[i - 1]!.percent));
export const inviteRulesSchema = z.object({ on: z.boolean(), monthlyLimit: z.number().int().min(1).max(100), steps: z.array(inviteStep).min(1).max(8).refine(rising), reason: plainText(500, 5) });
export type InviteRulesInput = z.infer<typeof inviteRulesSchema>;
