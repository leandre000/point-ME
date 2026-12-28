import { describe, expect, it } from 'vitest';
import { answerHelp, conversationText, FIRST_TOPICS, PLACE_LABEL, relatedTo, suggestFor, supportTopicOf, TOPICS, topic, topicsFor } from './help.js';
import { complaintRequest, isComplaint, WISHES } from './help.js';
import { RULES } from './help-rules.js';
import { t } from './index.js';
import { QUESTIONS } from '../test/pim-questions.js';

const found = (q: string) => { const a = answerHelp(q); return a.topic?.id ?? a.service ?? null; };

describe('help assistant', () => {
  it('has every answer once, in three languages, with a screen that has a name', () => {
    expect(new Set(TOPICS.map((x) => x.id)).size).toBe(TOPICS.length);
    for (const x of TOPICS) { for (const s of [...x.q, ...x.a]) expect(s.trim().length, x.id).toBeGreaterThan(5); expect(x.words.length, x.id).toBeGreaterThan(2); if (x.to) expect(t('rw', PLACE_LABEL[x.to]).length).toBeGreaterThan(1); }
    for (const id of FIRST_TOPICS) expect(topic(id)).toBeDefined();
  });
  it('finds its own questions in every language', () => { for (const x of TOPICS) for (const q of x.q) expect(found(q), q).toBe(x.id); });
  it.each([
    ['how much does a plumber cost', 'price'], ['Amazi atwara angahe', 'price'], ['combien coûte un plombier', 'price'],
    ['give me the worker’s phone number', 'address'], ['who can see my address?', 'address'], ['delete my account please', 'delete'], ['cancel my job for me', 'cancel'],
    ['I never got the code', 'code'], ['nta wansubije', 'silence'], ['je veux annuler', 'cancel'], ['ndashaka gukora', 'start'], ['the worker did not come', 'wrong'], ['j’ai perdu mon téléphone', 'lost'],
  ])('answers "%s"', (q, id) => expect(found(q)).toBe(id));
  it.each([['my tap is leaking', 'plumbing'], ['blocked drain', 'plumbing'], ['plant trees in my garden', 'gardening'], ['nkeneye umuntu wo kumesa', 'laundry'], ['déménagement', 'moving']])('offers to post "%s"', (q, id) => expect(found(q)).toBe(id));
  it.each([['I want to cancell', 'cancel'], ['how do I chnage langauge', 'language'], ['akazi karangiye nishyura nte', 'done'], ['are you outside Kigali', 'where']])('understands "%s"', (q, id) => expect(found(q)).toBe(id));
  it.each([['Hello', 'hello'], ['Mwaramutse', 'hello'], ['merci beaucoup', 'thanks'], ['are you a robot?', 'who'], ['uri nde', 'who'], ['I want to talk to a person', 'person'], ['je veux parler à quelqu’un', 'person'], ['ndashaka kuvugana n’umuntu', 'person']])('answers small talk: "%s"', (q, talk) => expect(answerHelp(q)).toMatchObject({ talk, topic: null, service: null }));
  it('suggests three questions for every page, then two more of the same kind', () => {
    for (const page of ['client', 'findWork', 'work', 'new', 'job', 'offer', 'workerProfile', 'alerts', 'account', 'settings', 'privacy', 'person', 'requests'] as const) expect(new Set(suggestFor(page).map((x) => x.id)).size, page).toBe(3);
    expect(relatedTo(topic('post')!, ['price']).map((x) => x.id)).toEqual(['free']);
  });
  it('writes the conversation down for our team, and always fits in a request', () => {
    const turn = (asked: string) => ({ asked, answer: answerHelp(asked) });
    expect(conversationText('en', [turn('I lost my phone'), turn('zzzz')])).toBe('- I lost my phone\n  Pim: I lost my phone\n- zzzz\n  Pim: ?');
    const long = conversationText('rw', Array.from({ length: 40 }, () => turn('x'.repeat(200)))); expect(long.length).toBeLessThanOrEqual(1200); expect(long.startsWith('- ')).toBe(true);
    expect([supportTopicOf([turn('the code did not come')]), supportTopicOf([turn('the worker did not come')]), supportTopicOf([turn('hello')]), supportTopicOf([turn('gaz'), turn('hello')])]).toEqual(['signin', 'job', 'other', 'safety']);
  });
  it.each(['en', 'rw', 'fr'] as const)('answers the questions people really type: %s', (l) => {
    expect(QUESTIONS[l].length).toBeGreaterThanOrEqual(60);
    const wrong = QUESTIONS[l].flatMap(([want, line]) => { const [, after, q] = /^(?:(\w+)>)?(.*)$/.exec(line)!; const a = answerHelp(q!, after ? topic(after) : null); const got = a.danger ? 'danger' : a.talk ?? a.topic?.id ?? a.service ?? '?'; return want.split('/').includes(got) ? [] : [`${q}: ${got}, not ${want}`]; });
    expect(wrong).toEqual([]);
  });
  it('knows every answer its rules lead to, and offers close questions when unsure', () => {
    for (const id of Object.keys(RULES)) expect(topic(id), id).toBeDefined();
    const a = answerHelp('is there an offer'); expect(a.topic).toBeNull(); expect(a.near?.map((x) => x.id)).toContain('offer');
  });
  it('writes a complaint down without a promise', () => {
    expect(isComplaint('wrong') && isComplaint('refund')).toBe(true); expect(isComplaint('price')).toBe(false);
    const r = complaintRequest('en', { about: 'wrong', jobId: 'j1', what: ' He broke my sink. ', want: 'cpHear' });
    expect(r).toEqual({ topic: 'job', jobId: 'j1', message: 'What happened?\nHe broke my sink.\n\nWhat would help you?\nPointMe hears both of us' });
    expect(complaintRequest('fr', { about: 'payFail', jobId: null, what: 'xx', want: 'cpPay' }).topic).toBe('payment');
    for (const w of WISHES) for (const l of ['en', 'rw', 'fr'] as const) expect(t(l, w)).not.toMatch(/refund|rembours|money back/i);
  });
  it('says it does not know instead of guessing', () => { for (const q of ['what is the capital of France', 'xyz', '', 'ni bangahe', 'who won the match']) expect(found(q), q).toBeNull(); });
  it('puts danger first, also when it knows an answer', () => {
    for (const q of ['there is smoke from the socket', 'the worker threatened me', 'j’ai été agressée', 'gaz', 'ndi mu kaga', 'il me menace']) expect(answerHelp(q).danger, q).toBe(true);
    for (const q of ['my tap is leaking', 'delete my account', 'nabona akazi nte']) expect(answerHelp(q).danger, q).toBe(false);
  });
  it('never names an amount of money', () => { for (const x of TOPICS) for (const s of x.a) expect(s).not.toMatch(/RWF|\d[\d ,.]{3,}|%/); });
});

describe('topicsFor', () => {
  it('shows everything at first, then only what fits, in any language and without accents', () => {
    expect(topicsFor('  ')).toHaveLength(TOPICS.length);
    expect(topicsFor('Mobile Money').map((x) => x.id)).toContain('free');
    expect(topicsFor('numero').length).toBeGreaterThan(0);
    expect(topicsFor('zzzz')).toEqual([]);
  });
});
