import { profileStrength, type AlertView, type EndorseInviteView, type MyProfileView, type ProfileView, type PublicProfileView, type StaffEndorsementView } from '@pointme/shared';
import { describe, expect, it } from 'vitest';
import { api, db, finish, login, NOBODY, pushed, useServer, worker, type Actor } from './kit.js';

useServer();

const mine = async (w: Actor) => (await w.get('/me/profile').expect(200)).body as MyProfileView;
const seen = async (viewer: Actor, w: Actor) => (await viewer.get(`/people/${w.id}`).expect(200)).body as ProfileView;
const link = async (w: Actor) => ((await w.post('/me/endorse-link').expect(200)).body as MyProfileView).endorseToken!;
const words = { relation: 'client', skills: ['plumbing'], note: 'Fixed our kitchen quickly and left it clean.' };
const past = { title: 'Plumber', employer: 'A hotel', from: '2019-02', to: '2023-06', description: 'Pipes in forty rooms' };
const staffMember = async (name: string) => { const p = await login(name); await db.query(`UPDATE users SET role = 'admin', "isAdmin" = true WHERE id = $1`, [p.id]); return p; };

describe('A worker profile', () => {
  it('holds words, skills, experience and training, in a sensible order, and everybody signed in can read it', async () => {
    const [w, c] = [await worker('Full Worker'), await login('Reader')];
    await w.put('/me/profile', { about: ' Ten years of pipes. ', talents: ['Fixing pumps', 'Fixing  pumps', 'Tiles'] }).expect(200);
    await w.post('/me/experiences', past).expect(200);
    await w.post('/me/experiences', { ...past, title: 'Own work', employer: '', from: '2015-01', to: null }).expect(200);
    await w.post('/me/certificates', { name: 'Plumbing level 2', school: 'A school', year: 2018 }).expect(200);
    const p = await seen(c, w);
    expect(p).toMatchObject({ about: 'Ten years of pipes.', talents: ['Fixing pumps', 'Tiles'], certificates: [{ name: 'Plumbing level 2', checked: false }] });
    expect(p.experience!.map((e) => [e.title, e.to])).toEqual([['Own work', null], ['Plumber', '2023-06']]); // What goes on comes first.
    const id = p.experience![1]!.id;
    await w.put(`/me/experiences/${id}`, { ...past, title: 'Head plumber' }).expect(200);
    expect((await seen(c, w)).experience![1]!.title).toBe('Head plumber');
    expect(((await w.del(`/me/experiences/${id}`).expect(200)).body as MyProfileView).experience).toHaveLength(1);
  });

  it('refuses contact details, impossible dates, an endless list, and people without a worker profile', async () => {
    const [w, c] = [await worker('Strict Worker'), await login('Only Client')];
    for (const about of ['Call 0788123456', 'Call 078 812 34 56', 'me@example.com', 'See www.example.com']) expect((await w.put('/me/profile', { about, talents: [] }).expect(422)).body.code, about).toBe('CONTACT_IN_TEXT');
    await w.put('/me/profile', { about: 'I worked from 2010 to 2019, 12 000 RWF a day', talents: [] }).expect(200);
    await w.post('/me/experiences', { ...past, from: '2023-07' }).expect(422); // The end is before the start.
    await w.post('/me/experiences', { ...past, from: '2090-01', to: null }).expect(422);
    await w.post('/me/certificates', { name: 'Later', school: 'A school', year: 2090 }).expect(422);
    const many = await Promise.all(Array.from({ length: 12 }, () => w.post('/me/experiences', past)));
    expect(many.filter((r) => r.status === 200)).toHaveLength(10); expect(many.find((r) => r.status === 409)!.body.code).toBe('LIST_FULL');
    expect((await c.get('/me/profile').expect(409)).body.code).toBe('WORKER_ONLY');
    expect(await seen(w, c)).not.toHaveProperty('experience');
  });

  it('gives one next step at a time', () => {
    const empty = { photo: null, languages: [], idVerified: false };
    expect(profileStrength(empty)).toEqual({ percent: 0, next: 'photo' });
    expect(profileStrength({ ...empty, photo: 'x', about: 'Yes', talents: ['a'] })).toEqual({ percent: 43, next: 'experience' });
  });
});

describe('Endorsements', () => {
  it('appear only when the worker agrees, say who was hired here, and change no level, rating or place in search', async () => {
    const [w, hired, stranger, viewer] = [await worker('Praised Worker'), await login('Hired Client'), await login('Old Boss'), await login('Viewer')];
    await finish(hired, w);
    const token = await link(w);
    expect((await hired.get(`/endorse/${token}`).expect(200)).body as EndorseInviteView).toEqual({ name: 'Praised Worker', headline: 'Pipes and taps', skills: ['plumbing', 'painting'], talents: [], own: false, already: false });
    const before = await seen(viewer, w);
    pushed.length = 0;
    await hired.post(`/endorse/${token}`, words).expect(204);
    await stranger.post(`/endorse/${token}`, { ...words, relation: 'boss' }).expect(204);
    expect(((await w.get('/alerts').expect(200)).body as AlertView[]).filter((a) => a.key === 'alertEndorsed')).toHaveLength(2);
    expect((await seen(viewer, w)).endorsements).toEqual([]);
    const waiting = (await mine(w)).endorsements;
    expect(waiting.map((e) => [e.name, e.hired, e.status]).toSorted()).toEqual([['Hired Client', true, 'waiting'], ['Old Boss', false, 'waiting']]);
    for (const e of waiting) await w.post(`/me/endorsements/${e.id}/show`).expect(200);
    const after = await seen(viewer, w);
    expect(after.endorsements).toHaveLength(2);
    expect([after.trustLevel, after.ratingAvg, after.ratingCount, after.jobsCompleted]).toEqual([before.trustLevel, before.ratingAvg, before.ratingCount, before.jobsCompleted]);
    await w.post(`/me/endorsements/${waiting[0]!.id}/hide`).expect(200);
    expect((await seen(viewer, w)).endorsements).toHaveLength(1);
  });

  it('refuses praise for oneself, twice, for skills not on the list, with contact details, and by the dozen', async () => {
    const [w, c] = [await worker('Careful Worker'), await login('Eager Client')];
    const token = await link(w);
    expect((await w.post(`/endorse/${token}`, words).expect(409)).body.code).toBe('OWN_PROFILE');
    const twin = await login('Second Account'); await twin.patch('/me', { contactPhone: w.phone }).expect(200);
    expect((await twin.post(`/endorse/${token}`, words).expect(409)).body.code).toBe('OWN_PROFILE');
    await c.post(`/endorse/${token}`, { ...words, skills: ['cleaning'] }).expect(422);
    expect((await c.post(`/endorse/${token}`, { ...words, note: 'Great, call me on 0788123456' }).expect(422)).body.code).toBe('CONTACT_IN_TEXT');
    const twice = await Promise.all([c.post(`/endorse/${token}`, words), c.post(`/endorse/${token}`, words)]);
    expect(twice.map((r) => r.status).toSorted()).toEqual([204, 409]);
    for (let i = 0; i < 4; i++) await c.post(`/endorse/${await link(await worker(`Other ${i}`))}`, words).expect(204);
    expect((await c.post(`/endorse/${await link(await worker('One Too Many'))}`, words).expect(429)).body.code).toBe('ENDORSE_LIMIT');
  });

  it('closes the old link when a new one is made, and for people who blocked each other', async () => {
    const [w, c] = [await worker('Linked Worker'), await login('Late Client')];
    const old = await link(w); const now = await link(w);
    await c.get(`/endorse/${old}`).expect(404); await c.get(`/endorse/${now}`).expect(200);
    await w.put(`/me/blocked/${c.id}`).expect(204);
    await c.get(`/endorse/${now}`).expect(404); await c.post(`/endorse/${now}`, words).expect(404);
  });

  it('can be reported, and staff remove one for good with a reason', async () => {
    const [staff, w, c, reader] = [await staffMember('Judge'), await worker('Reported Worker'), await login('Rude Client'), await login('Reporter')];
    await c.post(`/endorse/${await link(w)}`, words).expect(204);
    const [e] = (await mine(w)).endorsements;
    await reader.post(`/endorsements/${e!.id}/report`, { details: 'This is not true' }).expect(404); // Not shown yet, so nobody else knows of it.
    await w.post(`/me/endorsements/${e!.id}/show`).expect(200);
    for (let i = 0; i < 2; i++) await reader.post(`/endorsements/${e!.id}/report`, { details: 'This is not true' }).expect(204);
    const open = ((await staff.get('/admin/endorsements').expect(200)).body as StaffEndorsementView[]).filter((x) => x.id === e!.id);
    expect(open).toMatchObject([{ author: { name: 'Rude Client' }, worker: { name: 'Reported Worker' }, reports: [{ name: 'Reporter', details: 'This is not true' }] }]);
    await staff.post(`/admin/endorsements/${e!.id}/remove`).expect(422); // No reason.
    await staff.post(`/admin/endorsements/${e!.id}/remove`, { reason: 'Not a real client' }).expect(204);
    await staff.post(`/admin/endorsements/${e!.id}/keep`, { reason: 'Changed my mind' }).expect(409);
    expect((await seen(reader, w)).endorsements).toEqual([]);
    await w.post(`/me/endorsements/${e!.id}/show`).expect(404); // Nobody brings it back.
    expect((await db.query('SELECT action, data FROM audit_logs WHERE "targetId" = $1', [e!.id]))).toEqual([{ action: 'endorsement.removed', data: { note: 'Not a real client' } }]);
  });
});

describe('The public page', () => {
  it('is closed until the worker opens it, shows nothing private, and closes at once', async () => {
    const w = await worker('Open Worker');
    await api().get('/v1/public/workers/nothing').expect(404);
    await w.patch('/me', { area: 'Kimironko 0788123456' }).expect(200);
    await w.put('/me/profile', { about: 'Pipes', talents: [] }).expect(200);
    await db.query(`UPDATE worker_profiles SET about = 'Pipes, call 0788123456' WHERE "userId" = $1`, [w.id]); // As if from before the rule.
    const { publicSlug: slug } = (await w.put('/me/public', { on: true }).expect(200)).body as MyProfileView;
    const res = await api().get(`/v1/public/workers/${slug}`).expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body as PublicProfileView).toMatchObject({ name: 'Open Worker', about: 'Pipes, call …', skills: ['plumbing', 'painting'], hasPhoto: false });
    expect(JSON.stringify(res.body)).not.toMatch(/0788123456|\+250|@|"lat"|"lng"|30\.12|contactPhone/);
    expect(JSON.stringify(res.body)).not.toContain(w.id);
    await api().get(`/v1/public/workers/${slug}/photo`).expect(404);
    expect(((await w.put('/me/public', { on: false }).expect(200)).body as MyProfileView).publicSlug).toBeNull();
    await api().get(`/v1/public/workers/${slug}`).expect(404);
    expect(((await w.put('/me/public', { on: true }).expect(200)).body as MyProfileView).publicSlug).toBe(slug); // The same address comes back.
    await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [w.id]);
    await api().get(`/v1/public/workers/${slug}`).expect(404);
  });
});

describe('Training, export and deletion', () => {
  it('marks a certificate only when staff saw it, and puts everything in the export and takes it away', async () => {
    const [staff, w, c] = [await staffMember('Paper Checker'), await worker('Leaving Worker'), await login('Kind Client')];
    const [cert] = ((await w.post('/me/certificates', { name: 'Tiling', school: 'A school', year: 2020 }).expect(200)).body as MyProfileView).certificates;
    await w.post('/me/experiences', past).expect(200);
    await c.post(`/endorse/${await link(w)}`, words).expect(204);
    await staff.post(`/admin/certificates/${NOBODY}/check`, { reason: 'Seen in person' }).expect(404);
    await staff.post(`/admin/certificates/${cert!.id}/check`, { reason: 'Seen in person' }).expect(204);
    expect((await seen(c, w)).certificates).toMatchObject([{ name: 'Tiling', checked: true }]);
    expect((await w.get('/me/export').expect(200)).body).toMatchObject({ profile: { experience: [{ title: 'Plumber' }], certificates: [{ name: 'Tiling' }], endorsements: [{ note: words.note }] } });
    expect((await c.get('/me/export').expect(200)).body).toMatchObject({ endorsementsWritten: [{ note: words.note }] });
    await w.del('/me').expect(204);
    for (const t of ['experiences', 'certificates']) expect(await db.query(`SELECT 1 FROM ${t} WHERE "userId" = $1`, [w.id]), t).toEqual([]);
    expect(await db.query('SELECT 1 FROM endorsements WHERE "workerId" = $1', [w.id])).toEqual([]);
  });
});
