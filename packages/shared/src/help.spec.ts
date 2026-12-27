import { describe, expect, it } from 'vitest';
import { answerHelp, FIRST_TOPICS, PLACE_LABEL, TOPICS, topic, topicsFor } from './help.js';
import { t } from './index.js';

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
