import { randomUUID } from 'node:crypto';
import type { GoldView, MeView } from '@pointme/shared';
import { describe, expect, it } from 'vitest';
import { GoldService } from '../src/billing/gold.js';
import { JobsService } from '../src/jobs/jobs.js';
import { app, api, as, db, finish, job, KIMIRONKO, login, mails, matched, openStaffPages, useServer, worker, type Actor } from './kit.js';
import { mtn } from './mtn.js';

useServer();

const PRICE = 10_000;
const see = async (p: Actor) => (await p.get('/billing/gold').expect(200)).body as GoldView;
const me = async (p: Actor) => (await p.get('/me').expect(200)).body as MeView;
const ask = async (p: Actor, amount = PRICE) => (await p.post('/billing/gold', { amount }).expect(201)).body as { id: string; amount: number; status: string };
const check = async (p: Actor, id: string) => (await p.post(`/billing/gold/${id}/confirm`).expect(200)).body as { status: string; endsAt: string | null };
const join = async (p: Actor) => { const m = await ask(p); mtn.says[m.id] = 'SUCCESSFUL'; return { ...m, ...await check(p, m.id) }; };
const plan = async (p: Actor, name = 'weekly') => { const { body } = await p.post('/billing/checkout', { plan: name }).expect(201); mtn.says[body.id] = 'SUCCESSFUL'; return (await p.post(`/billing/payments/${body.id}/confirm`).expect(200)).body as { endsAt: string }; };
const days = (iso?: string | null) => (iso ? Math.round((Date.parse(iso) - Date.now()) / 86_400_000) : 0);
const boss = async () => { const p = await login('Gold Boss'); await db.query(`UPDATE users SET role = 'super', "isAdmin" = true WHERE id = $1`, [p.id]); await openStaffPages(p.id); return p; };
const rules = (p: Actor, on: boolean, price = PRICE) => p.put('/admin/gold', { on, price, reason: 'Decided in the test' });
const told = async (p: Actor, jobId: string) => (await db.query(`SELECT count(*)::int AS n FROM alerts WHERE "userId" = $1 AND "jobId" = $2 AND key = 'alertNewJob'`, [p.id, jobId]))[0].n as number;

describe('A month of Gold', () => {
  it('starts only when MTN approves, for a client too, and the badge says it is paid', async () => {
    const c = await login('Gold Client');
    expect(await see(c)).toMatchObject({ on: true, price: PRICE, amount: PRICE, discount: 0, endsAt: null, planEndsAt: null, after: { planEndsAt: null, daysKept: 0 } });
    const m = await ask(c);
    expect(mtn.asked).toEqual([{ id: m.id, amount: String(PRICE), currency: 'EUR', phone: c.phone.slice(1) }]);
    expect(await check(c, m.id)).toEqual({ status: 'pending', endsAt: null }); expect((await me(c)).gold).toBeNull();
    const before = mails.length; mtn.says[m.id] = 'SUCCESSFUL';
    const done = await check(c, m.id);
    expect([done.status, days(done.endsAt)]).toEqual(['paid', 30]);
    expect(days((await me(c)).gold?.endsAt)).toBe(30);
    await expect.poll(() => mails.slice(before).map((x) => x.text).join()).toContain('RWF 10,000');
    const seen = (await (await login('Looker')).get(`/people/${c.id}`).expect(200)).body;
    expect(seen).toMatchObject({ gold: true, idVerified: false, trustLevel: 'new', ratingAvg: 0 });
  });
  it.each(['FAILED'])('%s: nothing is added, and trying again works', async (state) => {
    const c = await login('Gold Refused'); const m = await ask(c); mtn.says[m.id] = state;
    expect(await check(c, m.id)).toEqual({ status: 'failed', endsAt: null }); expect((await me(c)).gold).toBeNull();
    mtn.says[m.id] = 'SUCCESSFUL'; expect((await check(c, m.id)).status).toBe('failed');
    expect((await join(c)).status).toBe('paid');
  });
  it('pressed twice, or asked four times at once: one question on the phone and one month', async () => {
    const c = await login('Gold Twice');
    const [a, b] = await Promise.all([ask(c), ask(c)]); expect(a.id).toBe(b.id); expect(mtn.asked).toHaveLength(1);
    mtn.says[a.id] = 'SUCCESSFUL'; await Promise.all([1, 2, 3, 4].map(() => check(c, a.id)));
    expect(days((await me(c)).gold?.endsAt)).toBe(30);
  });
  it('no answer from MTN keeps the payment open, and the server finds an approval that came later', async () => {
    const c = await login('Gold Closed'); mtn.drop = true; const m = await ask(c); mtn.drop = false;
    expect((await check(c, m.id)).status).toBe('pending');
    await db.query(`UPDATE gold_months SET "createdAt" = now() - interval '10 minutes' WHERE id = $1`, [m.id]); mtn.says[m.id] = 'SUCCESSFUL';
    expect(await app.get(GoldService).settlePending()).toBe(1); expect(days((await me(c)).gold?.endsAt)).toBe(30);
  });
  it('MTN is down before we ask: nothing stays open', async () => {
    const c = await login('Gold Down'); mtn.noToken = true;
    expect((await c.post('/billing/gold', { amount: PRICE }).expect(502)).body.code).toBe('PAYMENT_UNAVAILABLE');
    expect((await db.query('SELECT status FROM gold_months WHERE "userId" = $1', [c.id]))).toEqual([{ status: 'failed' }]);
  });
  it('a second month goes behind the first', async () => { const c = await login('Gold Two'); await join(c); const next = await see(c); expect(days(next.after.endsAt)).toBe(60); expect(days((await join(c)).endsAt)).toBe(60); });
});

describe('Gold and a worker plan', () => {
  it('loses no paid day, and shows the exact result before paying', async () => {
    const w = await worker('Gold Planned'); await plan(w, 'monthly');
    const before = await see(w);
    expect([days(before.planEndsAt), days(before.after.endsAt), days(before.after.planEndsAt), before.after.daysKept]).toEqual([30, 30, 60, 30]);
    await join(w); const now = await me(w);
    expect(Math.abs(Date.parse(now.gold!.endsAt) - Date.parse(before.after.endsAt))).toBeLessThan(10_000);
    expect(Math.abs(Date.parse(now.plan!.endsAt) - Date.parse(before.after.planEndsAt!))).toBeLessThan(10_000);
    expect(days((await plan(w)).endsAt)).toBe(67); // Buying a plan during Gold goes behind both.
  });
  it('holds a plan: a worker whose free jobs are used can send offers, and at the end finishes a running job', async () => {
    const [c, w] = [await login('Gold Payer'), await worker('Gold Worker')];
    await finish(c, w); await finish(c, w); expect((await me(w)).needsPlan).toBe(true);
    await join(w); expect(await me(w)).toMatchObject({ needsPlan: false, plan: { id: 'monthly' } });
    const running = await matched(c, w);
    await db.query(`UPDATE users SET "goldEndsAt" = now() - interval '1 minute' WHERE id = $1`, [w.id]); await db.query(`UPDATE subscriptions SET "endsAt" = now() - interval '1 minute' WHERE "userId" = $1`, [w.id]);
    expect(await me(w)).toMatchObject({ needsPlan: true, gold: null, plan: null });
    await w.post(`/jobs/${running}/done`).expect(200); await c.post(`/jobs/${running}/done`).expect(200);
  });
  it('a client who starts to work during Gold has the plan too, and a plan bought then starts after Gold', async () => {
    const p = await login('Gold Then Works'); await join(p);
    await p.put('/me/worker', { headline: 'Pipes', skills: ['plumbing'], ...KIMIRONKO }).expect(200);
    await db.query('UPDATE worker_profiles SET "jobsCompleted" = 2 WHERE "userId" = $1', [p.id]);
    expect(await me(p)).toMatchObject({ needsPlan: false }); expect(days((await plan(p)).endsAt)).toBe(37);
  });
});

describe('What members get', () => {
  it('hears about a job first, and everyone else five minutes later, once', async () => {
    const [c, g, w] = [await login('Early Client'), await worker('Early Gold'), await worker('Early Other')]; await join(g);
    const { body: j } = await c.post('/jobs', job).expect(201);
    expect([await told(g, j.id), await told(w, j.id)]).toEqual([1, 0]);
    expect(await app.get(JobsService).tellOthers()).toBe(0);
    const [{ wait }] = await db.query(`SELECT extract(epoch FROM "tellLaterAt" - now())::int AS wait FROM jobs WHERE id = $1`, [j.id]); expect(wait).toBeGreaterThan(280); expect(wait).toBeLessThanOrEqual(300);
    await db.query(`UPDATE jobs SET "tellLaterAt" = now() WHERE id = $1`, [j.id]);
    await Promise.all([app.get(JobsService).tellOthers(), app.get(JobsService).tellOthers()]);
    expect([await told(g, j.id), await told(w, j.id)]).toEqual([1, 1]);
    // Closed in the meantime: nobody is told about a job that is gone.
    const { body: gone } = await c.post('/jobs', job).expect(201); await c.post(`/jobs/${gone.id}/cancel`).expect(200);
    await db.query(`UPDATE jobs SET "tellLaterAt" = now() WHERE id = $1`, [gone.id]); await app.get(JobsService).tellOthers(); expect(await told(w, gone.id)).toBe(0);
    for (const now of [{ urgency: 'now' }, { description: 'There is a gas leak in the kitchen' }]) { const { body: x } = await c.post('/jobs', { ...job, ...now }).expect(201); expect([await told(g, x.id), await told(w, x.id)], JSON.stringify(now)).toEqual([1, 1]); }
  });
  it('is answered sooner by support, but never before a safety problem', async () => {
    const [plain, g] = [await login('Plain Asker'), await login('Gold Asker')]; await join(g);
    const send = (p: Actor, topic: string) => api().post('/v1/support').set('authorization', `Bearer ${p.tokens.accessToken}`).send({ topic, message: 'Please help me with this', email: p.email, locale: 'en', requestKey: randomUUID() }).expect(201);
    await send(plain, 'account'); await send(g, 'account'); await send(plain, 'safety');
    const { body } = await (await boss()).get('/admin/support?status=new').expect(200);
    expect(body.map((x: { name: string; topic: string; gold: boolean }) => [x.name, x.topic, x.gold])).toEqual([['Plain Asker', 'safety', false], ['Gold Asker', 'account', true], ['Plain Asker', 'account', false]]);
  });
  it('is told once, three days before the end, and not when another month is paid', async () => {
    const [ends, goesOn] = [await login('Gold Ends'), await login('Gold Goes On')]; await join(ends); await join(goesOn); await join(goesOn);
    const soon = `UPDATE gold_months SET "endsAt" = now() + interval '2 days' WHERE id = (SELECT id FROM gold_months WHERE "userId" = $1 ORDER BY "endsAt" LIMIT 1)`;
    await db.query(soon, [ends.id]); await db.query(soon, [goesOn.id]);
    const before = mails.length; expect(await app.get(GoldService).remind()).toBe(1); expect(await app.get(GoldService).remind()).toBe(0);
    const { body } = await ends.get('/alerts').expect(200); expect(body.map((a: { key: string }) => a.key)).toContain('alertGoldEnds');
    // An app from before Gold has no words for this alert.
    expect((await as(ends.tokens.accessToken, '7').get('/alerts').expect(200)).body.map((a: { key: string }) => a.key)).not.toContain('alertGoldEnds');
    expect(mails.slice(before).map((x) => x.text).join()).toContain('/gold');
  });
});

describe('The price and the switch', () => {
  it('belong to the super admin, are recorded, and touch nothing already paid for', async () => {
    const [p, member, late] = [await boss(), await login('Gold Kept'), await login('Gold Late')]; await join(member);
    const waiting = await ask(late);
    for (const bad of [{ price: 999 }, { price: 200_001 }, { reason: 'x' }]) await p.put('/admin/gold', { on: true, price: PRICE, reason: 'Long enough', ...bad }).expect(422);
    await rules(p, true, 12_000).expect(200);
    expect((await api().get('/v1/public/gold').expect(200)).body).toEqual({ on: true, price: 12_000 });
    // Nobody pays another amount than the one they saw, and a payment that waits keeps its price.
    expect((await member.post('/billing/gold', { amount: PRICE }).expect(409)).body.code).toBe('GOLD_PRICE');
    mtn.says[waiting.id] = 'SUCCESSFUL'; expect((await check(late, waiting.id)).status).toBe('paid');
    await rules(p, false, 12_000).expect(200);
    expect((await member.post('/billing/gold', { amount: 12_000 }).expect(409)).body.code).toBe('GOLD_OFF');
    expect(await me(member)).toMatchObject({ goldOpen: false }); expect((await me(member)).gold).not.toBeNull();
    const notes = await db.query(`SELECT data FROM audit_logs WHERE action = 'gold.rules' ORDER BY "createdAt"`); expect(notes.map((x: { data: object }) => x.data)).toMatchObject([{ before: { on: true, price: PRICE }, after: { on: true, price: 12_000 } }, { before: { price: 12_000 }, after: { on: false } }]);
    const { body: income } = await p.get('/admin/gold').expect(200); const paid = await db.query(`SELECT count(DISTINCT "userId")::int AS members, sum(amount)::int AS total FROM gold_months WHERE status = 'paid' AND "endsAt" > now()`);
    expect(income).toMatchObject({ on: false, price: 12_000 }); expect(income.total).toBeGreaterThanOrEqual(paid[0].total); expect(income.members).toBeGreaterThan(0);
    const { body: list } = await p.get('/admin/gold/members?state=now&q=Gold%20Kept').expect(200); expect(list).toHaveLength(1); expect(list[0]).toMatchObject({ status: 'paid', amount: PRICE, person: { name: 'Gold Kept' } });
    await rules(p, true).expect(200);
  });
  it('no member of staff can buy it or mark a payment as paid', async () => {
    const p = await boss(); await p.post('/billing/gold', { amount: PRICE }).expect(403);
    const c = await login('Gold Unpaid'); const m = await ask(c); mtn.always = 'PENDING';
    await p.post(`/billing/gold/${m.id}/confirm`).expect(403); expect((await me(c)).gold).toBeNull();
  });
});

describe('Data', () => {
  it('is in the export, and leaving the account ends Gold while the money record stays without a name', async () => {
    const c = await login('Gold Leaver'); await join(c);
    expect((await c.get('/me/export').expect(200)).body.goldMonths).toMatchObject([{ amount: PRICE, status: 'paid' }]);
    await c.del('/me').expect(204);
    expect(await db.query(`SELECT u."goldEndsAt", u.name, m.amount FROM gold_months m JOIN users u ON u.id = m."userId" WHERE u.id = $1`, [c.id])).toEqual([{ goldEndsAt: null, name: 'Deleted member', amount: PRICE }]);
  });
});
