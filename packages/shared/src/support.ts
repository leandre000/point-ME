import type { MessageKey } from './i18n.js';
import type { SupportStatus, SupportTopic } from './schemas.js';

export const TOPIC_LABEL: Record<SupportTopic, MessageKey> = { signin: 'topicSignin', job: 'topicJob', payment: 'topicPayment', account: 'topicAccount', safety: 'topicSafety', other: 'topicOther' };
export const REQUEST_LABEL: Record<SupportStatus, MessageKey> = { new: 'requestNew', open: 'requestOpen', solved: 'requestSolved' };
