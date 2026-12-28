import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BillingService } from '../src/billing/billing.js';
import { app, db, finish, job, login, matched, useServer, worker, type Actor } from './kit.js';

/** Stands in for MTN and speaks as its Collections service does. Each test says what MTN answers. */
const mtn = { asked: [] as Array<{ id: string; amount: string; currency: string; phone: string }>, says: {} as Record<string, string>, always: 'PENDING', drop: false, noToken: false };
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (x: Buffer) => { body += x.toString(); });
  req.on('end', () => {
    const answer = (status: number, json?: object) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(json ? JSON.stringify(json) : undefined); };
    if (req.url === '/collection/token/') return mtn.noToken ? answer(500) : answer(200, { access_token: 't' });
    if (req.method === 'POST') {
      const b = JSON.parse(body) as { amount: string; currency: string; payer: { partyId: string } };
      mtn.asked.push({ id: String(req.headers['x-reference-id']), amount: b.amount, currency: b.currency, phone: b.payer.partyId });
      return mtn.drop ? req.socket.destroy() : answer(202);
    }
    const id = req.url!.split('/').pop()!;
    if (mtn.drop) return req.socket.destroy();
    return mtn.asked.some((x) => x.id === id) ? answer(200, { status: mtn.says[id] ?? mtn.always }) : answer(404);
  });
});
await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
Object.assign(process.env, { PAYMENT_PROVIDER: 'momo', MOMO_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, MOMO_SUBSCRIPTION_KEY: 'k', MOMO_API_USER: 'u', MOMO_API_KEY: 'p', MOMO_TARGET_ENV: 'sandbox' });
useServer();
afterAll(() => { server.close(); });
beforeEach(() => { Object.assign(mtn, { asked: [], says: {}, always: 'PENDING', drop: false, noToken: false }); });

const pay = async (w: Actor, plan = 'weekly') => (await w.post('/billing/checkout', { plan }).expect(201)).body as { id: string; amount: number; status: string };
const check = async (w: Actor, id: string) => (await w.post(`/billing/payments/${id}/confirm`).expect(200)).body as { status: string; endsAt: string | null };
const days = (iso: string | null) => (iso ? Math.round((Date.parse(iso) - Date.now()) / 86_400_000) : 0);
const plans = async (w: Actor) => (await db.query('SELECT count(*)::int AS n FROM subscriptions WHERE "userId" = $1', [w.id]))[0].n as number;
const needsPlan = async (w: Actor) => (await w.get('/me').expect(200)).body.needsPlan as boolean;

describe('Money is real only when MTN says so', () => {
  it('approved: the plan starts, and the person is asked for the right amount on their own phone', async () => {
    const w = await worker('Pay Approved');
    const p = await pay(w);
    expect(mtn.asked).toEqual([{ id: p.id, amount: String(p.amount), currency: 'EUR', phone: w.phone.slice(1) }]);
    expect(await check(w, p.id)).toEqual({ status: 'pending', endsAt: null }); expect(await plans(w)).toBe(0);
    mtn.says[p.id] = 'SUCCESSFUL';
    const done = await check(w, p.id);
    expect([done.status, days(done.endsAt)]).toEqual(['paid', 7]);
  });
  it.each(['refused', 'cancelled on the phone', 'left until it ran out'])('%s: no plan, and trying again works', async (why) => {
    const w = await worker(`Pay ${why}`); // MTN answers FAILED for all three, and only the reason differs.
    const p = await pay(w);
    mtn.says[p.id] = 'FAILED';
    expect(await check(w, p.id)).toEqual({ status: 'failed', endsAt: null });
    mtn.says[p.id] = 'SUCCESSFUL'; expect((await check(w, p.id)).status).toBe('failed'); expect(await plans(w)).toBe(0);
    const again = await pay(w); expect(again.id).not.toBe(p.id);
    mtn.says[again.id] = 'SUCCESSFUL'; expect((await check(w, again.id)).status).toBe('paid');
  });
  it('slow answer: asked many times, paid once', async () => {
    const w = await worker('Pay Slow'); const p = await pay(w);
    for (let i = 0; i < 3; i++) expect((await check(w, p.id)).status).toBe('pending');
    mtn.says[p.id] = 'SUCCESSFUL';
    const all = await Promise.all([1, 2, 3, 4].map(() => check(w, p.id)));
    expect(all.map((x) => [x.status, days(x.endsAt)])).toEqual(Array.from({ length: 4 }, () => ['paid', 7])); expect(await plans(w)).toBe(1);
  });
  it('no answer from MTN: it stays open, because the question may be on the phone', async () => {
    const w = await worker('Pay Silent');
    mtn.drop = true;
    const p = await pay(w); expect(p.status).toBe('pending'); expect((await check(w, p.id)).status).toBe('pending');
    mtn.drop = false; mtn.says[p.id] = 'SUCCESSFUL'; expect((await check(w, p.id)).status).toBe('paid');
  });
  it('MTN is down before it was asked: says so, asks for nothing and leaves nothing open', async () => {
    const w = await worker('Pay Down');
    mtn.noToken = true;
    expect((await w.post('/billing/checkout', { plan: 'weekly' }).expect(502)).body.code).toBe('PAYMENT_UNAVAILABLE');
    expect(mtn.asked).toEqual([]);
    expect(await db.query('SELECT status FROM payments WHERE "userId" = $1', [w.id])).toEqual([{ status: 'failed' }]);
  });
  it('pressed twice: one question on the phone, one plan', async () => {
    const w = await worker('Pay Twice');
    const [a, b] = await Promise.all([pay(w), pay(w)]);
    expect(a.id).toBe(b.id); expect(mtn.asked).toHaveLength(1);
    mtn.says[a.id] = 'SUCCESSFUL'; await Promise.all([check(w, a.id), check(w, b.id)]); expect(await plans(w)).toBe(1);
  });
  it('app closed halfway: the server finds the approval by itself', async () => {
    const w = await worker('Pay Away'); const p = await pay(w);
    mtn.says[p.id] = 'SUCCESSFUL';
    await db.query(`UPDATE payments SET "createdAt" = now() - interval '3 minutes' WHERE id = $1`, [p.id]);
    await app.get(BillingService).settlePending(); await app.get(BillingService).settlePending();
    expect(await plans(w)).toBe(1); expect(days((await check(w, p.id)).endsAt)).toBe(7);
  });
  it('paid early, or another plan: the days are added behind the others', async () => {
    const w = await worker('Pay Early');
    mtn.always = 'SUCCESSFUL';
    await check(w, (await pay(w)).id);
    expect(days((await check(w, (await pay(w, 'monthly')).id)).endsAt)).toBe(37);
  });
  it('plan ended during a job: that job goes on to the end, a new offer waits for a plan', async () => {
    const [c, w] = [await login('Late Client'), await worker('Late Worker')];
    await finish(c, w); await finish(c, w); mtn.always = 'SUCCESSFUL'; await check(w, (await pay(w)).id);
    const id = await matched(c, w);
    await db.query(`UPDATE subscriptions SET "startsAt" = now() - interval '8 days', "endsAt" = now() - interval '1 minute' WHERE "userId" = $1`, [w.id]);
    expect(await needsPlan(w)).toBe(true);
    await w.post(`/jobs/${id}/messages`, { body: 'Still coming' }).expect(201);
    await w.post(`/jobs/${id}/done`).expect(200); expect((await c.post(`/jobs/${id}/done`).expect(200)).body.status).toBe('completed');
    const { body: next } = await c.post('/jobs', job).expect(201);
    await w.post(`/jobs/${next.id}/offers`, { price: 5000, etaMinutes: 30 }).expect(402);
  });
  it('free days from points go behind a paid plan, and a payment goes behind free days', async () => {
    const w = await worker('Pay Points'); mtn.always = 'SUCCESSFUL';
    await db.query('INSERT INTO invite_rules ("on", "pointsPerInvite", "pointsForDays", "freeDays", "monthlyLimit") VALUES (true, 100, 300, 7, 10)');
    await db.query(`INSERT INTO point_entries ("userId", points, kind, once) VALUES ($1, 300, 'invite', $2)`, [w.id, randomUUID()]);
    await check(w, (await pay(w)).id);
    await w.post('/me/invites/days', { id: randomUUID() }).expect(200);
    expect(days((await w.get('/me').expect(200)).body.plan.endsAt)).toBe(14);
    expect(days((await check(w, (await pay(w)).id)).endsAt)).toBe(21);
  });
});
