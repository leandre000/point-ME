import { describe, expect, it } from 'vitest';
import type { EarningsView, MeView } from '@pointme/shared';
import { api, db, finish, login, matched, useServer, worker } from './kit.js';

useServer();

describe('earnings', () => {
  it('counts only finished jobs, in the right days, and gives the same week as the profile', async () => {
    const [client, w, other] = [await login('Paying Client'), await worker('Earning Worker'), await worker('Other Worker')];
    const of = async (period: string) => (await w.get(`/me/earnings?period=${period}`).expect(200)).body as EarningsView;
    expect(await of('week')).toMatchObject({ earned: 0, jobs: 0, list: [] });
    const free = () => db.query(`UPDATE worker_profiles SET "jobsCompleted" = 0 WHERE "userId" = $1`, [w.id]); // The third job would need a plan, which is not what this test is about.
    const [today, before] = [await finish(client, w, 9000), await finish(client, w, 4000)];
    await free(); const old = await finish(client, w, 20_000);
    await db.query(`UPDATE jobs SET "completedAt" = now() - interval '10 days' WHERE id = $1`, [before]);
    await db.query(`UPDATE jobs SET "completedAt" = now() - interval '200 days' WHERE id = $1`, [old]);
    await free(); await matched(client, w, 7000); // Agreed, not finished: not earned.

    const week = await of('week'); const month = await of('month'); const all = await of('all');
    expect([week.earned, week.jobs, week.bars.length]).toEqual([9000, 1, 7]);
    expect([month.earned, month.jobs, month.bars.length]).toEqual([13_000, 2, 30]);
    expect([all.earned, all.jobs, all.bars.length]).toEqual([33_000, 3, 12]);
    for (const x of [week, month, all]) expect(x.bars.reduce((sum, b) => sum + b.earned, 0), x.period).toBe(x.earned);
    expect(week.bars.at(-1)).toEqual({ from: new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 10), earned: 9000 });
    expect(all.list.map((j) => j.id)).toEqual([today, before, old]);
    expect(((await w.get('/me').expect(200)).body as MeView).week).toEqual({ jobs: 1, earned: 9000 });
    expect((await other.get('/me/earnings?period=all').expect(200)).body).toMatchObject({ earned: 0, jobs: 0, list: [] });
  });
  it('puts a job finished just after midnight in Kigali on the new day', async () => {
    const [client, w] = [await login('Night Client'), await worker('Night Worker')];
    const id = await finish(client, w);
    // 22:30 the evening before in UTC is 00:30 today in Kigali.
    const today = new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 10);
    await db.query(`UPDATE jobs SET "completedAt" = ($2 || ' 00:30:00+02')::timestamptz WHERE id = $1`, [id, today]);
    expect(((await w.get('/me/earnings').expect(200)).body as EarningsView).bars.at(-1)).toEqual({ from: today, earned: 9000 });
  });
  it('refuses a stranger without a session and a made-up period', async () => {
    await api().get('/v1/me/earnings').expect(401);
    await (await login('Curious')).get('/me/earnings?period=year').expect(422);
  });
});
