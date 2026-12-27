import { expect, it } from 'vitest';
import { safeError } from './safe-error.js';

it('keeps what helps to repair, and nothing that somebody typed', () => {
  const e = Object.assign(new Error('Call "Aline" on +250 788 123 456 or aline@example.com'), { code: 'X1' });
  const safe = safeError(e);
  expect(safe).toMatchObject({ name: 'Error', code: 'X1', message: 'Call "…" on # or …' });
  expect(safe.at!.length).toBeGreaterThan(0);
  expect(JSON.stringify(safe)).not.toMatch(/Aline|788|example\.com/);
});
it('drops the whole message of a database error', () => {
  const e = Object.assign(new Error('invalid input: Aline'), { name: 'QueryFailedError', code: '23505', constraint: 'UQ_users' });
  expect(safeError(e)).toMatchObject({ name: 'QueryFailedError', code: '23505', rule: 'UQ_users' });
  expect(JSON.stringify(safeError(e))).not.toContain('invalid input');
});
it('says little about something that is not an error', () => { expect(safeError('secret')).toEqual({ name: 'NotAnError' }); });
