import { describe, expect, it } from 'vitest';
import { hasContact, withoutContact } from './profile.js';

describe('contact details in a public text', () => {
  it.each(['Call 0788123456', '+250 788 123 456', 'me@example.com', 'mail:me@example.co.rw,', 'a@b@c.rw', 'See www.example.com', 'https://example.com/x'])('finds and hides: %s', (text) => {
    expect(hasContact(text)).toBe(true);
    expect(hasContact(withoutContact(text))).toBe(false);
  });
  it.each(['Pipes and taps since 2015', 'Meet @ 10.30', '@jean', 'me@home', 'RWF 12,000 to 15,000', 'a.b@'])('leaves alone: %s', (text) => {
    expect(hasContact(text)).toBe(false);
    expect(withoutContact(text)).toBe(text);
  });
  it('keeps the words around it', () => expect(withoutContact('Write to me@example.com or call 0788 123 456 today')).toBe('Write to … or call … today'));
  it('answers at once on a long text made to be slow', () => {
    const start = performance.now();
    for (const x of ['!', '@', '!@', '1', '1 ', 'www.', 'a.']) hasContact(withoutContact(x.repeat(100_000)));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
