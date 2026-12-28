import { CATEGORIES, FREE_WORKER_JOBS, getCategory, type CategoryId } from './catalog.js';
import { t } from './say.js';

export const JOB_STATUSES = ['open', 'matched', 'completed', 'cancelled', 'expired', 'disputed'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

const TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  open: ['matched', 'cancelled', 'expired'],
  matched: ['completed', 'cancelled', 'disputed'],
  disputed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  expired: [],
};

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** How far a job is, for the progress line: sent, choosing, in progress, done. Null when it ended another way. */
export function jobStep(job: { status: JobStatus; offerCount: number }): 0 | 1 | 2 | 3 | null {
  if (job.status === 'open') return job.offerCount ? 1 : 0;
  return job.status === 'matched' ? 2 : job.status === 'completed' ? 3 : null;
}

/** The single paywall rule. It gates new offers only and never blocks a job already in progress. */
export function needsPlan(jobsCompletedAsWorker: number, planEndsAt: Date | null, now = new Date()): boolean {
  if (jobsCompletedAsWorker < FREE_WORKER_JOBS) return false;
  return !planEndsAt || planEndsAt <= now;
}

/** What still has to be checked before this worker can send an offer for a service, or null. A job already matched is never affected. */
export function checkNeeded(id: CategoryId, w: { idVerified: boolean; licences: readonly CategoryId[] }): 'id' | 'licence' | null {
  const { needs } = getCategory(id);
  if (needs !== 'open' && !w.idVerified) return 'id';
  return needs === 'licence' && !w.licences.includes(id) ? 'licence' : null;
}
export const mayOffer = (id: CategoryId, w: { idVerified: boolean; licences: readonly CategoryId[] }): boolean => checkNeeded(id, w) === null;
/** The services someone lists that still wait for a check. */
export const toCheck = (w: { skills: readonly CategoryId[]; idVerified: boolean; licences: readonly CategoryId[] }): CategoryId[] => w.skills.filter((s) => !mayOffer(s, w));

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Snap to a grid of roughly 330 m so strangers never see a household's exact position. */
export function approximate(p: { lat: number; lng: number }): { lat: number; lng: number } {
  const snap = (n: number) => Math.round(n / 0.003) * 0.003;
  return { lat: Number(snap(p.lat).toFixed(4)), lng: Number(snap(p.lng).toFixed(4)) };
}

export const KIGALI = { lat: -1.9441, lng: 30.0619 };
/** Pilot geofence: bounding box around the City of Kigali. */
export const SERVICE_AREA = { minLat: -2.08, maxLat: -1.78, minLng: 29.97, maxLng: 30.28 };
export function inServiceArea(p: { lat: number; lng: number }): boolean {
  return p.lat >= SERVICE_AREA.minLat && p.lat <= SERVICE_AREA.maxLat && p.lng >= SERVICE_AREA.minLng && p.lng <= SERVICE_AREA.maxLng;
}

export type TrustLevel = 'new' | 'trusted' | 'pro' | 'master';
/** Earned progression. It rewards finished work and good reviews, never daily app opens. */
export function trustLevel(p: { jobsCompleted: number; ratingAvg: number; idVerified: boolean }): TrustLevel {
  if (p.idVerified && p.jobsCompleted >= 50 && p.ratingAvg >= 4.7) return 'master';
  if (p.idVerified && p.jobsCompleted >= 15 && p.ratingAvg >= 4.5) return 'pro';
  if (p.idVerified && p.jobsCompleted >= 3 && p.ratingAvg >= 4) return 'trusted';
  return 'new';
}

/** What a worker has to reach next. Null once they are at the top. */
export const LEVELS = [
  { level: 'trusted', jobs: 3, rating: 4 },
  { level: 'pro', jobs: 15, rating: 4.5 },
  { level: 'master', jobs: 50, rating: 4.7 },
] as const;
export function nextLevel(current: TrustLevel): (typeof LEVELS)[number] | null {
  return LEVELS[LEVELS.findIndex((l) => l.level === current) + 1] ?? null;
}

export interface Progress { jobsCompleted: number; ratingAvg: number; idVerified: boolean; trustLevel: TrustLevel }
export type LevelStep = { kind: 'jobs' | 'rating'; done: boolean; have: number; goal: number } | { kind: 'id'; done: boolean };
/** What the next level asks for, and what is already there. Empty at the top. */
export function levelSteps(w: Progress): LevelStep[] {
  const next = nextLevel(w.trustLevel);
  if (!next) return [];
  return [
    { kind: 'jobs', done: w.jobsCompleted >= next.jobs, have: Math.min(w.jobsCompleted, next.jobs), goal: next.jobs },
    { kind: 'id', done: w.idVerified },
    { kind: 'rating', done: w.ratingAvg >= next.rating, have: w.ratingAvg, goal: next.rating },
  ];
}
export type FirstStep = 'available' | 'photo' | 'id' | 'jobs';
/** The one thing that helps most before the first finished job. */
export const firstStep = (w: { isAvailable: boolean; photo: string | null; idVerified: boolean }): FirstStep => !w.isAvailable ? 'available' : !w.photo ? 'photo' : !w.idVerified ? 'id' : 'jobs';

export const JOB_LIFETIME_HOURS = { now: 2, today: 12, flexible: 72 } as const;
/** How far ahead a client can choose a day. */
export const MAX_DAYS_AHEAD = 7;
/** Finished jobs in one trade before we show what people paid. Fewer would say too much about one household. */
export const MIN_PRICES = 10;
export const MAX_OPEN_JOBS = 5;
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 600_000;
/** How long exact places and messages are kept (SRS section 6). */
export const KEEP_PLACE_DAYS = 90;
export const KEEP_MESSAGE_DAYS = 365;
/** After a help request is solved. */
export const KEEP_TICKET_DAYS = 180;

/** `restricted` is work PointMe does not offer yet. `priceMin` and `priceMax` are 0 until enough jobs are finished: we never make up a price. */
export interface JobDraft { category: CategoryId; restricted: boolean; title: string; urgency: 'now' | 'today' | 'flexible'; priceMin: number; priceMax: number; safetyNote: string | null; source: 'rules' | 'ai'; priceSource: 'none' | 'finished_jobs' }

const DANGER = ['spark', 'shock', 'smoke', 'smoking', 'burning', 'fire', 'gas', 'flood', 'fumée', 'feu', 'gaz', 'étincelle', 'inondation', 'umwotsi', 'inkongi', 'gaze', 'ibishashi', 'umwuzure'];
/** Words that are hard to mistake for something else. A note is shown, and nothing is refused, because a word is not proof. */
const RESTRICTED = ['babysit', 'childcare', 'nanny', 'nounou', 'garde d’enfant', "garde d'enfant", 'kurera umwana', 'kurera abana', 'injection', 'medical care', 'infirmi', 'umuforomo', 'gutera urushinge', 'taxi', 'drive me', 'taximan', 'moto ride', 'security guard', 'bodyguard', 'night guard', 'agent de sécurité', 'umuzamu'];
const NOW = ['now', 'urgent', 'emergency', 'immediately', 'ubu', 'vuba', 'maintenant'];
const TODAY = ['today', 'tonight', 'uyu munsi', 'aujourd'];

/** Longer words also match their endings (leak, leaking). Words of three letters or fewer must stand alone, so "ubu" is not found in "ubusitani". */
const hasWord = (text: string, word: string) => new RegExp(`(^|[^\\p{L}])${word}${word.length <= 3 ? 's?(?![\\p{L}])' : ''}`, 'iu').test(text);

/** Deterministic drafter: free, instant and offline. The AI provider refines this when configured. */
export function draftJob(text: string, chosen?: CategoryId): JobDraft {
  const clean = text.trim().replace(/\s+/g, ' ');
  let best = CATEGORIES[CATEGORIES.length - 1]!;
  let bestScore = 0;
  for (const c of CATEGORIES) {
    const score = c.keywords.filter((k) => hasWord(clean, k)).length;
    if (score > bestScore) { best = c; bestScore = score; }
  }
  if (chosen) best = CATEGORIES.find((c) => c.id === chosen)!; // The person's own choice wins over what the words suggest.
  const danger = DANGER.some((w) => hasWord(clean, w));
  const urgency = danger || NOW.some((w) => hasWord(clean, w)) ? 'now' : TODAY.some((w) => hasWord(clean, w)) ? 'today' : 'flexible';
  const title = !clean ? best.label.en : clean.length <= 60 ? clean : `${clean.slice(0, 57).replace(/\s\S*$/, '')}...`;
  return {
    category: best.id,
    restricted: RESTRICTED.some((w) => hasWord(clean, w)),
    title: title.charAt(0).toUpperCase() + title.slice(1),
    urgency,
    priceMin: 0,
    priceMax: 0,
    safetyNote: danger ? t('en', 'safetyWarning') : null,
    source: 'rules',
    priceSource: 'none',
  };
}

/** Someone hurt, threatened or afraid. The other words are about fire, gas, water and electricity. */
const HARM = ['danger', 'attack', 'threat', 'bleeding', 'unsafe', 'violen', 'raped', 'beating me', 'beat me', 'hitting me', 'hit me', 'hurt me', 'knife', 'agress', 'menac', 'saigne', 'blesse', 'blessé', 'couteau', 'mu kaga', 'akaga', 'me frappe', 'm’a frappé', 'm\'a frappe', 'arankubita', 'yankubise', 'hari umuriro', 'harimo umuriro', 'ihohoter', 'amaraso', 'icyuma cyo kwica', 'yankangishije', 'arankangisha', 'aranshyiraho iterabwoba', 'yankomerekeje', 'aranteye ubwoba'];
export const hasDanger = (text: string): boolean => [...DANGER, ...HARM].some((w) => hasWord(text, w));

/** The two parts of a price, or null when the worker did not split it. */
export const priceParts = (o?: { price: number; materials: number }): { labour: string; materials: string } | null => (o?.materials ? { labour: formatRwf(o.price - o.materials), materials: formatRwf(o.materials) } : null);
export const formatRwf = (n: number) => `RWF ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

/** The Android test build. Replace with the Play Store address after launch. */
/** The version of the mobile app in this release. A test keeps it the same as in app.json. */
export const APP_VERSION = '1.19.0';
export const APP_DOWNLOAD_URL = 'https://github.com/leandre000/point-ME/releases/download/android-test/pointme-test.apk';
export const SUPPORT_EMAIL = 'iamshemaleandre@gmail.com';

/** Rwanda keeps UTC+2 all year, so a day and time typed by a client always means Kigali time, whatever the device says. */
export const fromKigali = (local: string): string => new Date(`${local}:00+02:00`).toISOString();
export const toKigali = (d: Date): string => new Date(d.getTime() + 2 * 3_600_000).toISOString().slice(0, 16);
/** Minutes until a chosen start, inside the limits an offer accepts. */
export const minutesUntil = (iso: string, now = Date.now()): number => Math.min(10_080, Math.max(5, Math.round((Date.parse(iso) - now) / 60_000)));
export const WEB_URL = 'https://pointme-web-pi.vercel.app';

/** The number people see and say on the phone: PM-0042. */
export const ticketName = (n: number): string => `PM-${String(n).padStart(4, '0')}`;
