import { Controller, Delete, Get, Header, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Query, Redirect, Req } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { googleFinishSchema, googleStartSchema, myPasswordSchema, passwordProblem, passwordSetSchema, passwordSignInSchema, refreshSchema, requestOtpSchema, SUPER_PASSWORD_MIN, t, verifyOtpSchema, type Contact, type Locale, type MyPassword, type PasswordSet, type PasswordSignIn, type SessionView, type Tokens } from '@pointme/shared';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { In, IsNull, MoreThan, Repository } from 'typeorm';
import { CurrentUser, Public, SessionId } from '../common/auth.js';
import { deviceName } from '../common/device.js';
import { AppError, visitor, ZBody, ZQuery } from '../common/http.js';
import { asRole, isNamedSuperAdmin, roleOf } from '../common/roles.js';
import { config, webUrl } from '../config.js';
import { AuditLog, GoogleCode, OtpCode, PushToken, RefreshToken, StaffDevice, User } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { EmailService, GoogleService, SmsService } from '../integrations/integrations.js';
import { RealtimeGateway } from '../realtime/realtime.js';
import { PasswordService } from './passwords.js';

const MIN = 60_000;
const TRIES = { default: { limit: 30, ttl: 10 * MIN } }, CHECKS = { default: { limit: 60, ttl: 10 * MIN } };
const hash = (v: string) => createHmac('sha256', config().OTP_PEPPER).update(v).digest('hex');
const codeHash = (to: string, code: string, addTo?: string) => hash(addTo ? `add:${addTo}:${to}:${code}` : `${to}:${code}`);

const wrongCode = () => new AppError(401, 'OTP_INVALID', 'That code is wrong or has expired.');
const taken = () => new AppError(409, 'CONTACT_TAKEN', 'Another PointMe account already uses this. Sign out, then sign in with it.');
/** Sign-in by phone is switched off by choice (D33). A code that is still waiting must not open an account either. */
const phoneIsOn = () => { if (config().SMS_PROVIDER === 'off') throw new AppError(503, 'SMS_OFF', 'Sign in with your email address or Google.'); };
const clash = (e: unknown) => (e as { code?: string } | null)?.code === '23505'; // Two people claimed the same thing at once.

@Injectable()
export class AuthService {
  constructor(private readonly passwords: PasswordService, private readonly jwt: JwtService, private readonly sms: SmsService, private readonly mail: EmailService, private readonly budget: EmailBudget, private readonly google: GoogleService, private readonly live: RealtimeGateway, @InjectRepository(PushToken) private readonly pushes: Repository<PushToken>, @InjectRepository(OtpCode) private readonly otps: Repository<OtpCode>, @InjectRepository(GoogleCode) private readonly googles: Repository<GoogleCode>, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(RefreshToken) private readonly refresh: Repository<RefreshToken>) {}

  /** With a user, the code only adds the contact to that account. It cannot sign anyone in, and a sign-in code cannot add. */
  async requestOtp(c: Contact & { locale?: Locale }, from: string, addTo?: string): Promise<{ sent: true }> {
    if (c.phone !== undefined) phoneIsOn(); else this.mail.check(c.email);
    const to = c.phone ?? c.email;
    const last = await this.otps.findOneBy({ phone: to });
    if (last && Date.now() - last.sentAt.getTime() < MIN) throw new AppError(429, 'OTP_TOO_SOON', 'A code was just sent. Wait one minute before asking for another.');
    if (c.email !== undefined && !this.mail.isTest(to)) await this.budget.take(to, from);
    const random = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const code = c.phone !== undefined ? this.sms.code(to, random) : this.mail.code(to, random);
    await this.otps.save({ phone: to, codeHash: codeHash(to, code, addTo), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + 5 * MIN) });
    try {
      if (c.phone !== undefined) await this.sms.send(to, `${code} is your PointMe code. It expires in 5 minutes. Never share it.`); else await this.mail.sendCode(to, code, c.locale ?? 'en');
    } catch (e) { await this.otps.delete({ phone: to }); throw e; } // Nothing arrived, so the one-minute wait does not apply.
    return { sent: true };
  }

  async useCode(to: string, code: string, addTo?: string): Promise<void> {
    // Count the attempt first, atomically, so parallel guesses cannot beat the limit.
    const counted = await this.otps.createQueryBuilder().update().set({ attempts: () => '"attempts" + 1' }).where('phone = :to AND attempts < 5 AND "expiresAt" > now()', { to }).execute();
    const row = counted.affected ? await this.otps.findOneBy({ phone: to }) : null;
    if (!row || !timingSafeEqual(Buffer.from(codeHash(to, code, addTo)), Buffer.from(row.codeHash))) throw wrongCode();
    const used = await this.otps.delete({ phone: to, codeHash: row.codeHash });
    if (!used.affected) throw wrongCode();
  }

  async verifyOtp(c: Contact, code: string, device: string): Promise<Tokens> {
    if (c.phone !== undefined) phoneIsOn();
    const to = c.phone ?? c.email;
    await this.useCode(to, code);
    await this.users.createQueryBuilder().insert().values(c.phone !== undefined ? { phone: to } : { loginEmail: to, email: to }).orIgnore().execute();
    return this.enter(await this.users.findOneByOrFail(c.phone !== undefined ? { phone: to } : { loginEmail: to }), device);
  }

  // Passwords. The code by email always proves the address first, so nobody can put a password on somebody else's account.

  /** The same answer for a wrong password, an address without an account and an account without a password. */
  async passwordSignIn(b: PasswordSignIn, from: string, device: string): Promise<Tokens> {
    await this.passwords.countTry(b.email, from);
    const user = await this.users.findOneBy({ loginEmail: b.email });
    if (!await this.passwords.matches(user?.id ?? null, b.password) || !user) throw new AppError(401, 'PASSWORD_WRONG', 'The email address or the password is not right.');
    await this.passwords.forgive(b.email, from);
    return this.enter(user, device);
  }
  /** Joining, and a new password for someone who forgot it. What the person learns about an existing account, they learn after proving the address. */
  async passwordSet(b: PasswordSet, device: string): Promise<Tokens> {
    this.goodPassword(b.password, { email: b.email });
    await this.useCode(b.email, b.code);
    await this.users.createQueryBuilder().insert().values({ loginEmail: b.email, email: b.email }).orIgnore().execute();
    const user = await this.users.findOneByOrFail({ loginEmail: b.email });
    if (user.suspendedAt) return this.enter(user, device); // Refuses.
    await this.keepPassword(user, b.password, null);
    return this.enter(user, device);
  }
  /** From Settings. A super admin needs a longer one, which opens the staff pages. */
  async myPassword(user: User, b: MyPassword, sessionId: string | null): Promise<void> {
    if (!user.loginEmail) throw new AppError(409, 'ACCOUNT_STATE', 'Add your email address first.');
    this.goodPassword(b.password, { email: user.loginEmail, name: user.name, ...(roleOf(user) === 'super' ? { min: SUPER_PASSWORD_MIN } : {}) });
    await this.useCode(user.loginEmail, b.code, user.id);
    await this.keepPassword(user, b.password, sessionId);
  }
  goodPassword(password: string, about: Parameters<typeof passwordProblem>[1]): void {
    const problem = passwordProblem(password, about);
    if (problem) throw new AppError(422, problem, 'Choose another password.');
  }
  /** A changed password ends every other session. The staff pages then ask for the new one, and every device counts as new. */
  async keepPassword(user: User, password: string, sessionId: string | null): Promise<void> {
    const before = await this.passwords.of(user.id);
    await this.passwords.save(this.users.manager, user.id, password);
    if (before) { await this.signOutOthers(user.id, sessionId); await this.refresh.update({ userId: user.id }, { staffAt: null }); await this.users.manager.delete(StaffDevice, { userId: user.id }); }
    if (before || user.name) void this.tellByEmail(user, 'password');
  }
  /** Something about the account changed. A mail that fails never stops the person. */
  async tellByEmail(user: User, what: 'password' | 'device', device = ''): Promise<void> {
    if (!user.loginEmail || this.mail.isTest(user.loginEmail)) return;
    const when = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Kigali', dateStyle: 'medium', timeStyle: 'short' });
    const [subject, text] = what === 'password' ? ['mailPasswordSubject', 'mailPasswordText'] as const : ['mailDeviceSubject', 'mailDeviceText'] as const;
    try { await this.budget.count(); await this.mail.send(user.loginEmail, t(user.locale, subject), `${t(user.locale, text, { when, device: device || '?', url: `${webUrl()}/login` })}\n\nPointMe`); } catch { /* The change itself is done. */ }
  }

  /** Adds a proven phone number or email address to the account, or replaces the one it had. */
  async addContact(user: User, c: Contact, code: string): Promise<void> {
    if (c.phone !== undefined) phoneIsOn();
    const to = c.phone ?? c.email;
    await this.useCode(to, code, user.id);
    // Only someone who proved the contact is theirs learns that another account has it.
    try { await this.users.update(user.id, c.phone !== undefined ? { phone: to } : { loginEmail: to, ...(user.email ? {} : { email: to }) }); } catch (e) { throw clash(e) ? taken() : e; }
  }

  // Google. The caller keeps a verifier, Google's answer waits here under a one-time code, and only the verifier's owner can collect it.
  private get stateKey() { return { secret: hash('google-state') }; } // Its own key, so this can never pass as a session.
  async googlePage(b: { challenge: string; to: 'web' | 'app' }): Promise<string> { return this.google.page(await this.jwt.signAsync(b, { ...this.stateKey, expiresIn: '10m' })); }
  async googleBack(q: Record<string, unknown>): Promise<string> {
    let state: { challenge: string; to: 'web' | 'app' };
    try { state = await this.jwt.verifyAsync(String(q['state']), this.stateKey); } catch { return `${webUrl()}/login?error=GOOGLE_FAILED`; }
    const home = state.to === 'app' ? 'pointme://google' : `${webUrl()}/login/google/done`;
    if (q['error'] === 'access_denied') return `${home}?error=GOOGLE_CANCELLED`; // They pressed Cancel. Nothing went wrong.
    const who = typeof q['code'] === 'string' ? await this.google.identity(q['code']) : null;
    if (!who) return `${home}?error=GOOGLE_FAILED`;
    const code = randomBytes(32).toString('base64url');
    await this.googles.insert({ ...who, codeHash: hash(code), challenge: state.challenge, expiresAt: new Date(Date.now() + 2 * MIN) });
    return `${home}?code=${code}`;
  }
  private async collect(b: { code: string; verifier: string }): Promise<GoogleCode> {
    const failed = () => new AppError(401, 'GOOGLE_FAILED', 'Google sign-in did not finish. Please try again.');
    const row = await this.googles.findOneBy({ codeHash: hash(b.code) });
    if (!row || !(await this.googles.delete({ codeHash: row.codeHash })).affected || row.expiresAt < new Date()) throw failed();
    if (createHash('sha256').update(b.verifier).digest('base64url') !== row.challenge) throw failed();
    return row;
  }

  async googleSignIn(b: { code: string; verifier: string }, device: string): Promise<Tokens> {
    const g = await this.collect(b);
    const known = await this.users.findOneBy({ googleId: g.googleId });
    if (known) return this.enter(known, device);
    const loginEmail = g.ownsEmail ? g.email : null;
    // The same mailbox, proven both ways, is the same person. An address only typed for receipts never counts.
    if (loginEmail) await this.users.update({ loginEmail, googleId: IsNull() }, { googleId: g.googleId });
    if (!await this.users.existsBy({ googleId: g.googleId })) await this.users.createQueryBuilder().insert().values({ googleId: g.googleId, loginEmail, email: g.email, name: g.name }).orIgnore().execute();
    const user = await this.users.findOneBy({ googleId: g.googleId });
    if (!user) throw taken(); // The address belongs to an account with a different Google account.
    return this.enter(user, device);
  }
  async addGoogle(user: User, b: { code: string; verifier: string }): Promise<void> {
    const g = await this.collect(b);
    try { await this.users.update(user.id, { googleId: g.googleId }); } catch (e) { throw clash(e) ? taken() : e; }
    if (g.ownsEmail && g.email && !user.loginEmail && !await this.users.existsBy({ loginEmail: g.email })) await this.users.update({ id: user.id, loginEmail: IsNull() }, { loginEmail: g.email, ...(user.email ? {} : { email: g.email }) }).catch(() => undefined);
  }

  private async enter(user: User, device: string): Promise<Tokens> {
    if (user.suspendedAt) throw new AppError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
    // The address was proven a moment ago, here or when it was added. A typed one is never a loginEmail.
    if (isNamedSuperAdmin(user) && user.role !== 'super') await this.users.manager.transaction(async (tx) => {
      await tx.update(User, user.id, asRole('super'));
      await tx.insert(AuditLog, { actorId: user.id, action: 'role.changed', targetId: user.id, data: { note: 'super: named by the server setting' } });
    });
    return this.issue(user.id, randomUUID(), device, new Date());
  }

  private async issue(userId: string, familyId: string, device: string, signedInAt: Date | null, staffAt: Date | null = null): Promise<Tokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.refresh.insert({ tokenHash: hash(refreshToken), familyId, userId, device, signedInAt, staffAt, expiresAt: new Date(Date.now() + 30 * 24 * 60 * MIN), usedAt: null });
    return { accessToken: await this.jwt.signAsync({ sub: userId, sid: familyId }), refreshToken };
  }

  /** Each refresh token works once. Reusing one means it leaked, so the whole session family is revoked. */
  async rotate(token: string): Promise<Tokens> {
    const tokenHash = hash(token);
    const row = await this.refresh.findOneBy({ tokenHash });
    if (!row || row.expiresAt < new Date()) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.');
    const claimed = await this.refresh.update({ tokenHash, usedAt: IsNull() }, { usedAt: new Date() });
    if (!claimed.affected) { await this.refresh.delete({ familyId: row.familyId }); throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.'); }
    return this.issue(row.userId, row.familyId, row.device, row.signedInAt, row.staffAt);
  }

  async logout(token: string): Promise<void> {
    const row = await this.refresh.findOneBy({ tokenHash: hash(token) });
    if (row) await this.end(row.userId, [row.familyId]);
  }

  /** One row for each place where this account is signed in. A session's newest token was made when it was last used. */
  async sessions(userId: string, current: string | null): Promise<SessionView[]> {
    const rows = await this.refresh.find({ where: { userId, usedAt: IsNull(), expiresAt: MoreThan(new Date()) }, order: { createdAt: 'DESC' } });
    return rows.map((r) => ({ id: r.familyId, device: r.device, lastUsed: r.createdAt.toISOString(), current: r.familyId === current }));
  }
  /** Without `only`, every session but the current one ends. Phones from before sessions had a name lose their alerts too, and get them back when the app opens. */
  async signOutOthers(userId: string, current: string | null, only?: string): Promise<void> {
    const all = await this.refresh.find({ where: { userId }, select: { tokenHash: true, familyId: true } });
    const ids = [...new Set(all.map((r) => r.familyId))].filter((id) => only ? id === only : id !== current);
    if (only && !ids.length) throw new AppError(404, 'NOT_FOUND', 'That device is not signed in.');
    await this.end(userId, ids);
    if (!only) await this.pushes.delete({ userId, familyId: IsNull() });
  }
  private async end(userId: string, familyIds: string[]): Promise<void> {
    if (!familyIds.length) return;
    await this.refresh.delete({ userId, familyId: In(familyIds) });
    await this.pushes.delete({ userId, familyId: In(familyIds) });
    for (const id of familyIds) this.live.endSession(id);
  }
}

@ApiTags('auth') @Public() @Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('otp') @HttpCode(200) @Throttle(TRIES) request(@ZBody(requestOtpSchema) b: Contact & { locale?: Locale }, @Req() req: Request) { return this.auth.requestOtp(b, visitor(req)); }
  @Post('verify') @HttpCode(200) @Throttle(CHECKS) verify(@ZBody(verifyOtpSchema) b: Contact & { code: string }, @Req() req: Request) { return this.auth.verifyOtp(b, b.code, deviceName(req.headers)); }
  @Get('google/start') @Redirect() @Header('cache-control', 'no-store') @Throttle(CHECKS) async start(@ZQuery(googleStartSchema) q: { challenge: string; to: 'web' | 'app' }) { return { url: await this.auth.googlePage(q) }; }
  @Get('google/callback') @Redirect() @Header('cache-control', 'no-store') @Throttle(CHECKS) async back(@Query() q: Record<string, unknown>) { return { url: await this.auth.googleBack(q) }; }
  @Post('google') @HttpCode(200) @Throttle(CHECKS) google(@ZBody(googleFinishSchema) b: { code: string; verifier: string }, @Req() req: Request) { return this.auth.googleSignIn(b, deviceName(req.headers)); }
  @Post('password') @HttpCode(200) @Throttle(CHECKS) password(@ZBody(passwordSignInSchema) b: PasswordSignIn, @Req() req: Request) { return this.auth.passwordSignIn(b, visitor(req), deviceName(req.headers)); }
  @Post('password/set') @HttpCode(200) @Throttle(CHECKS) passwordSet(@ZBody(passwordSetSchema) b: PasswordSet, @Req() req: Request) { return this.auth.passwordSet(b, deviceName(req.headers)); }
  @Post('refresh') @HttpCode(200) rotate(@ZBody(refreshSchema) b: { refreshToken: string }) { return this.auth.rotate(b.refreshToken); }
  @Post('logout') @HttpCode(204) logout(@ZBody(refreshSchema) b: { refreshToken: string }) { return this.auth.logout(b.refreshToken); }
}

/** More ways into the account someone is already signed in to. */
@ApiTags('auth') @Controller('me')
export class SignInController {
  constructor(private readonly auth: AuthService) {}
  @Post('contact') @HttpCode(200) @Throttle(TRIES) request(@CurrentUser() u: User, @ZBody(requestOtpSchema) b: Contact & { locale?: Locale }, @Req() req: Request) { return this.auth.requestOtp({ ...b, locale: b.locale ?? u.locale }, visitor(req), u.id); }
  @Post('contact/verify') @HttpCode(204) @Throttle(CHECKS) verify(@CurrentUser() u: User, @ZBody(verifyOtpSchema) b: Contact & { code: string }) { return this.auth.addContact(u, b, b.code); }
  @Post('google') @HttpCode(204) @Throttle(CHECKS) google(@CurrentUser() u: User, @ZBody(googleFinishSchema) b: { code: string; verifier: string }) { return this.auth.addGoogle(u, b); }
  @Post('password') @HttpCode(204) @Throttle(CHECKS) password(@CurrentUser() u: User, @SessionId() sid: string | null, @ZBody(myPasswordSchema) b: MyPassword) { return this.auth.myPassword(u, b, sid); }
  @Get('sessions') sessions(@CurrentUser() u: User, @SessionId() sid: string | null) { return this.auth.sessions(u.id, sid); }
  /** Everywhere but here. */
  @Delete('sessions') @HttpCode(204) endOthers(@CurrentUser() u: User, @SessionId() sid: string | null) { return this.auth.signOutOthers(u.id, sid); }
  @Delete('sessions/:id') @HttpCode(204) endOne(@CurrentUser() u: User, @SessionId() sid: string | null, @Param('id', ParseUUIDPipe) id: string) { return this.auth.signOutOthers(u.id, sid, id); }
}
