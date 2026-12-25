import { describe, expect, it } from 'vitest';
import { approximate, canTransition, distanceKm, draftJob, formatRwf, inServiceArea, KIGALI, needsPlan, phoneSchema, trustLevel } from './index.js';

describe('paywall rule', () => {
  const now = new Date('2027-04-01');
  it('gives two free jobs', () => { expect(needsPlan(0, null, now)).toBe(false); expect(needsPlan(1, null, now)).toBe(false); });
  it('needs a plan from the third job', () => expect(needsPlan(2, null, now)).toBe(true));
  it('respects active and expired plans', () => { expect(needsPlan(9, new Date('2027-04-02'), now)).toBe(false); expect(needsPlan(9, new Date('2027-03-31'), now)).toBe(true); });
});
describe('job lifecycle', () => {
  it('allows only defined transitions', () => { expect(canTransition('open', 'matched')).toBe(true); expect(canTransition('open', 'completed')).toBe(false); expect(canTransition('completed', 'open')).toBe(false); });
});
describe('phone numbers', () => {
  it.each(['0788123456', '250788123456', '+250 788 123 456'])('normalises %s', (p) => expect(phoneSchema.parse(p)).toBe('+250788123456'));
  it('rejects others', () => expect(phoneSchema.safeParse('+14155550100').success).toBe(false));
});
describe('drafting', () => {
  it('reads English', () => expect(draftJob('kitchen pipe is leaking today')).toMatchObject({ category: 'plumbing', urgency: 'today' }));
  it('reads Kinyarwanda', () => expect(draftJob('Itara ryo mu cyumba ntiryaka, umuriro wabuze').category).toBe('electrical'));
  it('flags danger', () => { const d = draftJob('socket has smoke and sparks'); expect(d.urgency).toBe('now'); expect(d.safetyNote).not.toBeNull(); });
  it('does not match inside words', () => expect(draftJob('I need someone to help me with plants').category).toBe('other'));
});
describe('location', () => {
  it('measures and hides', () => { expect(distanceKm(KIGALI, { lat: -1.9541, lng: 30.0619 })).toBeCloseTo(1.11, 1); const a = approximate({ lat: -1.94412, lng: 30.06193 }); expect(distanceKm(a, { lat: -1.94412, lng: 30.06193 })).toBeLessThan(0.3); });
  it('geofences Kigali', () => { expect(inServiceArea(KIGALI)).toBe(true); expect(inServiceArea({ lat: -2.6, lng: 29.74 })).toBe(false); });
});
it('levels need ID verification', () => { expect(trustLevel({ jobsCompleted: 60, ratingAvg: 5, idVerified: false })).toBe('new'); expect(trustLevel({ jobsCompleted: 60, ratingAvg: 4.8, idVerified: true })).toBe('master'); });
it('formats francs', () => expect(formatRwf(1234567)).toBe('RWF 1,234,567'));
