import { describe, expect, it } from 'vitest';
import { alertPlace, isToday } from './alerts.js';
import { MESSAGE_KEYS } from './i18n.js';

describe('where an alert leads', () => {
  it('opens the part of the job that it is about', () => {
    expect(alertPlace({ key: 'alertMessage', jobId: 'j' })).toEqual({ to: 'job', id: 'j', part: 'chat' });
    expect(alertPlace({ key: 'alertNewOffer', jobId: 'j' })).toEqual({ to: 'job', id: 'j', part: 'offers' });
    expect(alertPlace({ key: 'alertCompleted', jobId: 'j' })).toEqual({ to: 'job', id: 'j', part: 'review' });
    expect(alertPlace({ key: 'alertCancelled', jobId: 'j' })).toEqual({ to: 'job', id: 'j' });
  });
  it('opens a new service, also from an older alert that only has its name', () => {
    expect(alertPlace({ key: 'alertSupport', values: { n: 'PM-0042' } })).toEqual({ to: 'request', number: 42 }); expect(alertPlace({ key: 'alertSupport' })).toEqual({ to: 'requests' });
    expect(alertPlace({ key: 'alertServiceHere', values: { service: 'x', kind: 'plumbing' } })).toEqual({ to: 'service', kind: 'plumbing' });
    expect(alertPlace({ key: 'alertServiceHere', values: { service: 'Plumbing' } })).toEqual({ to: 'service', kind: 'plumbing' });
    expect(alertPlace({ key: 'alertServiceHere', values: { service: 'Gone', kind: 'nothing' } })).toEqual({ to: 'alerts' });
  });
  it('gives every alert without a job a page of its own', () => {
    const WITH_JOB = ['alertNewJob', 'alertAsked', 'alertNewOffer', 'alertAccepted', 'alertMessage', 'alertConfirmed', 'alertCompleted', 'alertCancelled', 'alertExpired', 'alertDisputed', 'alertResolved', 'alertReminder'];
    const lost = MESSAGE_KEYS.filter((k) => /^alert[A-Z]/.test(k) && !WITH_JOB.includes(k) && alertPlace({ key: k, values: { kind: 'plumbing' } }).to === 'alerts');
    expect(lost).toEqual([]);
  });
  it('knows today by the clock of Kigali', () => {
    const now = new Date('2026-12-27T22:30:00Z'); // 00:30 on the 28th in Kigali.
    expect(isToday('2026-12-27T22:05:00Z', now)).toBe(true); expect(isToday('2026-12-27T21:55:00Z', now)).toBe(false);
  });
});
