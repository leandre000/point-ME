import { describe, expect, it } from 'vitest';
import { waited, weeks } from './staff.js';

describe('staff words', () => {
  it('says how long something waited', () => {
    const now = Date.parse('2026-12-28T12:00:00Z'); const ago = (minutes: number) => waited(new Date(now - minutes * 60_000).toISOString(), now);
    expect([0, 1, 59, 60, 47 * 60, 48 * 60, 24 * 60 * 9].map(ago)).toEqual(['0 minutes', '1 minute', '59 minutes', '1 hour', '47 hours', '2 days', '9 days']);
    expect(ago(-5)).toBe('0 minutes'); // A phone whose clock is slow.
  });
  it('adds up two weeks', () => {
    const days = Array.from({ length: 14 }, (_, i) => ({ day: String(i), people: i < 7 ? 1 : 2, posted: 0, answered: 0, finished: 0 }));
    expect(weeks(days, 'people')).toEqual({ now: 14, before: 7 });
  });
});
