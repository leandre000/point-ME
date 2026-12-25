import type { CategoryId, PlanId } from './catalog.js';
import type { JobStatus, TrustLevel } from './domain.js';

/** Response shapes shared by the API, web and mobile clients. */
export interface PersonView { id: string; name: string; ratingAvg: number; ratingCount: number; jobsCompleted: number; idVerified: boolean; trustLevel: TrustLevel; headline: string | null }
export interface OfferView { id: string; price: number; etaMinutes: number; message: string; status: 'pending' | 'accepted' | 'declined' | 'withdrawn'; createdAt: string; worker: PersonView }
export interface JobView {
  id: string; category: CategoryId; title: string; description: string; suggestedPrice: number; agreedPrice: number | null;
  urgency: 'now' | 'today' | 'flexible'; status: JobStatus; area: string; lat: number; lng: number; exactLocation: boolean;
  distanceKm: number | null; createdAt: string; expiresAt: string; role: 'client' | 'worker' | 'viewer';
  clientDone: boolean; workerDone: boolean; client: PersonView; worker: PersonView | null; offers: OfferView[]; offerCount: number; reviewedByMe: boolean;
  /** Only present for the two matched parties. */
  contactPhone: string | null;
}
export interface MessageView { id: string; jobId: string; senderId: string; body: string; createdAt: string }
export interface MeView { id: string; phone: string; name: string; email: string | null; locale: 'rw' | 'en' | 'fr'; isAdmin: boolean; worker: (PersonView & { skills: CategoryId[]; lat: number; lng: number; radiusKm: number; isAvailable: boolean }) | null; plan: { id: PlanId; endsAt: string } | null; freeJobsLeft: number; needsPlan: boolean }
export interface Tokens { accessToken: string; refreshToken: string }
export interface ApiError { code: string; message: string; requestId?: string; details?: unknown }
