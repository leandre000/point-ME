import { describe, expect, it } from 'vitest';
import { goldAmount, tellAllAtOnce } from './gold.js';

describe('Gold', () => {
  it('never costs less than half', () => { expect([goldAmount(10_000, 0), goldAmount(10_000, 5), goldAmount(9_999, 10), goldAmount(10_000, 50), goldAmount(10_000, 90), goldAmount(10_000, -5)]).toEqual([10_000, 9_500, 8_999, 5_000, 5_000, 10_000]); });
  it('never holds back a job that is urgent or about safety', () => {
    const job = { urgency: 'flexible', category: 'cleaning' as const, title: 'Clean my house', description: 'Two rooms' };
    expect(tellAllAtOnce(job)).toBe(false); expect(tellAllAtOnce({ ...job, urgency: 'today' })).toBe(false); expect(tellAllAtOnce({ ...job, urgency: 'now' })).toBe(true);
    expect(tellAllAtOnce({ ...job, category: 'electrical' })).toBe(true); expect(tellAllAtOnce({ ...job, description: 'There is a gas leak' })).toBe(true);
  });
});
