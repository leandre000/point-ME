import { describe, expect, it } from 'vitest';
import { approximate, canTransition, CATALOG_VERSION, CATEGORIES, CATEGORY_IDS, checkNeeded, GROUPS, knownTo, searchServices, createJobSchema, supportReplySchema, createOfferSchema, dateText, distanceKm, draftJob, errorText, etaText, formatRwf, fromKigali, hoursText, ICONS, inServiceArea, JOB_STATUSES, jobStep, KIGALI, LOCALES, MESSAGE_KEYS, firstStep, levelSteps, minutesUntil, momentText, monthText, needsPlan, priceParts, nextLevel, phoneSchema, t, toKigali, trustLevel } from './index.js';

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
it('lists what the next level asks for, and one first step for someone new', () => {
  const w = { jobsCompleted: 1, ratingAvg: 4.6, idVerified: false, trustLevel: 'new' as const };
  expect(levelSteps(w)).toEqual([{ kind: 'jobs', done: false, have: 1, goal: 3 }, { kind: 'id', done: false }, { kind: 'rating', done: true, have: 4.6, goal: 4 }]);
  expect(levelSteps({ jobsCompleted: 70, ratingAvg: 5, idVerified: true, trustLevel: 'master' })).toEqual([]);
  // All ticks always means the next level is reached.
  for (const jobsCompleted of [0, 3, 15, 50]) for (const ratingAvg of [0, 4, 4.5, 4.7]) for (const idVerified of [true, false]) { const p = { jobsCompleted, ratingAvg, idVerified }; const steps = levelSteps({ ...p, trustLevel: trustLevel(p) }); expect(steps.length > 0 && steps.every((s) => s.done)).toBe(false); }
  expect([firstStep({ isAvailable: false, photo: null, idVerified: false }), firstStep({ isAvailable: true, photo: null, idVerified: false }), firstStep({ isAvailable: true, photo: 'x', idVerified: false }), firstStep({ isAvailable: true, photo: 'x', idVerified: true })]).toEqual(['available', 'photo', 'id', 'jobs']);
});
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
  it('always means Kigali time', () => { expect(fromKigali('2027-03-02T09:30')).toBe('2027-03-02T07:30:00.000Z'); expect(toKigali(new Date('2027-03-02T07:30:00Z'))).toBe('2027-03-02T09:30'); expect(momentText('en', '2027-03-02T07:30:00Z')).toBe('Tuesday 2 March, 09:30'); });
  it('has its own Kinyarwanda dates, also across midnight and on a Sunday', () => { expect(momentText('rw', '2027-03-06T22:30:00Z')).toBe('ku cyumweru 7 Werurwe, 00:30'); expect(dateText('fr', '2026-12-31T23:00:00Z')).toBe('1 janvier'); expect(monthText('rw', '2026-12')).toBe('Ukuboza 2026'); });
  it('turns the start into an arrival time an offer accepts', () => { const now = Date.parse('2027-03-01T00:00:00Z'); expect(minutesUntil('2027-03-01T02:00:00Z', now)).toBe(120); expect(minutesUntil('2027-02-01T00:00:00Z', now)).toBe(5); expect(minutesUntil('2027-04-01T00:00:00Z', now)).toBe(10_080); });
  it('needs a flexible job', () => { const base = { category: 'plumbing', title: 'Leaking tap', suggestedPrice: 5000, area: 'Remera', lat: -1.95, lng: 30.1, startsAt: new Date(Date.now() + 86_400_000).toISOString() }; expect(createJobSchema.safeParse({ ...base, urgency: 'flexible' }).success).toBe(true); expect(createJobSchema.safeParse({ ...base, urgency: 'now' }).success).toBe(false); });
});
describe('services', () => {
  it('has each id once, a group with something in it, and three names', () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([...CATEGORY_IDS]);
    for (const g of GROUPS) expect(CATEGORIES.some((c) => c.group === g.id)).toBe(true);
    for (const { label } of [...CATEGORIES, ...GROUPS]) for (const l of LOCALES) expect(label[l].trim()).not.toBe('');
  });
  it.each([['laundry', 'laundry'], ['kumesa', 'laundry'], ['electricite', 'electrical'], ['Électricité', 'electrical'], ['fridge', 'appliance'], ['cheveux', 'hair'], ['mudasobwa', 'computers'], ['robine', 'plumbing'], ['fix my tap', 'plumbing'], ['anglais', 'languages'], ['umuriro', 'electrical']])('finds "%s"', (q, id) => expect(searchServices(q)[0]?.id).toBe(id));
  it('offers both answers when a word fits two services', () => expect(searchServices('tv').map((c) => c.id)).toEqual(expect.arrayContaining(['appliance', 'internet'])));
  it.each(['', '  ', 'zzzz', 'babysitter'])('finds nothing for "%s"', (q) => expect(searchServices(q)).toEqual([]));
  it.each([['translate a letter from English to French', 'translation'], ['I want to learn English', 'languages'], ['Gusuka umusatsi', 'hair'], ['my cooker is broken', 'appliance'], ['réparer mon téléphone', 'phones'], ['weld my gate', 'welding'], ['gufotora ubukwe', 'photography']])('reads "%s"', (text, id) => expect(draftJob(text).category).toBe(id));
  it('says so when the work is not offered yet, and only then', () => {
    expect(draftJob('I need a babysitter tonight').restricted).toBe(true);
    expect(draftJob('Nshaka umuzamu nijoro').restricted).toBe(true);
    expect(draftJob('plant flowers from the nursery').restricted).toBe(false);
  });
  it('never makes up a price', () => { for (const id of CATEGORY_IDS) expect(draftJob('', id)).toMatchObject({ priceMin: 0, priceMax: 0, priceSource: 'none' }); });
  it('gives an older app a service it knows', () => { expect(knownTo('hair', 1)).toBe('other'); expect(knownTo('plumbing', 1)).toBe('plumbing'); expect(knownTo('hair', CATALOG_VERSION)).toBe('hair'); });
  it('asks for the right check', () => {
    expect(checkNeeded('painting', { idVerified: false, licences: [] })).toBeNull();
    expect(checkNeeded('plumbing', { idVerified: false, licences: [] })).toBe('id');
    expect(checkNeeded('electrical', { idVerified: false, licences: ['electrical'] })).toBe('id');
    expect(checkNeeded('electrical', { idVerified: true, licences: [] })).toBe('licence');
    expect(checkNeeded('electrical', { idVerified: true, licences: ['electrical'] })).toBeNull();
  });
});

describe('icons', () => { it.each(CATEGORIES.map((c) => c.id))('has one for %s', (id) => expect(ICONS[id]).toBeDefined()); });

describe('hoursText', () => {
  it('joins three days or more into a range and lists the rest', () => {
    const at = { opensAt: '08:00', closesAt: '17:30' };
    expect(hoursText('en', { ...at, days: [1, 2, 3, 4, 5, 7] })).toBe('Monday to Friday, Sunday. 08:00 to 17:30');
    expect(hoursText('fr', { ...at, days: [1, 2] })).toBe('Lundi, mardi. 08:00 à 17:30');
    expect(hoursText('rw', { ...at, days: [6] })).toBe('Ku wa gatandatu. 08:00 kugeza 17:30');
  });
});

it('a language this release does not know yet gives English dates, not an error', () => {
  const later = 'sw' as unknown as 'en';
  expect(momentText(later, '2026-12-28T08:00:00Z')).toContain('December'); expect(hoursText(later, { opensAt: '08:00', closesAt: '17:30', days: [1] })).toContain('onday');
});

describe('progress line', () => {
  it('follows the real job states', () => { expect([jobStep({ status: 'open', offerCount: 0 }), jobStep({ status: 'open', offerCount: 2 }), jobStep({ status: 'matched', offerCount: 2 }), jobStep({ status: 'completed', offerCount: 2 })]).toEqual([0, 1, 2, 3]); });
  it('shows nothing for a job that ended another way', () => { for (const status of ['cancelled', 'expired', 'disputed'] as const) expect(jobStep({ status, offerCount: 1 })).toBeNull(); });
});

describe('support texts', () => {
  const body = (text: string) => { const r = supportReplySchema.safeParse({ body: text }); return r.success ? r.data.body : null; };
  it('drops characters that hide text or turn it around, and keeps lines, accents and joined emoji', () => {
    expect(body('one\u0000two\u202ethree')).toBe('one two three'); expect(body('\u200b\ufeff ')).toBeNull();
    expect(body('Murakoze\r\nÉric 👨‍👩‍👧')).toBe('Murakoze\nÉric 👨‍👩‍👧');
  });
});
