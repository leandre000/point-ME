import type { CategoryId, PlanId } from './catalog.js';
import type { JobStatus, TrustLevel } from './domain.js';
import type { MessageKey } from './i18n.js';
import type { Locale } from './say.js';
import type { AlertType, EarningPeriod, EndorseRelation, SpokenLanguage, SupportStatus, SupportTopic } from './schemas.js';
import type { StrengthStep } from './profile.js';
import type { Role } from './roles.js';
import type { VoiceType } from './voice.js';

/** Response shapes shared by the API, web and mobile clients. */
export interface PersonView { id: string; name: string; ratingAvg: number; ratingCount: number; jobsCompleted: number; idVerified: boolean; trustLevel: TrustLevel; headline: string | null; /** Pays for PointMe Gold. It says nothing about the ID check or the level. Missing on older servers. */ gold?: boolean; /** The photo is at /people/:id/photo/:photo. */ photo: string | null }
export interface OfferView { id: string; price: number; /** The part of the price that is for materials. 0 when the worker did not say. */ materials: number; etaMinutes: number; message: string; status: 'pending' | 'accepted' | 'declined' | 'withdrawn'; createdAt: string; worker: PersonView }
export interface JobView {
  id: string; category: CategoryId; title: string; description: string; suggestedPrice: number; agreedPrice: number | null;
  urgency: 'now' | 'today' | 'flexible'; status: JobStatus; area: string; lat: number; lng: number; exactLocation: boolean;
  distanceKm: number | null; createdAt: string; expiresAt: string; role: 'client' | 'worker' | 'viewer';
  clientDone: boolean; workerDone: boolean; client: PersonView; worker: PersonView | null; offers: OfferView[]; offerCount: number; reviewedByMe: boolean;
  startsAt: string | null;
  /** The client asked for the person looking at this job by name. */
  askedForMe: boolean;
  /** The person looking kept it for later. Missing for the client. */
  saved?: boolean;
  /** Photo IDs. Load each from /jobs/:id/photos/:photoId. */
  photos: string[];
  /** What the client recorded, for people who may hear it now. The sound is at /jobs/:id/voice. */
  voice: { id: string; seconds: number; type: VoiceType } | null;
  /** Only present for the two matched people, while the job is active. */
  contactPhone: string | null;
  /** False when the person only typed the number. The apps then say "not confirmed". */
  contactConfirmed: boolean;
}
export interface MessageView { id: string; jobId: string; senderId: string; body: string; createdAt: string }
/** `phone` was proven by SMS in an earlier version. `contactPhone` is what the person typed for others to call. */
/** What the staff pages of a super admin ask for. `hasPassword`: one long enough. */
export interface StaffDoorView { open: boolean; hasPassword: boolean; email: string }
/** `device` comes once, for a phone or browser that was new. */
export interface StaffDoorResult { needsCode: boolean; device?: string }
export interface MeView { /** Null: not a Gold member now. Missing on older servers. */ gold?: { endsAt: string } | null; /** New months of Gold can be bought. */ goldOpen?: boolean; /** Missing: the server is from before passwords. */ hasPassword?: boolean; /** Missing or false: the invite page is not open for this person. */ invites?: boolean; photo: string | null; area: string | null; languages: SpokenLanguage[]; mutedAlerts: AlertType[]; id: string; phone: string | null; contactPhone: string | null; loginEmail: string | null; google: boolean; name: string; email: string | null; locale: 'rw' | 'en' | 'fr'; isAdmin: boolean; role?: Role; worker: (PersonView & { skills: CategoryId[]; licences: CategoryId[]; hours: HoursView | null; lat: number; lng: number; radiusKm: number; isAvailable: boolean }) | null; plan: { id: PlanId; endsAt: string } | null; freeJobsLeft: number; needsPlan: boolean; /** Nobody pays for now. Older servers do not send it. */ plansFree?: boolean; week: { jobs: number; earned: number }; unreadAlerts: number }
/** Money clients paid the worker directly. `bars` are days, or months for "all"; `from` is the first day of each, in Kigali. */
export interface EarningsView { period: EarningPeriod; earned: number; jobs: number; bars: Array<{ from: string; earned: number }>; list: Array<{ id: string; title: string; category: CategoryId; price: number; finishedAt: string }> }
/** Months are "2024-03". An empty employer means self-employed, and no end means it goes on. */
export interface ExperienceView { id: string; title: string; employer: string; from: string; to: string | null; description: string }
export interface CertificateView { id: string; name: string; school: string; year: number; checked: boolean }
/** `hired` is true only when a finished job proves it. `skills` holds service ids and the worker's own words. */
export interface EndorsementView { id: string; name: string; relation: EndorseRelation; skills: string[]; note: string; hired: boolean; createdAt: string; status: 'waiting' | 'shown' | 'hidden' | 'removed' }
export interface MyProfileView { about: string; talents: string[]; experience: ExperienceView[]; certificates: CertificateView[]; endorsements: EndorsementView[]; strength: { percent: number; next: StrengthStep | null }; endorseToken: string | null; /** Null while the public page is off. */ publicSlug: string | null }
export interface EndorseInviteView { name: string; headline: string; skills: CategoryId[]; talents: string[]; own: boolean; already: boolean }
export interface PublicProfileView { name: string; hasPhoto: boolean; headline: string; area: string; trustLevel: PersonView['trustLevel']; idVerified: boolean; ratingAvg: number; ratingCount: number; jobsCompleted: number; memberSince: string; about: string; skills: CategoryId[]; licences: CategoryId[]; talents: string[]; done: ProfileView['done']; languages: SpokenLanguage[]; experience: ExperienceView[]; certificates: CertificateView[]; endorsements: EndorsementView[]; reviews: ReviewView[] }
export interface StaffEndorsementView { id: string; author: { id: string; name: string }; worker: { id: string; name: string }; relation: EndorseRelation; skills: string[]; note: string; status: EndorsementView['status']; reports: Array<{ name: string; details: string; createdAt: string }> }
export interface StaffCertificateView extends CertificateView { person: { id: string; name: string } }
export interface PlaceView extends HoursView { id: string; name: string; area: string; directions: string; active: boolean }
/** `place` is the agreed place in words. It is empty until staff confirm. */
export interface VerificationView { status: 'none' | 'requested' | 'booked' | 'checked'; idChecked: boolean; places: PlaceView[]; request: { id: string; wantedAt: string; wish: string; placeId: string | null; meetAt: string | null; place: string } | null }
export interface StaffCheckView { id: string; status: 'requested' | 'booked'; person: { id: string; name: string; phone: string | null }; skills: CategoryId[]; wantedAt: string; wish: string; wantedPlace: PlaceView | null; meetAt: string | null; place: string; staff: string | null; createdAt: string }
export interface AlertView { id: string; key: MessageKey; values: Record<string, string>; jobId: string | null; createdAt: string; read: boolean }
/** `services` are ids, the best match first. `workers` are near and take jobs now, the nearest first. */
export interface SearchView { services: CategoryId[]; workers: WorkerNearView[] }
export interface WorkerNearView extends PersonView { skills: CategoryId[]; lat: number; lng: number }
export interface ReviewView { id: string; stars: number; comment: string; createdAt: string }
/** `saved` is about the person looking, not the profile. `memberSince` is a month, such as 2026-12. */
export interface ProfileView extends PersonView { skills: CategoryId[]; reviews: ReviewView[]; saved: boolean; isWorker: boolean; memberSince: string; licences: CategoryId[]; area: string | null; languages: SpokenLanguage[]; hours: HoursView | null; /** Finished jobs by kind of work. Numbers only, never whose. */ done: Array<{ category: CategoryId; jobs: number }>; /** The person looking blocked this one. */ blocked: boolean; /** Left out by older servers. */ about?: string; talents?: string[]; experience?: ExperienceView[]; certificates?: CertificateView[]; endorsements?: EndorsementView[] }
/** Usual working hours. Days are 1 for Monday to 7 for Sunday. */
export interface HoursView { days: number[]; opensAt: string; closesAt: string }
export interface BlockedView { id: string; name: string }
export interface SessionView { id: string; device: string; lastUsed: string; current: boolean }
/** Which ways to sign in are switched on, so the apps never show a button that cannot work. */
export interface SiteView { sandbox: boolean; email?: boolean; google?: boolean; /** An outside AI may pick a help answer. Off unless staff switch it on. */ helpAi?: boolean; /** The newest mobile app that can be downloaded. */ appVersion?: string }
export interface AdminReportView { id: string; reason: string; details: string; createdAt: string; jobId: string; jobTitle: string; jobStatus: JobStatus; reporter: { id: string; name: string; phone: string | null }; subject: { id: string; name: string; phone: string | null } }
export interface AdminWorkerView { id: string; name: string; phone: string | null; headline: string; skills: CategoryId[]; idVerified: boolean; /** Services on the profile whose licence staff have not seen. */ licencesToCheck: CategoryId[] }
/** Someone whose contact number also belongs to a suspended account. */
export interface AdminMatchView { id: string; name: string; phone: string; suspended: string }
export interface AuditView { id: string; action: string; actorName: string; targetId: string; note: string; createdAt: string }
export interface Tokens { accessToken: string; refreshToken: string }
export interface ApiError { code: string; message: string; requestId?: string; details?: unknown }

export interface SupportMessageView { id: string; from: 'person' | 'staff'; body: string; createdAt: string }
/** One line in My requests. The messages stay on the page of the request. */
export interface RequestRow { id: string; number: number; topic: SupportTopic; status: SupportStatus; cancelled: boolean; /** Our team wrote since the person last opened it. */ newAnswer: boolean; createdAt: string }
export interface SupportView extends RequestRow { messages: SupportMessageView[] }
export interface AdminTicketRow { id: string; number: number; topic: SupportTopic; status: SupportStatus; cancelled: boolean; name: string; email: string; createdAt: string; /** From a Gold member. */ gold?: boolean; assignee: { id: string; name: string } | null; preview: string }
export interface AdminTicketView extends AdminTicketRow { locale: Locale; job: { id: string; title: string; status: JobStatus } | null; messages: Array<SupportMessageView & { name: string; private: boolean; emailed: boolean }> }

export interface StaffPersonRow { id: string; name: string; email: string; role: Role; worker: boolean; suspended: boolean; deleted: boolean; joined: string }
/** The phone number is there for admins only. No address, no messages. */
export interface StaffPersonView extends StaffPersonRow { phone: string | null; area: string | null; idVerified: boolean; skills: CategoryId[]; jobsPosted: number; jobsDone: number; reports: number; plan: string | null; history: AuditView[] }
export interface StaffJobRow { id: string; title: string; category: CategoryId; status: JobStatus; area: string; client: string; worker: string | null; price: number; createdAt: string }
export interface StaffPaymentRow { id: string; name: string; plan: PlanId; amount: number; provider: string; status: 'pending' | 'paid' | 'failed'; createdAt: string }
/** What waits for staff. `since` is how long the oldest has waited. */
export const TODAY_KEYS = ['reports', 'support', 'checks', 'late', 'endorsements', 'invites', 'payments', 'errors'] as const;
export type TodayKey = (typeof TODAY_KEYS)[number];
export interface TodayView { waiting: Array<{ key: TodayKey; count: number; since: string | null }>; /** The last 14 days in Kigali, the oldest first. */ days: Array<{ day: string; people: number; posted: number; answered: number; finished: number }>; /** Jobs and waits with no worker near who may do them. */ quiet: Array<{ id: CategoryId; jobs: number; waiting: number }> }
export interface ExportView { name: string; csv: string; rows: number }
export interface StaffServiceRow { id: CategoryId; workers: number; open: number; waiting: number }
export interface ProblemView { id: string; source: 'server' | 'web' | 'app'; what: string; place: string; requestId: string | null; version: string; createdAt: string }
export interface StaffHealthView {
  version: string; startedAt: string;
  /** When this release first started. */
  releasedAt: string | null; backupAt: string | null; warnedAt: string | null;
  emails: { sent: number; limit: number }; mailWaiting: number; filesToRemove: number; files: number; databaseMb: number;
  problemsToday: number; problems: ProblemView[];
}
