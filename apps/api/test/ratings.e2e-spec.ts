import type { AppRatingView, PublicRatingsView, StaffRatingRow, StaffRatingsView } from '@pointme/shared';
import { describe, expect, it } from 'vitest';
import { api, db, finish, login, matched, openStaffPages, useServer, worker, type Actor } from './kit.js';

useServer();

const mine = async (p: Actor) => ((await p.get('/me/rating').expect(200)).body as AppRatingView).mine;
const ask = async (p: Actor) => (await p.post('/me/rating/ask').expect(200)).body.ask as boolean;
const rate = (p: Actor, stars: number, comment = '', share = false) => p.put('/me/rating', { stars, comment, share });
const open = async () => (await api().get('/v1/public/ratings').expect(200)).body as PublicRatingsView;
const staff = async (role: string) => { const p = await login(`Rating ${role}`); await db.query('UPDATE users SET role = $2, "isAdmin" = $3 WHERE id = $1', [p.id, role, role !== 'support']); await openStaffPages(p.id); return p; };
const find = async (p: Actor, q: string) => (await p.get(`/admin/ratings/comments?${q}`).expect(200)).body as StaffRatingRow[];
const ago = (p: Actor, days: number) => db.query(`UPDATE users SET "rateAskedAt" = now() - make_interval(days => $2) WHERE id = $1`, [p.id, days]);

describe('Rating PointMe', () => {
  it('keeps one rating for each person, who can change it, and refuses what is not a rating', async () => {
    const p = await login('Rater One'); expect(await mine(p)).toBeNull();
    await rate(p, 4, '  Works well.  ').expect(200); expect(await mine(p)).toEqual({ stars: 4, comment: 'Works well.', share: false });
    await rate(p, 2).expect(200); expect(await mine(p)).toEqual({ stars: 2, comment: '', share: false });
    for (const bad of [0, 6, 2.5]) await rate(p, bad).expect(422);
    await rate(p, 3, 'x'.repeat(501)).expect(422);
    expect((await db.query('SELECT count(*)::int AS n FROM app_ratings WHERE "userId" = $1', [p.id]))[0].n).toBe(1);
    await api().get('/v1/me/rating').expect(401); expect(await mine(await login('Rater Two'))).toBeNull();
  });
  it('asks only after a finished job, both people, once, and again after 60 days with a new job', async () => {
    const client = await login('Ask Client'); const helper = await worker('Ask Worker'); await matched(client, helper); expect([await ask(client), await ask(helper)]).toEqual([false, false]); // The job is going on.
    await db.query(`UPDATE jobs SET status = 'cancelled' WHERE "clientId" = $1`, [client.id]); const jobId = await finish(client, helper);
    expect((await Promise.all([ask(client), ask(client), ask(client)])).filter(Boolean)).toHaveLength(1); expect(await ask(helper)).toBe(true);
    await ago(client, 59); expect(await ask(client)).toBe(false);
    await db.query(`UPDATE jobs SET "completedAt" = now() - interval '62 days' WHERE id = $1`, [jobId]); await ago(client, 61); expect(await ask(client)).toBe(false); // Nothing new to talk about.
    await db.query('UPDATE jobs SET "completedAt" = now() WHERE id = $1', [jobId]); expect(await ask(client)).toBe(true);
    expect(await ask(await login('No Job Yet'))).toBe(false);
  });
  it('never asks during a payment or an open request, or soon after a rating', async () => {
    const client = await login('Quiet Client'); const helper = await worker('Quiet Worker'); await finish(client, helper);
    await client.post('/support', { topic: 'other', email: 'rate@example.com', message: 'Something is wrong here.', requestKey: '11111111-1111-4111-8111-111111111111' }).expect(201);
    expect(await ask(client)).toBe(false); await db.query(`UPDATE support_tickets SET status = 'solved' WHERE "userId" = $1`, [client.id]);
    const { body: pay } = await client.post('/billing/gold', { amount: 10_000 }).expect(201); expect(await ask(client)).toBe(false);
    await db.query(`UPDATE gold_months SET status = 'failed' WHERE id = $1`, [pay.id]); expect(await ask(client)).toBe(true);
    await rate(helper, 5).expect(200); expect(await ask(helper)).toBe(false);
  });
  it('shows a comment only with permission and after a look by staff, and any change takes it away', async () => {
    const [yes, no] = [await login('Alice Uwera'), await login('Bosco Secret')]; const [admin, support] = [await staff('admin'), await staff('support')];
    await rate(yes, 5, 'I found a plumber in ten minutes.', true).expect(200); await rate(no, 1, 'Not for everybody to read.').expect(200);
    const id = async (q: string) => (await find(admin, `q=${q}`))[0]!.id; const show = (p: Actor, rating: string, on = true) => p.post(`/admin/ratings/${rating}/show`, { on, reason: 'Decided in the test' });
    const [a, b] = [await id('Alice'), await id('Bosco')];
    expect((await open()).comments).toEqual([]);
    await show(support, a).expect(403); expect((await show(admin, b).expect(409)).body.code).toBe('NOT_ALLOWED'); await show(admin, a).expect(200);
    const seen = await open(); expect(seen.comments).toEqual([{ id: a, name: 'Alice', stars: 5, comment: 'I found a plumber in ten minutes.' }]); expect(JSON.stringify(seen)).not.toContain(yes.id);
    const all = (await db.query('SELECT round(avg(stars), 1)::float AS average, count(*)::int AS count FROM app_ratings'))[0]; expect(seen).toMatchObject(all); // Unhappy people count too.
    expect(await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = 'rating.shown' AND "targetId" = $1`, [a])).toEqual([{ n: 1 }]);
    await rate(yes, 5, 'Other words.', true).expect(200); expect((await open()).comments).toEqual([]);
    await show(admin, a).expect(200); await rate(yes, 5, 'Other words.', false).expect(200); expect((await open()).comments).toEqual([]);
    expect((await find(support, 'show=low')).map((r) => r.name)).toContain('Bosco Secret'); expect((await find(support, 'sort=low'))[0]!.stars).toBe(1);
    const sum = (await support.get('/admin/ratings').expect(200)).body as StaffRatingsView; expect(sum).toMatchObject(all); expect(sum.months.at(-1)!.count).toBe(all.count);
  });
  it('is in the copy of the data, and leaves with the account', async () => {
    const p = await login('Rater Gone'); await rate(p, 3, 'My own words.', true).expect(200);
    expect((await p.get('/me/export').expect(200)).body.appRating).toMatchObject({ stars: 3, comment: 'My own words.', share: true });
    await p.del('/me').expect((r) => { expect([200, 204]).toContain(r.status); });
    expect(await db.query('SELECT 1 FROM app_ratings WHERE "userId" = $1', [p.id])).toEqual([]);
  });
});
