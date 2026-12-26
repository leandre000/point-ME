import { describe, expect, it } from 'vitest';
import { FEW_SESSIONS, sessionsToShow } from './sessions.js';

const at = (n: number, current = false) => ({ id: String(n), device: 'PointMe, Android', lastUsed: new Date(Date.UTC(2026, 0, n)).toISOString(), current });
describe('sessionsToShow', () => {
  const many = [at(1, true), ...Array.from({ length: 20 }, (_, i) => at(i + 2))];
  it('shows this device first, even when others were used later', () => { expect(sessionsToShow(many, false)[0]?.id).toBe('1'); });
  it('shows only a few, the latest first', () => { expect(sessionsToShow(many, false).map((s) => s.id)).toEqual(['1', '21', '20', '19', '18']); expect(FEW_SESSIONS).toBe(5); });
  it('shows every one when asked, and leaves the given list alone', () => { const before = [...many]; expect(sessionsToShow(many, true)).toHaveLength(21); expect(many).toEqual(before); });
});
