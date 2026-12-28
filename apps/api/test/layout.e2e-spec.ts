import type { JobView, SearchView } from '@pointme/shared';
import { describe, expect, it } from 'vitest';
import { api, db, login, useServer, worker } from './kit.js';

useServer();
const HERE = { lat: -1.9536, lng: 30.1246 };
const near = (more = '') => `/jobs/nearby?lat=${HERE.lat}&lng=${HERE.lng}&radiusKm=5${more}`;
const post = async (c: Awaited<ReturnType<typeof login>>, title: string, more: object = {}) => (await c.post('/jobs', { category: 'plumbing', title, description: 'Please help', suggestedPrice: 6000, urgency: 'today', area: 'Kisimenti', ...HERE, ...more }).expect(201)).body as JobView;
const find = async (p: Awaited<ReturnType<typeof login>>, q: string) => (await p.get(`/search?${new URLSearchParams({ q, lat: String(HERE.lat), lng: String(HERE.lng) })}`).expect(200)).body as SearchView;

describe('Jobs nearby', () => {
  it('can be narrowed by how soon the help is needed', async () => {
    const [c, w] = [await login('Time Client'), await worker('Time Worker')];
    for (const urgency of ['now', 'today', 'flexible']) await post(c, `Needed ${urgency}`, { urgency });
    const titles = async (when: string) => ((await w.get(near(when && `&when=${when}`)).expect(200)).body as JobView[]).filter((j) => j.client.id === c.id).map((j) => j.title).toSorted();
    expect(await titles('')).toHaveLength(3);
    expect(await titles('now')).toEqual(['Needed now']);
    expect(await titles('today')).toEqual(['Needed now', 'Needed today']);
    expect(await titles('flexible')).toEqual(['Needed flexible']);
    await w.get(near('&when=never')).expect(422);
  });

  it('can be kept for later, and leave the list when they are over', async () => {
    const [c, w, other] = [await login('Keep Client'), await worker('Keep Worker'), await worker('Other Worker')];
    const [one, two] = [await post(c, 'Keep this one'), await post(c, 'Keep that one')];
    for (const j of [one, two, one]) await w.put(`/me/saved-jobs/${j.id}`, {}).expect(204);
    const list = (await w.get('/me/saved-jobs').expect(200)).body as JobView[];
    expect(list.map((j) => [j.id, j.saved]).toSorted()).toEqual([[one.id, true], [two.id, true]].toSorted());
    expect(list[0]).toMatchObject({ exactLocation: false, contactPhone: null });
    expect(((await w.get(near()).expect(200)).body as JobView[]).find((j) => j.id === one.id)?.saved).toBe(true);
    expect((await w.get(`/jobs/${one.id}`).expect(200)).body.saved).toBe(true);
    expect((await other.get(`/jobs/${one.id}`).expect(200)).body.saved).toBe(false);
    expect((await other.get('/me/saved-jobs').expect(200)).body).toEqual([]);
    expect((await c.get(`/jobs/${one.id}`).expect(200)).body).not.toHaveProperty('saved');
    await w.del(`/me/saved-jobs/${two.id}`).expect(204);
    await c.post(`/jobs/${one.id}/cancel`).expect(200);
    expect((await w.get('/me/saved-jobs').expect(200)).body).toEqual([]);
  });

  it('cannot be kept by the client, after they are over, or by someone the client blocked', async () => {
    const [c, w, blocked] = [await login('Own Client'), await worker('Late Worker'), await worker('Blocked Worker')];
    const j = await post(c, 'Not for everyone');
    await c.put(`/me/saved-jobs/${j.id}`, {}).expect(404);
    await blocked.put(`/me/saved-jobs/${j.id}`, {}).expect(204);
    await c.put(`/me/blocked/${blocked.id}`, {}).expect(204);
    expect((await blocked.get('/me/saved-jobs').expect(200)).body).toEqual([]);
    await blocked.put(`/me/saved-jobs/${j.id}`, {}).expect(404);
    await c.post(`/jobs/${j.id}/cancel`).expect(200);
    await w.put(`/me/saved-jobs/${j.id}`, {}).expect(404);
  });

  it('are forgotten when the worker deletes the account', async () => {
    const [c, w] = [await login('Gone Client'), await worker('Gone Worker')];
    await w.put(`/me/saved-jobs/${(await post(c, 'Soon forgotten')).id}`, {}).expect(204);
    expect((await w.get('/me/export').expect(200)).body.savedJobs).toEqual(['Soon forgotten']);
    await w.del('/me').expect(204);
    expect(await db.query('SELECT 1 FROM saved_jobs WHERE "userId" = $1', [w.id])).toHaveLength(0);
  });
});

describe('Search', () => {
  it('finds a service in Kinyarwanda, English and French, and the people who do it', async () => {
    const [c, w] = [await login('Search Client'), await worker('Pipe Person')];
    for (const q of ['plumber', 'amazi', 'plomberie']) {
      const found = await find(c, q);
      expect(found.services, q).toContain('plumbing');
      expect(found.workers.map((x) => x.id), q).toContain(w.id);
    }
  });

  it('finds a person by name with or without accents, never with a phone, email or exact place', async () => {
    const [c, w] = [await login('Name Client'), await worker('Désiré Unusualname')];
    for (const q of ['desire unusual', 'Désiré', 'UNUSUALNAME']) expect((await find(c, q)).workers.map((x) => x.id), q).toEqual([w.id]);
    const [me] = await db.query('SELECT u."loginEmail", p.lat, p.lng FROM users u JOIN worker_profiles p ON p."userId" = u.id WHERE u.id = $1', [w.id]);
    const text = JSON.stringify(await find(c, 'unusualname'));
    expect(text).not.toContain(me.loginEmail); expect(text).not.toContain(w.phone.slice(1)); expect(text).not.toContain(String(me.lat));
  });

  it('leaves out people who are away, suspended, blocked or not allowed to do that work, and oneself', async () => {
    const c = await login('Strict Client');
    const [away, gone, blocked, unchecked, self] = [await worker('Rareword Away'), await worker('Rareword Gone'), await worker('Rareword Blocked'), await worker('Sparky', false, ['electrical']), await worker('Rareword Self')];
    await db.query('UPDATE worker_profiles SET "isAvailable" = false WHERE "userId" = $1', [away.id]);
    await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [gone.id]);
    await c.put(`/me/blocked/${blocked.id}`, {}).expect(204);
    expect((await find(c, 'rareword')).workers.map((x) => x.id)).toEqual([self.id]);
    expect((await find(self, 'rareword self')).workers).toEqual([]);
    expect((await find(c, 'electrician')).workers.map((x) => x.id)).not.toContain(unchecked.id);
  });

  it('treats % and _ as letters, and refuses strangers and empty words', async () => {
    const c = await login('Odd Client');
    for (const q of ['%%', '__', "o'; --"]) expect((await find(c, q)).workers).toEqual([]);
    await c.get('/search?q=a&lat=-1.95&lng=30.12').expect(422);
    await api().get('/v1/search?q=plumber&lat=-1.95&lng=30.12').expect(401);
  });
});
