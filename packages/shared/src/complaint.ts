import type { MessageKey } from './i18n.js';
import { t, type Locale } from './say.js';
import type { SupportInput, SupportTopic } from './schemas.js';

/** Answers after which Pim offers to write the problem down for our team. The first one begins at once. */
export const COMPLAINT_TOPICS = ['wrong', 'unpaid', 'refund', 'payFail', 'suspended'] as const;
export const isComplaint = (id: string | undefined): boolean => COMPLAINT_TOPICS.some((x) => x === id);
/** A wish, never a promise: nothing here says money comes back or who is right. */
export const WISHES: readonly MessageKey[] = ['cpFinish', 'cpHear', 'cpPay', 'cpKnow'];
export interface Complaint { about: string; jobId: string | null; what: string; want: MessageKey }

/** What our team receives: the questions with the person's own words, in the person's language. */
export function complaintRequest(locale: Locale, x: Complaint): Pick<SupportInput, 'topic' | 'message' | 'jobId'> {
  const kind: SupportTopic = x.about === 'payFail' ? 'payment' : x.about === 'suspended' ? 'account' : x.jobId ? 'job' : 'other';
  return { topic: kind, message: `${t(locale, 'cpWhat')}\n${x.what.trim()}\n\n${t(locale, 'cpWant')}\n${t(locale, x.want)}`, ...(x.jobId ? { jobId: x.jobId } : {}) };
}
