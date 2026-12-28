import type { MessageKey } from './i18n.js';
import type { SupportStatus, SupportTopic } from './schemas.js';
import type { RequestRow } from './types.js';

export const TOPIC_LABEL: Record<SupportTopic, MessageKey> = { signin: 'topicSignin', job: 'topicJob', payment: 'topicPayment', account: 'topicAccount', safety: 'topicSafety', other: 'topicOther' };
export const REQUEST_LABEL: Record<SupportStatus, MessageKey> = { new: 'requestNew', open: 'requestOpen', solved: 'requestSolved' };
/** A cancelled request is stored as solved, so apps from before still show it. */
export const requestLabel = (x: { status: SupportStatus; cancelled: boolean }): MessageKey => (x.cancelled ? 'requestCancelled' : REQUEST_LABEL[x.status]);

export const REQUEST_FILTERS = ['all', 'open', 'solved', 'cancelled'] as const;
export type RequestFilter = (typeof REQUEST_FILTERS)[number];
export const REQUEST_FILTER_LABEL: Record<RequestFilter, MessageKey> = { all: 'requestAll', open: 'requestFilterOpen', solved: 'requestSolved', cancelled: 'requestCancelled' };
/** "PM-0042", "pm 42" and "42" find the same request. A part of the number is enough. */
export function requestsShown(rows: RequestRow[], show: RequestFilter, q: string): RequestRow[] {
  const digits = q.replace(/\D/g, '').replace(/^0+/, '');
  const state = (x: RequestRow): RequestFilter => (x.cancelled ? 'cancelled' : x.status === 'solved' ? 'solved' : 'open');
  if (q.trim() && !digits) return [];
  return rows.filter((x) => (show === 'all' || state(x) === show) && String(x.number).includes(digits));
}
