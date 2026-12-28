import { nearestArea } from './areas.js';
import { CATEGORIES, getCategory, isCategory, type CategoryId } from './catalog.js';
import type { MessageKey } from './i18n.js';
import { t, type Locale } from './say.js';
import { withoutContact } from './profile.js';

/**
 * Where an alert leads. One answer for the website, the app and a tap on a locked phone.
 * `part` is the place on the job page that the alert is about.
 */
export type AlertPlace =
  | { to: 'job'; id: string; part?: 'offers' | 'chat' | 'done' | 'review' }
  | { to: 'service'; kind: CategoryId }
  | { to: 'request'; number: number }
  | { to: 'verify' | 'requests' | 'myProfile' | 'invites' | 'gold' | 'staffPeople' | 'staffEndorsements' | 'staffSystem' | 'alerts' };

const PART: Partial<Record<MessageKey, 'offers' | 'chat' | 'done' | 'review'>> = { alertNewOffer: 'offers', alertMessage: 'chat', alertConfirmed: 'done', alertCompleted: 'review' };
const PLAIN: Partial<Record<MessageKey, 'verify' | 'requests' | 'myProfile' | 'invites' | 'gold' | 'staffPeople' | 'staffEndorsements' | 'staffSystem'>> = { alertGoldEnds: 'gold', alertInviteDone: 'invites', alertInviteCounted: 'invites', alertInviteOver: 'invites', alertInviteRefused: 'invites', alertDaysGift: 'invites', alertEndorsed: 'myProfile', alertEndorseReport: 'staffEndorsements', alertVerified: 'verify', alertLicence: 'verify', alertCheckBooked: 'verify', alertCheckCancelled: 'verify', alertCheckSoon: 'verify', alertCheckAsked: 'staffPeople', alertCheckDropped: 'staffPeople', alertCheckSoonStaff: 'staffPeople', alertSupport: 'requests', alertSameNumber: 'staffPeople', alertEmailLow: 'staffSystem' };

/** Alerts from before the service was kept beside its name have only the name, in the reader's language. */
const serviceOf = (values: Record<string, string>): CategoryId | null => {
  if (values['kind'] && isCategory(values['kind'])) return values['kind'];
  return CATEGORIES.find((c) => Object.values(c.label).includes(values['service'] ?? ''))?.id ?? null;
};

export function alertPlace(a: { key: string; jobId?: string | null; values?: Record<string, string> }): AlertPlace {
  const key = a.key as MessageKey;
  if (a.jobId) { const part = PART[key]; return { to: 'job', id: a.jobId, ...(part ? { part } : {}) }; }
  if (key === 'alertServiceHere') { const kind = serviceOf(a.values ?? {}); return kind ? { to: 'service', kind } : { to: 'alerts' }; }
  // An alert without a number, for example from an older push, opens the list.
  if (key === 'alertSupport') { const n = Number(/\d+/.exec(a.values?.['n'] ?? '')?.[0] ?? 0); if (n) return { to: 'request', number: n }; }
  return { to: PLAIN[key] ?? 'alerts' };
}

const day = (at: Date) => new Date(at.getTime() + 2 * 3_600_000).toISOString().slice(0, 10); // Kigali is UTC+2 all year.
/** Today in Kigali, whatever the clock of the device is set to. */
export const isToday = (iso: string, now = new Date()): boolean => day(new Date(iso)) === day(now);

/**
 * What a locked phone may show. Anyone holding the phone can read it, and people type addresses and numbers into titles and names.
 * So the service stands in for the title, and a known neighbourhood for the area that was typed.
 */
export function lockText(locale: Locale, key: MessageKey, values: Record<string, string>, job: { category: string; lat: number; lng: number } | null): string {
  const safe = { ...values };
  if ('title' in safe) safe['title'] = job ? getCategory(job.category).label[locale] : 'PointMe';
  if ('area' in safe) safe['area'] = (job && nearestArea(job)) ?? 'Kigali';
  if (safe['name']) safe['name'] = withoutContact(safe['name']);
  return t(locale, key, safe);
}
