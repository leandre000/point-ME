import type { AlertView, PlaceView, StaffCheckView, VerificationView } from '@pointme/shared';
import { describe, expect, it } from 'vitest';
import { ChecksService } from '../src/checks/checks.js';
import { api, app, as, db, login, openStaffPages, pushed, useServer, worker, type Actor } from './kit.js';

useServer();

const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const withRole = async (role: 'admin' | 'super', name: string) => { const p = await login(name); await db.query(`UPDATE users SET role = $2, "isAdmin" = true WHERE id = $1`, [p.id, role]); await openStaffPages(p.id); return p; };
const mine = async (w: Actor) => (await w.get('/me/verification').expect(200)).body as VerificationView;
const alertsOf = async (p: Actor) => ((await p.get('/alerts').expect(200)).body as AlertView[]).map((a) => a.key);
const why = { reason: 'A new place' };
const place = { name: 'PointMe office', area: 'Kimironko', directions: 'Second floor', days: [5, 1], opensAt: '09:00', closesAt: '17:00' };

describe('ID checks', () => {
  it('goes from not started to checked, and tells each person', async () => {
    const [staff, w] = [await withRole('admin', 'Checker'), await worker('Asking Worker', false, ['plumbing', 'electrical'])];
    expect(await mine(w)).toMatchObject({ status: 'none', idChecked: false, places: [], request: null });
    const wantedAt = inHours(48);
    expect((await w.post('/me/verification', { wantedAt, wish: 'Remera' }).expect(200)).body).toMatchObject({ status: 'requested', request: { wantedAt, wish: 'Remera', meetAt: null, place: '' } });
    expect(await alertsOf(staff)).toContain('alertCheckAsked');

    const list = (await staff.get('/admin/checks').expect(200)).body as StaffCheckView[]; const row = list.find((x) => x.person.id === w.id)!;
    expect(row).toMatchObject({ status: 'requested', wish: 'Remera', person: { name: 'Asking Worker', phone: w.phone } });
    await staff.post(`/admin/checks/${row.id}/book`, { reason: 'Agreed by phone', meetAt: inHours(50) }).expect(422); // A place is needed.
    const meetAt = inHours(50); pushed.length = 0;
    await db.query('INSERT INTO push_tokens (token, "userId") VALUES ($1, $2)', ['ExponentPushToken[check]', w.id]);
    await staff.post(`/admin/checks/${row.id}/book`, { reason: 'Agreed by phone', meetAt, place: 'Cafe near Remera market' }).expect(204);
    expect(await mine(w)).toMatchObject({ status: 'booked', request: { meetAt, place: 'Cafe near Remera market' } });
    await expect.poll(() => pushed.length).toBe(1);
    expect(JSON.stringify(pushed)).not.toMatch(/Remera|\+250/); // Readable on a locked phone, so no place.

    await staff.post(`/admin/workers/${w.id}/verify`, { reason: 'Seen in person' }).expect(204);
    expect(await mine(w)).toMatchObject({ status: 'none', idChecked: true, request: null }); // The licence is still missing, so they can ask again.
    await staff.post(`/admin/workers/${w.id}/licences/electrical`, { reason: 'Seen in person' }).expect(204);
    expect((await mine(w)).status).toBe('checked');
    expect((await w.post('/me/verification', { wantedAt }).expect(409)).body.code).toBe('ALREADY_CHECKED');
    expect((await db.query('SELECT status FROM id_checks WHERE "userId" = $1', [w.id]))).toEqual([{ status: 'checked' }]);
    expect((await db.query(`SELECT action FROM audit_logs WHERE "targetId" = $1 ORDER BY "createdAt"`, [w.id])).map((x: { action: string }) => x.action)).toEqual(['check.booked', 'worker.verified', 'worker.licence']);
  });

  it('keeps one open request, also when the button is pressed twice, and a new time must be agreed again', async () => {
    const [staff, w] = [await withRole('admin', 'Second Checker'), await worker('Twice Worker', false)];
    const both = await Promise.all([w.post('/me/verification', { wantedAt: inHours(30) }), w.post('/me/verification', { wantedAt: inHours(30) })]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    const [{ id }] = await db.query('SELECT id FROM id_checks WHERE "userId" = $1', [w.id]) as [{ id: string }];
    await staff.post(`/admin/checks/${id}/book`, { reason: 'Agreed by phone', meetAt: inHours(31), place: 'Kacyiru library' }).expect(204);
    await w.post('/me/verification', { wantedAt: inHours(60) }).expect(200);
    expect(await mine(w)).toMatchObject({ status: 'requested', request: { id, meetAt: null, place: '' } });
    await staff.post(`/admin/checks/${id}/book`, { reason: 'Agreed by phone', meetAt: inHours(61), place: 'Kacyiru library' }).expect(204);
    expect(((await w.del('/me/verification').expect(200)).body as VerificationView).status).toBe('none');
    expect(await alertsOf(staff)).toContain('alertCheckDropped');
    await w.del('/me/verification').expect(404); await staff.post(`/admin/checks/${id}/book`, { reason: 'Agreed by phone', meetAt: inHours(61), place: 'Too late' }).expect(404);
    await w.post('/me/verification', { wantedAt: inHours(20) }).expect(200);
    const [next] = await db.query(`SELECT id FROM id_checks WHERE "userId" = $1 AND status = 'requested'`, [w.id]) as [{ id: string }];
    await staff.post(`/admin/checks/${next.id}/cancel`, {}).expect(422); await staff.post(`/admin/checks/${next.id}/cancel`, { reason: 'Nobody free that day' }).expect(204);
    expect(await alertsOf(w)).toContain('alertCheckCancelled');
  });

  it('reminds both once, the day before or two hours before', async () => {
    const [staff, early, late] = [await withRole('admin', 'Reminding'), await worker('Early Worker', false), await worker('Late Worker', false)];
    const book = async (w: Actor, meetIn: string, bookedAgo: string) => { await w.post('/me/verification', { wantedAt: inHours(40) }).expect(200); await db.query(`UPDATE id_checks SET status = 'booked', "staffId" = $2, place = 'Here', "meetAt" = now() + $3::interval, "bookedAt" = now() - $4::interval WHERE "userId" = $1 AND status = 'requested'`, [w.id, staff.id, meetIn, bookedAgo]); };
    await book(early, '19 hours', '30 hours'); await book(late, '5 hours', '1 hour');
    const run = () => app.get(ChecksService).remind();
    expect(await run()).toBe(1); expect(await run()).toBe(0);
    expect(await alertsOf(early)).toContain('alertCheckSoon'); expect(await alertsOf(staff)).toContain('alertCheckSoonStaff'); expect(await alertsOf(late)).not.toContain('alertCheckSoon');
    await db.query(`UPDATE id_checks SET "meetAt" = now() + interval '90 minutes', "bookedAt" = now() - interval '4 hours' WHERE "userId" = $1`, [late.id]);
    expect(await run()).toBe(1); expect(await alertsOf(late)).toContain('alertCheckSoon');
    // Finished meetings are forgotten after a while. Open ones never are.
    await db.query(`UPDATE id_checks SET "updatedAt" = now() - interval '181 days', status = CASE WHEN "userId" = $1 THEN 'checked' ELSE status END WHERE "userId" IN ($1, $2)`, [early.id, late.id]);
    expect(await app.get(ChecksService).forgetOld()).toBe(1); expect(await db.query('SELECT 1 FROM id_checks WHERE "userId" = $1', [late.id])).toHaveLength(1);
  });

  it('shows the places the super admin adds, and hides the ones switched off', async () => {
    const [boss, admin, w] = [await withRole('super', 'Place Boss'), await withRole('admin', 'Place Admin'), await worker('Place Worker', false)];
    await admin.post('/admin/places', place).expect(403);
    await boss.post('/admin/places', { ...place, ...why, closesAt: '08:00' }).expect(422); await boss.post('/admin/places', place).expect(422);
    const saved = (await boss.post('/admin/places', { ...place, ...why }).expect(200)).body as PlaceView;
    expect(saved).toMatchObject({ ...place, days: [1, 5], active: true });
    expect((await mine(w)).places).toEqual([saved]);
    await w.post('/me/verification', { wantedAt: inHours(24), placeId: saved.id }).expect(200);
    const [{ id }] = await db.query('SELECT id FROM id_checks WHERE "userId" = $1', [w.id]) as [{ id: string }];
    await admin.post(`/admin/checks/${id}/book`, { reason: 'Agreed by phone', meetAt: inHours(24), placeId: saved.id }).expect(204);
    expect((await mine(w)).request!.place).toBe('PointMe office, Kimironko, Second floor');
    await boss.post(`/admin/places/${saved.id}`, { ...place, ...why, active: false }).expect(200);
    const after = await mine(w); expect(after.places).toEqual([]); expect(after.request!.place).toContain('PointMe office');
    await w.post('/me/verification', { wantedAt: inHours(24), placeId: saved.id }).expect(404);
  });

  it('refuses people without a session or a worker profile, and times in the past or too far away', async () => {
    await api().get('/v1/me/verification').expect(401);
    const [client, w] = [await login('Only Client'), await worker('Time Worker', false)];
    expect((await client.post('/me/verification', { wantedAt: inHours(24) }).expect(409)).body.code).toBe('WORKER_ONLY');
    for (const wantedAt of [inHours(-1), inHours(31 * 24), 'tomorrow']) await w.post('/me/verification', { wantedAt }).expect(422);
  });

  it('gives the worker their data, removes it with the account, and keeps new alerts away from older apps', async () => {
    const [staff, w] = [await withRole('admin', 'Leaving Staff'), await worker('Leaving Worker', false)];
    await w.post('/me/verification', { wantedAt: inHours(24), wish: 'Gikondo' }).expect(200);
    expect((await w.get('/me/export').expect(200)).body.idChecks).toMatchObject([{ wish: 'Gikondo', status: 'requested' }]);
    expect(JSON.stringify((await as(staff.tokens.accessToken, '4').get('/alerts').expect(200)).body)).not.toContain('alertCheck');
    await w.del('/me').expect(204);
    expect(await db.query('SELECT 1 FROM id_checks WHERE "userId" = $1', [w.id])).toEqual([]);
  });
});
