import { type AlertView, inviteBadge, type InviteRow, type InvitesView, nextInviteBadge, type StaffInviteView } from '@pointme/shared';
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { InvitesService } from '../src/invites/invites.js';
import { api, app, as, db, finish, login, matched, NOBODY, openStaffPages, useServer, worker, type Actor } from './kit.js';

useServer();

type On = Extract<InvitesView, { on: true }>;
const view = async (a: Actor) => (await a.get('/me/invites').expect(200)).body as On;
const staffMember = async (name: string, role = 'admin') => { const p = await login(name); await db.query(`UPDATE users SET role = $2, "isAdmin" = true WHERE id = $1`, [p.id, role]); await openStaffPages(p.id); return p; };
const rules = { on: true, pointsPerInvite: 100, pointsForDays: 300, freeDays: 7, monthlyLimit: 10, reason: 'Agreed with the owner' };
const claim = async (who: Actor, by: Actor) => who.post('/me/invites/claim', { code: (await view(by)).code });
/** A job that took a normal time, not seconds. */
const honest = async (c: Actor, w: Actor) => { const id = await matched(c, w); await db.query(`UPDATE jobs SET "matchedAt" = now() - interval '2 hours' WHERE id = $1`, [id]); await w.post(`/jobs/${id}/done`).expect(200); await c.post(`/jobs/${id}/done`).expect(200); return id; };
const row = async (a: Actor): Promise<InviteRow> => (await view(a)).invites[0]!;
const plan = async (id: string) => (await db.query(`SELECT "startsAt", "endsAt" FROM subscriptions WHERE "userId" = $1 ORDER BY "endsAt"`, [id])) as Array<{ startsAt: Date; endsAt: Date }>;
const give = (id: string, points: number) => db.query(`INSERT INTO point_entries ("userId", points, kind, once) VALUES ($1, $2, 'invite', $3)`, [id, points, randomUUID()]);
let owner: Actor;

describe('Invites are off until the super admin turns them on', () => {
  it('shows nothing, refuses everything and gives nothing', async () => {
    const [a, b, staff] = [await login('Early Bird'), await login('New Person'), await staffMember('Plain Admin')];
    owner = await staffMember('The Owner', 'super');
    expect((await a.get('/me/invites').expect(200)).body).toEqual({ on: false });
    expect((await b.post('/me/invites/claim', { code: 'ABCDEFGH' }).expect(409)).body.code).toBe('INVITES_OFF');
    expect((await a.post('/me/invites/days', { id: randomUUID() }).expect(409)).body.code).toBe('INVITES_OFF');
    await api().get('/v1/public/invites/ABCDEFGH').expect(404);
    await staff.put('/admin/invite-rules', rules).expect(403);
    await owner.put('/admin/invite-rules', { ...rules, reason: '' }).expect(422);
    await owner.put('/admin/invite-rules', { ...rules, monthlyLimit: 0 }).expect(422);
    expect((await owner.put('/admin/invite-rules', rules).expect(200)).body).toMatchObject({ on: true, pointsPerInvite: 100 });
    const [log] = await db.query(`SELECT data FROM audit_logs WHERE action = 'invites.rules'`);
    expect(log.data).toMatchObject({ note: rules.reason, before: { on: false }, after: { on: true } });
  });
});

describe('An invite', () => {
  beforeAll(async () => { await owner.put('/admin/invite-rules', rules).expect(200); });

  it('gives points only after the invited person finishes a first job with somebody else, and only once', async () => {
    const [a, b, w] = [await login('Anna Inviter'), await login('Ben Friend'), await worker('Some Worker')];
    const code = (await view(a)).code;
    expect(code).toMatch(/^[A-Z2-9]{8}$/);
    expect((await view(a)).code).toBe(code);
    expect((await api().get(`/v1/public/invites/${code.toLowerCase()}`).expect(200)).body).toEqual({ name: 'Anna' }); // Never the full name.
    expect((await view(b)).canClaim).toBe(true);
    expect((await claim(b, a)).body).toMatchObject({ invitedBy: 'Anna', canClaim: false });
    expect(await view(a)).toMatchObject({ points: 0, done: 0, invites: [{ name: 'Ben', state: 'joined', points: 0 }] });
    await honest(b, w);
    expect(await view(a)).toMatchObject({ points: 100, done: 1, leftThisMonth: 9, invites: [{ state: 'done', points: 100 }] });
    await honest(b, await worker('Another Worker'));
    await Promise.all([app.get(InvitesService).settle(), app.get(InvitesService).settle()]);
    expect((await view(a)).points).toBe(100);
    const alerts = (await a.get('/alerts').expect(200)).body as AlertView[];
    expect(alerts.filter((x) => x.key === 'alertInviteDone')).toHaveLength(1);
    // An app from before invites has no text for this alert.
    expect(((await as(a.tokens.accessToken, '6').get('/alerts').expect(200)).body as AlertView[]).some((x) => x.key.startsWith('alertInvite'))).toBe(false);
  });

  it('does not count a job with the person who invited', async () => {
    const [a, b] = [await worker('Own Worker'), await login('Own Client')];
    await claim(b, a);
    await honest(b, a);
    expect(await view(a)).toMatchObject({ points: 0, invites: [{ state: 'joined' }] });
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

  it('stops the points at the monthly limit, still counts the badge, and starts again next month', async () => {
    const a = await login('Popular Person');
    await owner.put('/admin/invite-rules', { ...rules, monthlyLimit: 1 }).expect(200);
    for (const n of ['One', 'Two']) { const b = await login(`Guest ${n}`); await claim(b, a); await honest(b, await worker(`Host ${n}`)); }
    expect(await view(a)).toMatchObject({ points: 100, done: 2, leftThisMonth: 0 });
    expect((await view(a)).invites.map((i) => i.state).toSorted()).toEqual(['done', 'over']);
    await db.query(`UPDATE invites SET "decidedAt" = "decidedAt" - interval '32 days' WHERE "inviterId" = $1`, [a.id]);
    expect((await view(a)).leftThisMonth).toBe(1);
    await owner.put('/admin/invite-rules', rules).expect(200);
  });

  it('gives the last turn of the month once when two friends finish at the same moment', async () => {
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
    expect((await view(a)).points).toBe(100);
    await owner.put('/admin/invite-rules', rules).expect(200);
  });
});

describe('Circles of fake accounts', () => {
  it('wait for staff, who approve or refuse with a reason', async () => {
    const [a, b, c, w, staff] = [await login('Ring Leader'), await login('Ring One'), await worker('Ring Two'), await worker('Real Worker'), await staffMember('Ring Checker')];
    await claim(b, a); await claim(c, a);
    await honest(b, c); // Two friends of the same person work for each other.
    expect((await view(a)).invites.map((i) => i.state)).toEqual(['checking', 'checking']);
    expect((await view(a)).points).toBe(0);
    const list = (await staff.get('/admin/invites').expect(200)).body as StaffInviteView[];
    const mine = list.filter((i) => i.inviter.id === a.id);
    expect(mine.map((i) => i.doubt)).toEqual(['circle', 'circle']);
    await staff.post(`/admin/invites/${mine[0]!.id}/refuse`, { reason: '' }).expect(422);
    await staff.post(`/admin/invites/${mine[0]!.id}/refuse`, { reason: 'Same household, no real job' }).expect(204);
    await staff.post(`/admin/invites/${mine[1]!.id}/approve`, { reason: 'Called both, a real job' }).expect(204);
    expect((await staff.post(`/admin/invites/${mine[1]!.id}/approve`, { reason: 'Pressed it again' }).expect(409)).body.code).toBe('BAD_STATE');
    expect(await view(a)).toMatchObject({ points: 100, done: 1 });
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

  it('lets staff take points back with a new row, and never changes an old one', async () => {
    const [a, b, w, staff] = [await login('Reversed'), await login('Rev Friend'), await worker('Rev Worker'), await staffMember('Reverser')];
    await claim(b, a); await honest(b, w);
    const { id } = await row(a);
    await staff.post(`/admin/invites/${id}/refuse`, { reason: 'The job was not real' }).expect(204);
    expect(await view(a)).toMatchObject({ points: 0, done: 0, leftThisMonth: 10, invites: [{ state: 'refused', points: 0 }] });
    await app.get(InvitesService).settle();
    expect((await view(a)).points).toBe(0);
    const rows = await db.query(`SELECT points, kind FROM point_entries WHERE "userId" = $1 ORDER BY "createdAt"`, [a.id]);
    expect(rows).toEqual([{ points: 100, kind: 'invite' }, { points: -100, kind: 'reverse' }]);
    await expect(db.query(`UPDATE point_entries SET points = 9999 WHERE "userId" = $1`, [a.id])).rejects.toThrow(/permanent/);
    await expect(db.query(`DELETE FROM point_entries WHERE "userId" = $1`, [a.id])).rejects.toThrow(/permanent/);
  });
});

describe('Points become free days', () => {
  it('for a worker, once for each tap, behind the days that are left', async () => {
    const [w, c] = [await worker('Saver'), await login('No Worker')];
    await give(w.id, 650);
    const id = randomUUID();
    await Promise.all([w.post('/me/invites/days', { id }).expect(200), w.post('/me/invites/days', { id }).expect(200)]);
    expect(await view(w)).toMatchObject({ points: 350, days: 7 });
    await w.post('/me/invites/days', { id: randomUUID() }).expect(200);
    const [one, two] = await plan(w.id);
    expect(two!.startsAt).toEqual(one!.endsAt);
    expect(Math.round((two!.endsAt.getTime() - Date.now()) / 86_400_000)).toBe(14);
    expect((await w.post('/me/invites/days', { id: randomUUID() }).expect(409)).body.code).toBe('POINTS_SHORT');
    await give(c.id, 300);
    expect((await c.post('/me/invites/days', { id: randomUUID() }).expect(409)).body.code).toBe('WORKER_ONLY');
    expect((await c.post('/me/invites/days', { id }).expect(409)).body.code).toBe('WORKER_ONLY');
  });

  it('cannot be spent twice from two phones', async () => {
    const w = await worker('Two Phones');
    await give(w.id, 300);
    const tries = await Promise.all([1, 2, 3].map(() => w.post('/me/invites/days', { id: randomUUID() })));
    expect(tries.map((t) => t.status).toSorted()).toEqual([200, 409, 409]);
    expect((await view(w)).points).toBe(0);
    expect(await plan(w.id)).toHaveLength(1);
  });

  it('can go to a worker the client hired, and to nobody else', async () => {
    const [c, w, stranger] = [await login('Kind Client'), await worker('Hired Worker'), await worker('Not Hired')];
    await give(c.id, 300);
    await finish(c, w);
    expect((await view(c)).hired).toEqual([{ id: w.id, name: 'Hired Worker' }]);
    await c.post('/me/invites/days', { id: randomUUID(), workerId: stranger.id }).expect(404);
    await c.post('/me/invites/days', { id: randomUUID(), workerId: NOBODY }).expect(404);
    await c.post('/me/invites/days', { id: randomUUID(), workerId: w.id }).expect(200);
    expect(await view(c)).toMatchObject({ points: 0, days: 0 });
    expect(await view(w)).toMatchObject({ days: 7 });
    expect(await plan(w.id)).toHaveLength(1);
    expect(((await w.get('/alerts').expect(200)).body as AlertView[])[0]).toMatchObject({ key: 'alertDaysGift', values: { days: '7' } });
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
    expect(data).toMatchObject({ invites: [{ state: 'done' }], points: [{ points: 100, kind: 'invite' }] });
    expect(JSON.stringify(data.invites)).not.toContain('Staying');
    await a.del('/me').expect(204);
    await api().get(`/v1/public/invites/${code}`).expect(404);
    expect(await db.query(`SELECT 1 FROM invites WHERE "inviterId" = $1`, [a.id])).toHaveLength(0);
    expect((await view(b)).invitedBy).toBeNull();
  });

  it('names the badges at 1, 5 and 15 invites that counted', () => {
    expect([0, 1, 4, 5, 14, 15, 99].map((n) => inviteBadge(n)?.id ?? null)).toEqual([null, 'bronze', 'bronze', 'silver', 'silver', 'gold', 'gold']);
    expect([0, 1, 5, 15].map((n) => nextInviteBadge(n)?.id ?? null)).toEqual(['bronze', 'silver', 'gold', null]);
  });
});
