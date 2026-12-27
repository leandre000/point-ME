import { expect, it } from 'vitest';
import { problemSchema } from './problems.js';

it('keeps where an app failed, and nothing personal', () => {
  const sent = { source: 'web', what: 'TypeError: Aline 0788123456', place: '/app/jobs/3f0c0e0a-1111-4222-8333-444455556666/0788123456?q=Aline#x', version: '1.8.0' };
  expect(problemSchema.parse(sent)).toEqual({ source: 'web', what: 'TypeError', place: '/app/jobs/:id/#', version: '1.8.0' });
  expect(problemSchema.parse({ ...sent, what: '123', place: '?a@b.rw' })).toMatchObject({ what: 'Error', place: '/' });
  expect(problemSchema.safeParse({ ...sent, version: 'a b' }).success).toBe(false);
  expect(problemSchema.safeParse({ ...sent, source: 'server' }).success).toBe(false);
});
