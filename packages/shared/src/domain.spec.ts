import { describe, expect, it } from 'vitest';
import { approximate, canTransition, CATEGORIES, createJobSchema, createOfferSchema, distanceKm, draftJob, errorText, etaText, formatRwf, fromKigali, ICONS, inServiceArea, JOB_STATUSES, KIGALI, LOCALES, MESSAGE_KEYS, minutesUntil, momentText, needsPlan, priceParts, nextLevel, phoneSchema, t, toKigali, trustLevel } from './index.js';

describe('paywall rule', () => {
  const now = new Date('2027-04-01');
  it('gives two free jobs', () => { expect(needsPlan(0, null, now)).toBe(false); expect(needsPlan(1, null, now)).toBe(false); });
  it('needs a plan from the third job', () => expect(needsPlan(2, null, now)).toBe(true));
  it('respects active and expired plans', () => { expect(needsPlan(9, new Date('2027-04-02'), now)).toBe(false); expect(needsPlan(9, new Date('2027-03-31'), now)).toBe(true); });
});
describe('job lifecycle', () => {
  it('allows only defined transitions', () => { expect(canTransition('open', 'matched')).toBe(true); expect(canTransition('open', 'completed')).toBe(false); expect(canTransition('completed', 'open')).toBe(false); });
  it('never leaves a finished state', () => { for (const end of ['completed', 'cancelled', 'expired'] as const) for (const to of JOB_STATUSES) expect(canTransition(end, to)).toBe(false); });
});
describe('phone numbers', () => {
  it.each(['0788123456', '250788123456', '+250 788 123 456'])('normalises %s', (p) => expect(phoneSchema.parse(p)).toBe('+250788123456'));
  it('rejects others', () => expect(phoneSchema.safeParse('+14155550100').success).toBe(false));
});
describe('drafting', () => {
  it('reads English', () => expect(draftJob('kitchen pipe is leaking today')).toMatchObject({ category: 'plumbing', urgency: 'today' }));
  it('reads Kinyarwanda', () => expect(draftJob('Itara ryo mu cyumba ntiryaka, umuriro wabuze').category).toBe('electrical'));
  it('flags danger', () => { const d = draftJob('socket has smoke and sparks'); expect(d.urgency).toBe('now'); expect(d.safetyNote).not.toBeNull(); });
  it.each(['the gas is leaking', 'Il y a de la fumée', 'Hari umwotsi mu gikoni', 'Il y a le feu'])('flags danger in "%s"', (s) => expect(draftJob(s).safetyNote).not.toBeNull());
  it.each(['replace the gasket on my tap', 'ramasser les feuilles du jardin'])('does not raise a false alarm for "%s"', (s) => expect(draftJob(s).safetyNote).toBeNull());
  it('does not read "garden" as "now" in Kinyarwanda', () => expect(draftJob('Gukata ibyatsi mu busitani, ubusitani bunini')).toMatchObject({ category: 'gardening', urgency: 'flexible' }));
  it('does not match inside words', () => expect(draftJob('I need someone to help me with plants').category).toBe('other'));
});
describe('location', () => {
  it('measures and hides', () => { expect(distanceKm(KIGALI, { lat: -1.9541, lng: 30.0619 })).toBeCloseTo(1.11, 1); const a = approximate({ lat: -1.94412, lng: 30.06193 }); expect(distanceKm(a, { lat: -1.94412, lng: 30.06193 })).toBeLessThan(0.3); });
  it('geofences Kigali', () => { expect(inServiceArea(KIGALI)).toBe(true); expect(inServiceArea({ lat: -2.6, lng: 29.74 })).toBe(false); });
});
it('levels need ID verification', () => { expect(trustLevel({ jobsCompleted: 60, ratingAvg: 5, idVerified: false })).toBe('new'); expect(trustLevel({ jobsCompleted: 60, ratingAvg: 4.8, idVerified: true })).toBe('master'); });
it('names the next level', () => { expect(nextLevel('new')?.level).toBe('trusted'); expect(nextLevel('pro')?.jobs).toBe(50); expect(nextLevel('master')).toBeNull(); });
describe('text', () => {
  it('has every sentence in three languages, with the same values in each', () => {
    const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).toSorted();
    for (const key of MESSAGE_KEYS) for (const l of LOCALES) { expect(t(l, key).length, `${l} ${key}`).toBeGreaterThan(0); expect(slots(t(l, key)), `${l} ${key}`).toEqual(slots(t('en', key))); }
  });
  it('fills values, translates errors and falls back', () => {
    expect(t('en', 'accept', { price: 'RWF 8,000' })).toBe('Accept RWF 8,000');
    expect(errorText('fr', 'OTP_INVALID')).toMatch(/incorrect/);
    expect(errorText('en', 'NEVER_HEARD_OF')).toBe(t('en', 'error.UNKNOWN'));
    expect(etaText('en', 45)).toBe('45 min'); expect(etaText('en', 180)).toBe('3 h');
  });
});
it('formats francs', () => expect(formatRwf(1234567)).toBe('RWF 1,234,567'));
describe('labour and materials', () => {
  const offer = { price: 9000, etaMinutes: 30 };
  it('splits a price into two parts', () => expect(priceParts({ price: 9000, materials: 3500 })).toEqual({ labour: 'RWF 5,500', materials: 'RWF 3,500' }));
  it('says nothing when the worker did not split it', () => { expect(priceParts({ price: 9000, materials: 0 })).toBeNull(); expect(priceParts(undefined)).toBeNull(); });
  it('still takes offers from older apps', () => expect(createOfferSchema.parse(offer).materials).toBe(0));
  it.each([9000, 9001, -1, 10.5])('refuses materials of %s in a price of 9000', (materials) => expect(createOfferSchema.safeParse({ ...offer, materials }).success).toBe(false));
});
describe('choosing a day', () => {
  it('always means Kigali time', () => { expect(fromKigali('2027-03-02T09:30')).toBe('2027-03-02T07:30:00.000Z'); expect(toKigali(new Date('2027-03-02T07:30:00Z'))).toBe('2027-03-02T09:30'); expect(momentText('en', '2027-03-02T07:30:00Z')).toContain('09:30'); });
  it('turns the start into an arrival time an offer accepts', () => { const now = Date.parse('2027-03-01T00:00:00Z'); expect(minutesUntil('2027-03-01T02:00:00Z', now)).toBe(120); expect(minutesUntil('2027-02-01T00:00:00Z', now)).toBe(5); expect(minutesUntil('2027-04-01T00:00:00Z', now)).toBe(10_080); });
  it('needs a flexible job', () => { const base = { category: 'plumbing', title: 'Leaking tap', suggestedPrice: 5000, area: 'Remera', lat: -1.95, lng: 30.1, startsAt: new Date(Date.now() + 86_400_000).toISOString() }; expect(createJobSchema.safeParse({ ...base, urgency: 'flexible' }).success).toBe(true); expect(createJobSchema.safeParse({ ...base, urgency: 'now' }).success).toBe(false); });
});
describe('icons', () => { it.each(CATEGORIES.map((c) => c.id))('has one for %s', (id) => expect(ICONS[id]).toBeDefined()); });
