import type { StaffJobRow, StaffPersonRow, TodayView } from '@pointme/shared';
import { describe, expect, it } from 'vitest';
import { db, finish, job, KIMIRONKO, login, matched, NOBODY, openStaffPages, useServer, worker, type Actor } from './kit.js';

useServer();
const make = (p: Actor, role: string) => db.query('UPDATE users SET role = $2, "isAdmin" = $3 WHERE id = $1', [p.id, role, role === 'admin' || role === 'super']);
const staffMember = async (name: string, role: 'support' | 'admin' | 'super') => { const p = await login(name); await make(p, role); await openStaffPages(p.id); return p; };
const near = `lat=${KIMIRONKO.lat}&lng=${KIMIRONKO.lng}`;

describe('a staff account', () => {
  /** What people do for themselves. */
  const MINE: ReadonlyArray<readonly ['get' | 'post' | 'put' | 'del', string]> = [
    ['post', '/jobs'], ['post', '/ai/draft-job'], ['get', `/jobs/nearby?${near}`], ['get', '/me/saved-jobs'], ['put', `/me/saved-jobs/${NOBODY}`], ['del', `/me/saved-jobs/${NOBODY}`], ['post', `/jobs/${NOBODY}/offers`], ['post', `/jobs/${NOBODY}/offers/${NOBODY}/accept`],
    ['put', '/me/worker'], ['get', '/me/earnings'], ['get', `/workers/nearby?${near}`], ['get', `/search?q=pipe&${near}`], ['get', '/me/saved'], ['put', `/me/saved/${NOBODY}`], ['del', `/me/saved/${NOBODY}`],
    ['get', '/me/waits'], ['post', '/me/waits'], ['del', '/me/waits/plumbing'], ['post', '/billing/checkout'], ['get', '/me/invites'], ['post', '/me/invites/claim'], ['post', '/me/invites/days'],
    ['get', '/me/verification'], ['post', '/me/verification'], ['del', '/me/verification'],
    ['get', '/me/profile'], ['put', '/me/profile'], ['post', '/me/experiences'], ['put', `/me/experiences/${NOBODY}`], ['del', `/me/experiences/${NOBODY}`], ['post', '/me/certificates'], ['del', `/me/certificates/${NOBODY}`],
    ['post', '/me/endorse-link'], ['post', `/me/endorsements/${NOBODY}/show`], ['post', `/me/endorsements/${NOBODY}/hide`], ['put', '/me/public'], ['post', '/endorse/abcdefghijklmnopqrstuvwxyz'],
  ];

  it('is refused for everything people do for themselves, in every staff role', async () => {
    const member = await login('Plain Member');
    for (const role of ['support', 'admin', 'super'] as const) {
      const s = await staffMember(`Only Staff ${role}`, role);
      for (const [how, path] of MINE) expect((await s[how](path)).body.code, `${role} ${how} ${path}`).toBe('STAFF_ACCOUNT');
    }
    for (const [how, path] of MINE) expect((await member[how](path)).body?.code, `member ${how} ${path}`).not.toBe('STAFF_ACCOUNT');
  });
  it('keeps its own account, alerts and support requests', async () => {
    const s = await staffMember('Own Account', 'support');
    for (const path of ['/me', '/alerts', '/jobs/mine', '/me/export']) expect((await s.get(path)).status, path).toBe(200);
  });
  it('finishes a job that was already agreed before the person joined the staff', async () => {
    const [c, w] = [await login('Early Client'), await worker('Early Worker')];
    const id = await matched(c, w); await make(w, 'support');
    await w.get(`/jobs/${id}`).expect(200);
    await w.post(`/jobs/${id}/done`).expect(200); await c.post(`/jobs/${id}/done`).expect(200);
  });
  it('is no longer shown among the workers, and is back when the role ends', async () => {
    const [c, w] = [await login('Looks Around'), await worker('Wanda Welder')];
    const ids = async () => (await c.get(`/workers/nearby?${near}&category=plumbing`).expect(200)).body.map((x: { id: string }) => x.id) as string[];
    const found = async () => JSON.stringify((await c.get(`/search?q=wanda&${near}`).expect(200)).body);
    expect(await ids()).toContain(w.id); expect(await found()).toContain(w.id);
    await make(w, 'admin'); expect(await ids()).not.toContain(w.id); expect(await found()).not.toContain(w.id);
    await make(w, 'member'); expect(await ids()).toContain(w.id);
  });
});

describe('today', () => {
  const count = (v: TodayView, key: string) => v.waiting.find((x) => x.key === key);
  it('counts what waits and since when, and shows support only its own line', async () => {
    const [admin, support, w] = [await staffMember('Day Admin', 'admin'), await staffMember('Day Support', 'support'), await worker('Needs Check', false)];
    const before = (await admin.get('/admin/today').expect(200)).body as TodayView;
    await w.post('/me/verification', { wantedAt: new Date(Date.now() + 50 * 3_600_000).toISOString(), wish: 'Near the market' }).expect((r) => expect(r.status).toBeLessThan(300));
    await db.query(`UPDATE id_checks SET "createdAt" = now() - interval '3 hours' WHERE "userId" = $1`, [w.id]);
    const after = (await admin.get('/admin/today').expect(200)).body as TodayView;
    expect(count(after, 'checks')!.count).toBe(count(before, 'checks')!.count + 1);
    expect(Date.now() - Date.parse(count(after, 'checks')!.since!)).toBeGreaterThan(2.9 * 3_600_000);
    expect(after.waiting.map((x) => x.key)).toEqual(['reports', 'support', 'checks', 'late', 'endorsements', 'invites', 'payments', 'errors']);
    const mine = (await support.get('/admin/today').expect(200)).body as TodayView;
    expect(mine.waiting.map((x) => x.key)).toEqual(['support']);
  });
  it('counts people, jobs posted, answered and finished on the day in Kigali', async () => {
    const admin = await staffMember('Trend Admin', 'admin');
    const last = async () => ((await admin.get('/admin/today').expect(200)).body as TodayView).days;
    const a = await last(); expect(a).toHaveLength(14);
    await finish(await login('Trend Client'), await worker('Trend Worker'));
    const b = await last(); const [x, y] = [a.at(-1)!, b.at(-1)!];
    expect(y).toEqual({ day: x.day, people: x.people + 2, posted: x.posted + 1, answered: x.answered + 1, finished: x.finished + 1 });
    expect(y.day).toBe(new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 10));
  });
  it('names a service with open work and nobody near who may do it', async () => {
    const [admin, c] = [await staffMember('Quiet Admin', 'admin'), await login('Quiet Client')];
    const quiet = async (id: string) => ((await admin.get('/admin/today').expect(200)).body as TodayView).quiet.find((x) => x.id === id);
    await c.post('/jobs', { ...job, category: 'electrical', title: 'A socket gives sparks' }).expect(201);
    expect(await quiet('electrical')).toMatchObject({ jobs: 1 });
    const w = await worker('Has No Licence', true, ['electrical']); expect(await quiet('electrical')).toBeTruthy(); // Needs a licence too.
    await db.query(`UPDATE worker_profiles SET licences = '{electrical}' WHERE "userId" = $1`, [w.id]); expect(await quiet('electrical')).toBeUndefined();
    await make(w, 'support'); expect(await quiet('electrical')).toBeTruthy(); // Staff do not count as workers.
  });
});

describe('staff tables', () => {
  it('give fifty at a time in the asked order, without repeating or missing anyone', async () => {
    const s = await staffMember('Table Reader', 'support');
    await db.query(`INSERT INTO users (name, "loginEmail", "createdAt") SELECT 'Paged Person', 'paged' || i || '@example.com', '2026-01-01' FROM generate_series(1, 60) i`);
    const page = async (n: number, sort = 'new') => (await s.get(`/admin/people?q=Paged&sort=${sort}&page=${n}`).expect(200)).body as StaffPersonRow[];
    const [one, two, three] = [await page(1), await page(2), await page(3)];
    expect([one.length, two.length, three.length]).toEqual([50, 10, 0]); expect(new Set([...one, ...two].map((p) => p.id)).size).toBe(60);
    const names = ((await s.get('/admin/people?sort=name').expect(200)).body as StaffPersonRow[]).map((p) => p.name); expect(names[0]!.localeCompare(names.at(-1)!)).toBeLessThanOrEqual(0);
    for (const bad of ['page=0', 'sort=password', 'page=x']) await s.get(`/admin/people?${bad}`).expect(422);
  });
  it('sort jobs by price, and filter payments and the record', async () => {
    const [a, c] = [await staffMember('Sorting Admin', 'admin'), await login('Sorting Client')];
    for (const suggestedPrice of [3000, 90_000, 20_000]) await c.post('/jobs', { ...job, title: 'Sorted by price', suggestedPrice }).expect(201);
    expect(((await a.get('/admin/jobs?q=Sorted&sort=price').expect(200)).body as StaffJobRow[]).map((j) => j.price)).toEqual([90_000, 20_000, 3000]);
    await db.query(`INSERT INTO payments (id, "userId", plan, amount, provider, status) VALUES (gen_random_uuid(), $1, 'monthly', 5000, 'sandbox', 'failed'), (gen_random_uuid(), $1, 'monthly', 5000, 'sandbox', 'paid')`, [c.id]);
    expect((await a.get('/admin/payments?status=failed&q=Sorting').expect(200)).body).toHaveLength(1);
    await a.post(`/admin/people/${c.id}/suspend`, { reason: 'Reason with zebra' }).expect(204);
    expect((await a.get('/admin/audit?q=zebra').expect(200)).body).toHaveLength(1);
    expect((await a.get(`/admin/audit?before=${encodeURIComponent('2020-01-01T00:00:00.000Z')}`).expect(200)).body).toEqual([]);
  });
  it('become a file only for the super admin, with a reason in the record and nobody\'s phone number or email', async () => {
    const [boss, admin, c] = [await staffMember('File Boss', 'super'), await staffMember('File Admin', 'admin'), await login('=1+1 Formula')];
    const ask = { reason: 'Monthly report', find: { q: 'Formula' } };
    await admin.post('/admin/export/people', ask).expect(403);
    await boss.post('/admin/export/people', { find: {} }).expect(422); await boss.post('/admin/export/messages', ask).expect(404); await boss.post('/admin/export/people', { ...ask, find: { sort: 'x' } }).expect(422);
    const { body } = await boss.post('/admin/export/people', ask).expect(200);
    expect(body.rows).toBe(1); expect(body.name).toMatch(/^pointme-people-\d{4}-\d\d-\d\d\.csv$/); expect(body.csv).toContain(`"'=1+1 Formula"`);
    for (const secret of [c.phone, c.email]) expect(body.csv).not.toContain(secret);
    for (const t of ['jobs', 'payments', 'audit']) { const r = await boss.post(`/admin/export/${t}`, { reason: 'Monthly report' }).expect(200); expect(r.body.csv, t).not.toMatch(/\+25078|lat|exact/i); }
    const notes = (await db.query(`SELECT data->>'note' AS note FROM audit_logs WHERE action = 'table.exported' AND "actorId" = $1 ORDER BY "createdAt"`, [boss.id])).map((x: { note: string }) => x.note);
    expect(notes[0]).toBe('people, 1 rows: Monthly report'); expect(notes).toHaveLength(4);
  });
});
