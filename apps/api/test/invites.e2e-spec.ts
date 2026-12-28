import { type AlertView, type GoldView, INVITE_RULES, inviteDiscount, type InviteRow, type InvitesView, nextInviteStep, type StaffInviteView } from '@pointme/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { InvitesService } from '../src/invites/invites.js';
import { api, app, as, db, finish, login, matched, NOBODY, openStaffPages, useServer, worker, type Actor } from './kit.js';

useServer();

type On = Extract<InvitesView, { on: true }>;
const view = async (a: Actor) => (await a.get('/me/invites').expect(200)).body as On;
const staffMember = async (name: string, role = 'admin') => { const p = await login(name); await db.query(`UPDATE users SET role = $2, "isAdmin" = true WHERE id = $1`, [p.id, role]); await openStaffPages(p.id); return p; };
const steps = INVITE_RULES.steps;
const rules = { on: true, monthlyLimit: 10, steps, reason: 'Agreed with the owner' };
const claim = async (who: Actor, by: Actor) => who.post('/me/invites/claim', { code: (await view(by)).code });
/** A job that took a normal time, not seconds. */
const honest = async (c: Actor, w: Actor) => { const id = await matched(c, w); await db.query(`UPDATE jobs SET "matchedAt" = now() - interval '2 hours' WHERE id = $1`, [id]); await w.post(`/jobs/${id}/done`).expect(200); await c.post(`/jobs/${id}/done`).expect(200); return id; };
const row = async (a: Actor): Promise<InviteRow> => (await view(a)).invites[0]!;
/** Invites that counted some days ago, with people who have since left the test. */
const counted = async (a: Actor, n: number, daysAgo = 1) => { await db.query(`WITH p AS (INSERT INTO users (phone, name) SELECT 'i' || substr(gen_random_uuid()::text, 1, 18), 'Guest' FROM generate_series(1, $2) RETURNING id) INSERT INTO invites ("inviterId", "invitedId", state, "decidedAt") SELECT $1, id, 'done', now() - $3 * interval '1 day' FROM p`, [a.id, n, daysAgo]); };
const gold = async (a: Actor) => (await a.get('/billing/gold').expect(200)).body as GoldView;
let owner: Actor;

describe('Invites are off until the super admin turns them on', () => {
  it('shows nothing, refuses everything and gives nothing', async () => {
    const [a, b, staff] = [await login('Early Bird'), await login('New Person'), await staffMember('Plain Admin')];
    owner = await staffMember('The Owner', 'super');
    expect((await a.get('/me/invites').expect(200)).body).toEqual({ on: false });
    expect((await b.post('/me/invites/claim', { code: 'ABCDEFGH' }).expect(409)).body.code).toBe('INVITES_OFF');
    await counted(a, 10);
    expect((await gold(a)).discount).toBe(0); // Off means no discount either.
    await api().get('/v1/public/invites/ABCDEFGH').expect(404);
    await staff.put('/admin/invite-rules', rules).expect(403);
    await owner.put('/admin/invite-rules', { ...rules, reason: '' }).expect(422);
    await owner.put('/admin/invite-rules', { ...rules, monthlyLimit: 0 }).expect(422);
    expect((await owner.put('/admin/invite-rules', rules).expect(200)).body).toEqual({ on: true, monthlyLimit: 10, steps });
    for (const bad of [[], [{ invites: 5, percent: 51 }], [{ invites: 5, percent: 10 }, { invites: 5, percent: 20 }], [{ invites: 5, percent: 10 }, { invites: 9, percent: 10 }]]) await owner.put('/admin/invite-rules', { ...rules, steps: bad }).expect(422);
    const [log] = await db.query(`SELECT data FROM audit_logs WHERE action = 'invites.rules'`);
    expect(log.data).toMatchObject({ note: rules.reason, before: { on: false }, after: { on: true } });
  });
});

describe('An invite', () => {
  beforeAll(async () => { await owner.put('/admin/invite-rules', rules).expect(200); });

  it('counts only after the invited person finishes a first job with somebody else, and only once', async () => {
    const [a, b, w] = [await login('Anna Inviter'), await login('Ben Friend'), await worker('Some Worker')];
    const code = (await view(a)).code;
    expect(code).toMatch(/^[A-Z2-9]{8}$/);
    expect((await view(a)).code).toBe(code);
    expect((await api().get(`/v1/public/invites/${code.toLowerCase()}`).expect(200)).body).toEqual({ name: 'Anna' }); // Never the full name.
    expect((await view(b)).canClaim).toBe(true);
    expect((await claim(b, a)).body).toMatchObject({ invitedBy: 'Anna', canClaim: false });
    expect(await view(a)).toMatchObject({ counted: 0, invites: [{ name: 'Ben', state: 'joined' }] });
    await honest(b, w);
    expect(await view(a)).toMatchObject({ counted: 1, discount: 0, steps, invites: [{ state: 'done' }] });
    await honest(b, await worker('Another Worker'));
    await Promise.all([app.get(InvitesService).settle(), app.get(InvitesService).settle()]);
    expect((await view(a)).counted).toBe(1);
    const alerts = (await a.get('/alerts').expect(200)).body as AlertView[];
    expect(alerts.filter((x) => x.key === 'alertInviteCounted')).toHaveLength(1);
    // An app from before the discount has no text for this alert, and would still promise points on its page.
    const before = as(a.tokens.accessToken, '8');
    expect(((await before.get('/alerts').expect(200)).body as AlertView[]).some((x) => x.key.startsWith('alertInvite'))).toBe(false);
    expect((await before.get('/me/invites').expect(200)).body).toEqual({ on: false });
  });

  it('does not count a job with the person who invited', async () => {
    const [a, b] = [await worker('Own Worker'), await login('Own Client')];
    await claim(b, a);
    await honest(b, a);
    expect(await view(a)).toMatchObject({ counted: 0, invites: [{ state: 'joined' }] });
  });

  it('refuses yourself, a second code, an unknown code, and someone who is not new', async () => {
    const [a, b, c, w] = [await login('Self One'), await login('Late Two'), await login('Third'), await worker('Busy Worker')];
    const refused = async (who: Actor, by: Actor) => (await claim(who, by)).body.code as string;
    expect(await refused(a, a)).toBe('INVITE_SELF');
    await c.patch('/me', { contactPhone: a.phone }).expect(200); // The same number on a second account.
    expect(await refused(c, a)).toBe('INVITE_SELF');
    expect((await b.post('/me/invites/claim', { code: 'ZZZZZZZZ' }).expect(404)).body.code).toBe('INVITE_UNKNOWN');
    await b.post('/me/invites/claim', { code: 'short' }).expect(422);
    await claim(b, a);
    expect(await refused(b, w)).toBe('INVITE_TWICE');
    expect(await refused(a, b)).toBe('INVITE_LATE'); // Two people cannot invite each other.
    const d = await login('Did A Job');
    await honest(d, w);
    expect(await refused(d, a)).toBe('INVITE_LATE');
    const old = await login('Old Member');
    await db.query(`UPDATE users SET "createdAt" = now() - interval '8 days' WHERE id = $1`, [old.id]);
    expect(await refused(old, a)).toBe('INVITE_LATE');
  });

  it('counts one invite when the same code is sent twice at once', async () => {
    const [a, b] = [await login('Twice A'), await login('Twice B')];
    const done = await Promise.all([claim(b, a), claim(b, a)]);
    expect(done.map((r) => r.status).toSorted()).toEqual([200, 409]);
    expect((await view(a)).invites).toHaveLength(1);
  });

  it('asks staff to look at more than the monthly limit, and starts again next month', async () => {
    const a = await login('Popular Person');
    await owner.put('/admin/invite-rules', { ...rules, monthlyLimit: 1 }).expect(200);
    for (const n of ['One', 'Two']) { const b = await login(`Guest ${n}`); await claim(b, a); await honest(b, await worker(`Host ${n}`)); }
    expect((await view(a)).counted).toBe(1);
    expect((await view(a)).invites.map((i) => i.state).toSorted()).toEqual(['checking', 'done']);
    const [many] = ((await owner.get('/admin/invites?state=checking').expect(200)).body as StaffInviteView[]).filter((i) => i.inviter.id === a.id);
    expect(many!.doubt).toBe('many');
    await owner.post(`/admin/invites/${many!.id}/approve`, { reason: 'Two real friends' }).expect(204);
    expect((await view(a)).counted).toBe(2);
    await db.query(`UPDATE invites SET "decidedAt" = "decidedAt" - interval '32 days' WHERE "inviterId" = $1`, [a.id]);
    const c = await login('Guest Three'); await claim(c, a); await honest(c, await worker('Host Three'));
    expect((await view(a)).invites[0]!.state).toBe('done');
    await owner.put('/admin/invite-rules', rules).expect(200);
  });

  it('gives the last place of the month once when two friends finish at the same moment', async () => {
    const a = await login('Race Inviter');
    await owner.put('/admin/invite-rules', { ...rules, monthlyLimit: 1 }).expect(200);
    const jobs: Array<() => Promise<unknown>> = [];
    for (const n of ['One', 'Two']) {
      const [b, w] = [await login(`Race ${n}`), await worker(`Race Host ${n}`)];
      await claim(b, a);
      const id = await matched(b, w);
      await db.query(`UPDATE jobs SET "matchedAt" = now() - interval '2 hours' WHERE id = $1`, [id]);
      await w.post(`/jobs/${id}/done`).expect(200);
      jobs.push(() => b.post(`/jobs/${id}/done`).expect(200));
    }
    await Promise.all(jobs.map((go) => go()));
    expect((await view(a)).counted).toBe(1);
    await owner.put('/admin/invite-rules', rules).expect(200);
  });
});

describe('Circles of fake accounts', () => {
  it('wait for staff, who approve or refuse with a reason', async () => {
    const [a, b, c, w, staff] = [await login('Ring Leader'), await login('Ring One'), await worker('Ring Two'), await worker('Real Worker'), await staffMember('Ring Checker')];
    await claim(b, a); await claim(c, a);
    await honest(b, c); // Two friends of the same person work for each other.
    expect((await view(a)).invites.map((i) => i.state)).toEqual(['checking', 'checking']);
    expect((await view(a)).counted).toBe(0);
    const list = (await staff.get('/admin/invites').expect(200)).body as StaffInviteView[];
    const mine = list.filter((i) => i.inviter.id === a.id);
    expect(mine.map((i) => i.doubt)).toEqual(['circle', 'circle']);
    await staff.post(`/admin/invites/${mine[0]!.id}/refuse`, { reason: '' }).expect(422);
    await staff.post(`/admin/invites/${mine[0]!.id}/refuse`, { reason: 'Same household, no real job' }).expect(204);
    await staff.post(`/admin/invites/${mine[1]!.id}/approve`, { reason: 'Called both, a real job' }).expect(204);
    expect((await staff.post(`/admin/invites/${mine[1]!.id}/approve`, { reason: 'Pressed it again' }).expect(409)).body.code).toBe('BAD_STATE');
    expect(await view(a)).toMatchObject({ counted: 1 });
    await staff.post(`/admin/invites/${NOBODY}/refuse`, { reason: 'Does not exist' }).expect(404);
    // Seconds between agreeing and finishing, and the same helper again and again.
    const [x, y, z] = [await login('Quick'), await login('Repeat One'), await login('Repeat Two')];
    const [f, r] = [await login('Fast Inviter'), await login('Repeat Inviter')];
    await claim(x, f); await finish(x, await worker('Quick Worker'));
    expect((await row(f)).state).toBe('checking');
    await claim(y, r); await honest(y, w);
    await claim(z, r); await honest(z, w);
    expect((await view(r)).invites.map((i) => i.state)).toEqual(['checking', 'done']);
  });

  it('stops counting a refused invite, and takes back points from before with a new row', async () => {
    const [a, b, w, staff] = [await login('Reversed'), await login('Rev Friend'), await worker('Rev Worker'), await staffMember('Reverser')];
    await claim(b, a); await honest(b, w);
    const { id } = await row(a);
    await db.query(`INSERT INTO point_entries ("userId", points, kind, once) VALUES ($1, 100, 'invite', $2)`, [a.id, `invite:${id}`]); // From the time of points.
    await staff.post(`/admin/invites/${id}/refuse`, { reason: 'The job was not real' }).expect(204);
    expect(await view(a)).toMatchObject({ counted: 0, invites: [{ state: 'refused' }] });
    await app.get(InvitesService).settle();
    expect((await view(a)).counted).toBe(0);
    const rows = await db.query(`SELECT points, kind FROM point_entries WHERE "userId" = $1 ORDER BY "createdAt"`, [a.id]);
    expect(rows).toEqual([{ points: 100, kind: 'invite' }, { points: -100, kind: 'reverse' }]);
    await expect(db.query(`UPDATE point_entries SET points = 9999 WHERE "userId" = $1`, [a.id])).rejects.toThrow(/permanent/);
    await expect(db.query(`DELETE FROM point_entries WHERE "userId" = $1`, [a.id])).rejects.toThrow(/permanent/);
  });
});

describe('The discount on the next month of Gold', () => {
  it('follows the steps, counts the last 12 months, and is what the person pays', async () => {
    const a = await login('Many Friends'); await a.patch('/me', { contactPhone: a.phone }).expect(200);
    expect(await gold(a)).toMatchObject({ discount: 0, amount: 10_000 });
    await counted(a, 4); await counted(a, 30, 400); // Older than a year.
    expect(await view(a)).toMatchObject({ counted: 4, discount: 0 });
    await counted(a, 1);
    expect(await view(a)).toMatchObject({ counted: 5, discount: 5 });
    expect(await gold(a)).toMatchObject({ discount: 5, price: 10_000, amount: 9500 });
    expect((await a.post('/billing/gold', { amount: 10_000 }).expect(409)).body.code).toBe('GOLD_PRICE'); // Not more than the person should pay.
    expect((await a.post('/billing/gold', { amount: 5000 }).expect(409)).body.code).toBe('GOLD_PRICE'); // Not less either.
    const { id } = (await a.post('/billing/gold', { amount: 9500 }).expect(201)).body;
    expect((await a.post(`/billing/gold/${id}/confirm`).expect(200)).body.status).toBe('paid');
    expect((await db.query(`SELECT price, discount, amount, status FROM gold_months WHERE id = $1`, [id]))[0]).toEqual({ price: 10_000, discount: 5, amount: 9500, status: 'paid' });
    expect((await gold(a)).discount).toBe(5); // The next month too, as long as the invites count.
  });

  it('is never more than half, and follows new steps at once', async () => {
    const a = await login('Hundred Friends');
    await counted(a, 130);
    expect(await gold(a)).toMatchObject({ discount: 50, amount: 5000 });
    await owner.put('/admin/invite-rules', { ...rules, steps: [{ invites: 100, percent: 15 }] }).expect(200);
    expect(await gold(a)).toMatchObject({ discount: 15, amount: 8500 });
    await owner.put('/admin/invite-rules', { ...rules, on: false }).expect(200);
    expect(await gold(a)).toMatchObject({ discount: 0, amount: 10_000 });
    await owner.put('/admin/invite-rules', rules).expect(200);
  });

  it('knows each step', () => {
    expect([0, 4, 5, 9, 10, 25, 50, 99, 100, 500].map((n) => inviteDiscount(steps, n))).toEqual([0, 0, 5, 5, 10, 20, 30, 30, 50, 50]);
    expect([0, 5, 99, 100].map((n) => nextInviteStep(steps, n)?.invites ?? null)).toEqual([5, 10, 100, null]);
  });
});

describe('Staff, privacy and deletion', () => {
  it('keeps staff out of the scheme', async () => {
    const [s, b] = [await staffMember('Staff Inviter'), await login('Staff Friend')];
    expect((await s.get('/me/invites').expect(403)).body.code).toBe('STAFF_ACCOUNT');
    await db.query(`UPDATE users SET "inviteCode" = 'STAFF222' WHERE id = $1`, [s.id]);
    expect((await b.post('/me/invites/claim', { code: 'STAFF222' }).expect(404)).body.code).toBe('INVITE_UNKNOWN');
    await s.post('/me/invites/claim', { code: 'STAFF222' }).expect(403);
  });

  it('exports what we hold without the names of others, and forgets the person when they leave', async () => {
    const [a, b, w] = [await login('Leaving Person'), await login('Staying Friend'), await worker('Exit Worker')];
    const code = (await view(a)).code;
    await claim(b, a); await honest(b, w);
    const data = (await a.get('/me/export').expect(200)).body;
    expect(data).toMatchObject({ invites: [{ state: 'done' }], points: [] });
    expect(JSON.stringify(data.invites)).not.toContain('Staying');
    await a.del('/me').expect(204);
    await api().get(`/v1/public/invites/${code}`).expect(404);
    expect(await db.query(`SELECT 1 FROM invites WHERE "inviterId" = $1`, [a.id])).toHaveLength(0);
    expect((await view(b)).invitedBy).toBeNull();
  });
});
