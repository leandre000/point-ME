import { Controller, Get, Header, HttpCode, Injectable, Post, Query, Redirect, Req } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { googleFinishSchema, googleStartSchema, refreshSchema, requestOtpSchema, verifyOtpSchema, type Contact, type Locale, type Tokens } from '@pointme/shared';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { IsNull, Repository } from 'typeorm';
import { CurrentUser, Public } from '../common/auth.js';
import { AppError, visitor, ZBody, ZQuery } from '../common/http.js';
import { config, webUrl } from '../config.js';
import { GoogleCode, OtpCode, RefreshToken, User } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { EmailService, GoogleService, SmsService } from '../integrations/integrations.js';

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
  constructor(private readonly jwt: JwtService, private readonly sms: SmsService, private readonly mail: EmailService, private readonly budget: EmailBudget, private readonly google: GoogleService, @InjectRepository(OtpCode) private readonly otps: Repository<OtpCode>, @InjectRepository(GoogleCode) private readonly googles: Repository<GoogleCode>, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(RefreshToken) private readonly refresh: Repository<RefreshToken>) {}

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

  private async useCode(to: string, code: string, addTo?: string): Promise<void> {
    // Count the attempt first, atomically, so parallel guesses cannot beat the limit.
    const counted = await this.otps.createQueryBuilder().update().set({ attempts: () => '"attempts" + 1' }).where('phone = :to AND attempts < 5 AND "expiresAt" > now()', { to }).execute();
    const row = counted.affected ? await this.otps.findOneBy({ phone: to }) : null;
    if (!row || !timingSafeEqual(Buffer.from(codeHash(to, code, addTo)), Buffer.from(row.codeHash))) throw wrongCode();
    const used = await this.otps.delete({ phone: to, codeHash: row.codeHash });
    if (!used.affected) throw wrongCode();
  }

  async verifyOtp(c: Contact, code: string): Promise<Tokens> {
    if (c.phone !== undefined) phoneIsOn();
    const to = c.phone ?? c.email;
    await this.useCode(to, code);
    await this.users.createQueryBuilder().insert().values(c.phone !== undefined ? { phone: to } : { loginEmail: to, email: to }).orIgnore().execute();
    return this.enter(await this.users.findOneByOrFail(c.phone !== undefined ? { phone: to } : { loginEmail: to }));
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

  async googleSignIn(b: { code: string; verifier: string }): Promise<Tokens> {
    const g = await this.collect(b);
    const known = await this.users.findOneBy({ googleId: g.googleId });
    if (known) return this.enter(known);
    const loginEmail = g.ownsEmail ? g.email : null;
    // The same mailbox, proven both ways, is the same person. An address only typed for receipts never counts.
    if (loginEmail) await this.users.update({ loginEmail, googleId: IsNull() }, { googleId: g.googleId });
    if (!await this.users.existsBy({ googleId: g.googleId })) await this.users.createQueryBuilder().insert().values({ googleId: g.googleId, loginEmail, email: g.email, name: g.name }).orIgnore().execute();
    const user = await this.users.findOneBy({ googleId: g.googleId });
    if (!user) throw taken(); // The address belongs to an account with a different Google account.
    return this.enter(user);
  }
  async addGoogle(user: User, b: { code: string; verifier: string }): Promise<void> {
    const g = await this.collect(b);
    try { await this.users.update(user.id, { googleId: g.googleId }); } catch (e) { throw clash(e) ? taken() : e; }
    if (g.ownsEmail && g.email && !user.loginEmail && !await this.users.existsBy({ loginEmail: g.email })) await this.users.update({ id: user.id, loginEmail: IsNull() }, { loginEmail: g.email, ...(user.email ? {} : { email: g.email }) }).catch(() => undefined);
  }

  private async enter(user: User): Promise<Tokens> {
    if (user.suspendedAt) throw new AppError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
    return this.issue(user.id, randomUUID());
  }

  private async issue(userId: string, familyId: string): Promise<Tokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.refresh.insert({ tokenHash: hash(refreshToken), familyId, userId, expiresAt: new Date(Date.now() + 30 * 24 * 60 * MIN), usedAt: null });
    return { accessToken: await this.jwt.signAsync({ sub: userId }), refreshToken };
  }

  /** Each refresh token works once. Reusing one means it leaked, so the whole session family is revoked. */
  async rotate(token: string): Promise<Tokens> {
    const tokenHash = hash(token);
    const row = await this.refresh.findOneBy({ tokenHash });
    if (!row || row.expiresAt < new Date()) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.');
    const claimed = await this.refresh.update({ tokenHash, usedAt: IsNull() }, { usedAt: new Date() });
    if (!claimed.affected) { await this.refresh.delete({ familyId: row.familyId }); throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.'); }
    return this.issue(row.userId, row.familyId);
  }

  async logout(token: string): Promise<void> {
    const row = await this.refresh.findOneBy({ tokenHash: hash(token) });
    if (row) await this.refresh.delete({ familyId: row.familyId });
  }
}

@ApiTags('auth') @Public() @Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('otp') @HttpCode(200) @Throttle(TRIES) request(@ZBody(requestOtpSchema) b: Contact & { locale?: Locale }, @Req() req: Request) { return this.auth.requestOtp(b, visitor(req)); }
  @Post('verify') @HttpCode(200) @Throttle(CHECKS) verify(@ZBody(verifyOtpSchema) b: Contact & { code: string }) { return this.auth.verifyOtp(b, b.code); }
  @Get('google/start') @Redirect() @Header('cache-control', 'no-store') @Throttle(CHECKS) async start(@ZQuery(googleStartSchema) q: { challenge: string; to: 'web' | 'app' }) { return { url: await this.auth.googlePage(q) }; }
  @Get('google/callback') @Redirect() @Header('cache-control', 'no-store') @Throttle(CHECKS) async back(@Query() q: Record<string, unknown>) { return { url: await this.auth.googleBack(q) }; }
  @Post('google') @HttpCode(200) @Throttle(CHECKS) google(@ZBody(googleFinishSchema) b: { code: string; verifier: string }) { return this.auth.googleSignIn(b); }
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
}
