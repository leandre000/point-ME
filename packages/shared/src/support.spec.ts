import { describe, expect, it } from 'vitest';
import { requestLabel, requestsShown } from './support.js';
import type { RequestRow } from './types.js';

const row = (number: number, status: RequestRow['status'], cancelled = false): RequestRow => ({ id: String(number), number, topic: 'other', status, cancelled, newAnswer: false, createdAt: '' });
const rows = [row(142, 'new'), row(42, 'open'), row(7, 'solved'), row(8, 'solved', true)];
const shown = (show: Parameters<typeof requestsShown>[1], q = '') => requestsShown(rows, show, q).map((x) => x.number);

describe('my requests', () => {
  it('keeps cancelled apart from solved', () => { expect(shown('open')).toEqual([142, 42]); expect(shown('solved')).toEqual([7]); expect(shown('cancelled')).toEqual([8]); expect(requestLabel(rows[3]!)).toBe('requestCancelled'); expect(requestLabel(rows[2]!)).toBe('requestSolved'); });
  it('finds a number however it is written', () => { for (const q of ['PM-0042', 'pm 42', '42']) expect(shown('all', q)).toEqual([142, 42]); expect(shown('all', '')).toHaveLength(4); expect(shown('all', 'zz')).toEqual([]); expect(shown('all', 'PM-')).toEqual([]); });
});
