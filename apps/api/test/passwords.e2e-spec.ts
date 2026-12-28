import type { Tokens } from '@pointme/shared';
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { TRIES_PER_ACCOUNT, TRIES_PER_VISITOR } from '../src/auth/passwords.js';
import { api, as, codes, db, login, mails, useServer } from './kit.js';

useServer();
const GOOD = 'quiet hens 7', OTHER = 'a wet road home', LONG = 'three brown cows sleep';
let n = 0;
const address = (name: string) => `${name.replace(/\W/g, '').toLowerCase()}${++n}@example.com`;
const code = async (email: string) => { await db.query('DELETE FROM otp_codes WHERE phone = $1', [email]); await api().post('/v1/auth/otp').send({ email }).expect(200); return codes.get(email)!; };
const set = async (email: string, password: string) => api().post('/v1/auth/password/set').send({ email, password, code: await code(email) });
const enter = (email: string, password: string, from?: string) => { const r = api().post('/v1/auth/password').send({ email, password }); return from ? r.set('x-forwarded-for', from) : r; };
/** With an open session, a name, and no messages from joining left. */
const member = async (name: string, password = GOOD) => { const email = address(name); const { body } = await set(email, password).then((r) => { expect(r.status).toBe(200); return r; }); const me = as((body as Tokens).accessToken); const { body: p } = await me.patch('/me', { name }).expect(200); return { ...me, id: p.id as string, email, tokens: body as Tokens }; };
const told = (email: string) => mails.filter((m) => m.to === email);
const settle = () => new Promise((r) => setTimeout(r, 150));

describe('signing in with a password', () => {
  it('opens an account only after the code, and then with email and password', async () => {
    const email = address('joiner');
    await api().post('/v1/auth/password/set').send({ email, password: GOOD, code: '000000' }).expect(401);
    expect(await db.query('SELECT 1 FROM users WHERE "loginEmail" = $1', [email])).toHaveLength(0);
    const { body } = await set(email, GOOD); expect((await as((body as Tokens).accessToken).get('/me').expect(200)).body).toMatchObject({ loginEmail: email, hasPassword: true, role: 'member' });
    await as(((await enter(email.toUpperCase(), GOOD).expect(200)).body as Tokens).accessToken).get('/me').expect(200);
    await enter(email, `${GOOD} `).expect(401);
  });
  it('keeps only an Argon2id hash, and never shows it', async () => {
    const me = await member('Hashed Person');
    const [row] = await db.query('SELECT hash FROM passwords WHERE "userId" = $1', [me.id]); expect(row.hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    for (const path of ['/me', '/me/export', '/me/sessions']) expect(JSON.stringify((await me.get(path).expect(200)).body), path).not.toMatch(/argon2|quiet hens/);
  });
  it('refuses short, common and personal passwords before it uses up the code', async () => {
    const email = address('mukamana'); const right = await code(email);
    for (const [password, why] of [['short one', 'PASSWORD_SHORT'], ['password2026', 'PASSWORD_COMMON'], ['Mukamana1990', 'PASSWORD_COMMON']] as const) expect((await api().post('/v1/auth/password/set').send({ email, password, code: right }).expect(422)).body.code).toBe(why);
    await api().post('/v1/auth/password/set').send({ email, password: 'x'.repeat(201), code: right }).expect(422);
    await api().post('/v1/auth/password/set').send({ email, password: 'ibirayi n’ibishyimbo '.repeat(9), code: right }).expect(200);
  });
  it('answers the same for a wrong password, no password and no account', async () => {
    const [has, codeOnly] = [await member('Has One'), await login('Code Only')];
    const answers = await Promise.all([has.email, codeOnly.email, address('nobody')].map((email) => enter(email, 'not the right one').then((r) => ({ status: r.status, body: { ...r.body, requestId: '' } }))));
    expect(answers[0]!.status).toBe(401); expect(answers[0]!.body.code).toBe('PASSWORD_WRONG'); expect(answers[1]).toEqual(answers[0]); expect(answers[2]).toEqual(answers[0]);
    // Asking for a code also says nothing.
    const asked = await Promise.all([has.email, address('nobody')].map(async (email) => { await db.query('DELETE FROM otp_codes WHERE phone = $1', [email]); return (await api().post('/v1/auth/otp').send({ email }).expect(200)).body; })); expect(asked[0]).toEqual(asked[1]);
  });
  it('stops guessing on one account, also for the right password and also when there is no account, but a code still works', async () => {
    const me = await member('Guessed At'); const ghost = address('ghost');
    for (const email of [me.email, ghost]) {
      const tries = await Promise.all(Array.from({ length: TRIES_PER_ACCOUNT + 5 }, (_, i) => enter(email, `wrong guess ${i}`)));
      expect(tries.filter((r) => r.status === 401)).toHaveLength(TRIES_PER_ACCOUNT); expect(tries.filter((r) => r.body.code === 'PASSWORD_TRIES')).toHaveLength(5);
    }
    expect((await enter(me.email, GOOD).expect(429)).body.code).toBe('PASSWORD_TRIES');
    await api().post('/v1/auth/verify').send({ email: me.email, code: await code(me.email) }).expect(200);
    await db.query(`UPDATE password_tries SET "until" = now() - interval '1 second'`); await enter(me.email, GOOD).expect(200);
  });
  it('stops one visitor who tries many accounts', async () => {
    await db.query('DELETE FROM password_tries');
    const tries = await Promise.all(Array.from({ length: TRIES_PER_VISITOR + 1 }, (_, i) => enter(`many${i}@example.com`, 'one guess each'))); expect(tries.filter((r) => r.status === 429)).toHaveLength(1);
    await db.query('DELETE FROM password_tries');
  });
  it('signs out every other device and sends an email when a forgotten password is replaced', async () => {
    const me = await member('Forgetful'); const before = told(me.email).length;
    const { body } = await set(me.email, OTHER); await me.get('/me').expect(401); await api().post('/v1/auth/refresh').send({ refreshToken: me.tokens.refreshToken }).expect(401);
    await as((body as Tokens).accessToken).get('/me').expect(200); await enter(me.email, GOOD).expect(401); await enter(me.email, OTHER).expect(200);
    await settle(); const sent = told(me.email).slice(before); expect(sent).toHaveLength(1); expect(sent[0]!.text).not.toContain(OTHER);
  });
  it('lets someone who always used a code add a password, only with a code made for that', async () => {
    const email = address('coder'); const { body } = await api().post('/v1/auth/verify').send({ email, code: await code(email) }).expect(200); const me = as((body as Tokens).accessToken); await me.patch('/me', { name: 'Coder' }).expect(200);
    expect((await me.get('/me')).body.hasPassword).toBe(false);
    await me.post('/me/password', { password: GOOD, code: await code(email) }).expect(401); // A code to sign in.
    await db.query('DELETE FROM otp_codes WHERE phone = $1', [email]); await me.post('/me/contact', { email }).expect(200);
    await me.post('/me/password', { password: GOOD, code: codes.get(email) }).expect(204); await enter(email, GOOD).expect(200); await me.get('/me').expect(200);
    await api().post('/v1/me/password').send({ password: GOOD, code: '123456' }).expect(401);
  });
  it('does not open a suspended account, and says why only to someone who knows the password', async () => {
    const me = await member('Suspended'); await db.query('UPDATE users SET "suspendedAt" = now() WHERE id = $1', [me.id]);
    await enter(me.email, 'some other one').expect(401); await enter(me.email, GOOD).expect(403);
    expect((await set(me.email, OTHER)).status).toBe(403); await db.query('UPDATE users SET "suspendedAt" = NULL WHERE id = $1', [me.id]); await enter(me.email, GOOD).expect(200);
  });
  it('goes with the account', async () => {
    const me = await member('Leaving'); await me.del('/me').expect(204);
    expect(await db.query('SELECT 1 FROM passwords WHERE "userId" = $1', [me.id])).toHaveLength(0); await enter(me.email, GOOD).expect(401);
  });
});

describe('the door of the staff pages', () => {
  const boss = async (password = LONG) => { const p = await member('Top Boss', password); await db.query(`UPDATE users SET role = 'super', "isAdmin" = true WHERE id = $1`, [p.id]); return p; };
  const door = async (p: Awaited<ReturnType<typeof member>>, b: object = {}) => p.post('/me/staff-door', { password: LONG, ...b });
  const again = async (email: string) => as(((await api().post('/v1/auth/verify').send({ email, code: await code(email) }).expect(200)).body as Tokens).accessToken);

  it('stays shut for a super admin until the password, and a code on a new device', async () => {
    const p = await boss(); expect((await p.get('/admin/stats').expect(403)).body.code).toBe('STAFF_LOCKED'); expect((await p.get('/me/staff-door').expect(200)).body).toEqual({ open: false, hasPassword: true, email: p.email });
    expect((await door(p, { password: 'not this one at all' })).body.code).toBe('PASSWORD_WRONG');
    await db.query('DELETE FROM otp_codes WHERE phone = $1', [p.email]); expect((await door(p)).body).toEqual({ needsCode: true }); await p.get('/admin/stats').expect(403);
    const right = codes.get(p.email)!; expect((await door(p, { code: right === '111111' ? '222222' : '111111' })).status).toBe(401);
    // The code for the door signs nobody in.
    await api().post('/v1/auth/verify').send({ email: p.email, code: right }).expect(401);
    const { body } = await door(p, { code: right }); expect(body.needsCode).toBe(false); expect(body.device).toMatch(/^[\w-]{43}$/); await p.get('/admin/stats').expect(200);
    await settle(); expect(told(p.email).some((m) => /super admin|umuyobozi mukuru/.test(m.text))).toBe(true);
    expect(await db.query(`SELECT 1 FROM audit_logs WHERE action = 'staff.device' AND "actorId" = $1`, [p.id])).toHaveLength(1);
    // A new sign-in on the same device: the password, and no code. Somebody else's device does not count.
    const next = await again(p.email); await next.get('/admin/stats').expect(403);
    expect((await next.post('/me/staff-door', { password: LONG, device: body.device })).body).toEqual({ needsCode: false }); await next.get('/admin/stats').expect(200);
    const other = await boss(); await db.query('DELETE FROM otp_codes WHERE phone = $1', [other.email]); expect((await door(other, { device: body.device })).body).toEqual({ needsCode: true });
    // Renewing the session keeps the door open. Eight hours later it is shut.
    const [{ n: open }] = await db.query('SELECT count(*)::int AS n FROM refresh_tokens WHERE "userId" = $1 AND "staffAt" IS NOT NULL', [p.id]); expect(open).toBe(2);
    const renewed = as(((await api().post('/v1/auth/refresh').send({ refreshToken: p.tokens.refreshToken }).expect(200)).body as Tokens).accessToken); await renewed.get('/admin/stats').expect(200);
    await db.query(`UPDATE refresh_tokens SET "staffAt" = now() - interval '9 hours' WHERE "userId" = $1`, [p.id]); await renewed.get('/admin/stats').expect(403);
  });
  it('wants a long password, and a code made for setting it', async () => {
    const p = await boss(GOOD); expect((await p.get('/me/staff-door').expect(200)).body.hasPassword).toBe(false); expect((await door(p, { password: GOOD })).body.code).toBe('STAFF_PASSWORD_NEEDED');
    await db.query('DELETE FROM otp_codes WHERE phone = $1', [p.email]); await p.post('/me/contact', { email: p.email }).expect(200); const right = codes.get(p.email);
    expect((await p.post('/me/password', { password: 'thirteen char', code: right }).expect(422)).body.code).toBe('PASSWORD_SHORT_STAFF'); await p.post('/me/password', { password: LONG, code: right }).expect(204); expect((await p.get('/me/staff-door').expect(200)).body.hasPassword).toBe(true);
  });
  it('chooses a first password at the door with one code, and signs every other device out when it replaces one', async () => {
    const email = address('firstboss'); const p = { ...as(((await api().post('/v1/auth/verify').send({ email, code: await code(email) }).expect(200)).body as Tokens).accessToken) }; const { body: { id } } = await p.patch('/me', { name: 'First Boss' }).expect(200); await db.query(`UPDATE users SET role = 'super', "isAdmin" = true WHERE id = $1`, [id]);
    expect((await p.get('/me/staff-door')).body.hasPassword).toBe(false); await db.query('DELETE FROM otp_codes WHERE phone = $1', [email]);
    expect((await p.post('/me/staff-door', { password: GOOD, set: true })).body.code).toBe('PASSWORD_SHORT_STAFF');
    expect((await p.post('/me/staff-door', { password: LONG, set: true })).body).toEqual({ needsCode: true }); expect((await p.get('/me/staff-door')).body.hasPassword).toBe(false);
    await p.post('/me/staff-door', { password: LONG, set: true, code: codes.get(email) }).expect(200); await p.get('/admin/stats').expect(200);
    const other = await again(email); await db.query('DELETE FROM otp_codes WHERE phone = $1', [email]); await other.post('/me/staff-door', { password: 'five black goats jump', set: true }).expect(200);
    await other.post('/me/staff-door', { password: 'five black goats jump', set: true, code: codes.get(email) }).expect(200); await other.get('/admin/stats').expect(200); await p.get('/me').expect(401); await enter(email, LONG).expect(401);
  });
  it('asks for a new device again after the password changed, and still wants a recent sign-in for danger', async () => {
    const p = await boss(); await db.query('DELETE FROM otp_codes WHERE phone = $1', [p.email]); await door(p); const { body } = await door(p, { code: codes.get(p.email) });
    await db.query(`UPDATE refresh_tokens SET "signedInAt" = now() - interval '31 minutes' WHERE "userId" = $1`, [p.id]);
    expect((await p.post(`/admin/people/${p.id}/role`, { role: 'member', reason: 'Because of a test' }).expect(403)).body.code).toBe('SIGN_IN_AGAIN');
    const { body: t } = await set(p.email, 'five black goats jump'); const next = as((t as Tokens).accessToken); await next.get('/admin/stats').expect(403);
    await db.query('DELETE FROM otp_codes WHERE phone = $1', [p.email]); expect((await next.post('/me/staff-door', { password: 'five black goats jump', device: body.device })).body).toEqual({ needsCode: true });
  });
  it('is only for the super admin, and has the same limit on guesses', async () => {
    const m = await member('Plain Member'); for (const role of ['member', 'support', 'admin']) { await db.query('UPDATE users SET role = $2, "isAdmin" = $3 WHERE id = $1', [m.id, role, role === 'admin']); await m.get('/me/staff-door').expect(403); expect((await door(m)).status, role).toBe(403); } await api().get('/v1/me/staff-door').expect(401);
    const p = await boss(); const tries = await Promise.all(Array.from({ length: TRIES_PER_ACCOUNT + 2 }, () => door(p, { password: randomBytes(9).toString('hex') }))); expect(tries.filter((r) => r.status === 429).length).toBe(2);
  });
});
