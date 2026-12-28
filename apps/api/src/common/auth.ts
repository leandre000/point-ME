import { CanActivate, createParamDecorator, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { atLeast, RECENT_SIGN_IN_MINUTES, STAFF_OPEN_HOURS, type Role } from '@pointme/shared';
import { MoreThan, Repository } from 'typeorm';
import { RefreshToken, User } from '../db/entities.js';
import { AppError } from './http.js';
import { roleOf } from './roles.js';

export const Public = () => SetMetadata('public', true);
/** Works signed out too. The person is known when they are signed in. */
export const Open = () => SetMetadata('open', true);
/** Staff routes: this role or a higher one. On a method it replaces the one on its controller. */
export const Needs = (role: Role) => SetMetadata('role', role);
/** What people do for themselves: jobs, offers, a work profile. Staff accounts only do staff work, so they are refused. */
export const MembersOnly = () => SetMetadata('member', true);
/** For something dangerous: the person must have signed in a moment ago, not only have an open session. */
export const Fresh = () => SetMetadata('fresh', true);
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest<Request & { user: User }>().user);

/** Which sign-in this request belongs to. Empty for a token from before sessions had one, which lasts 15 minutes at most. */
export const SessionId = createParamDecorator((_: unknown, ctx: ExecutionContext): string | null => ctx.switchToHttp().getRequest<Request & { sessionId: string | null }>().sessionId);

/** Global guard: every route is private unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(RefreshToken) private readonly sessions: Repository<RefreshToken>) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const meta = <T = boolean>(key: string) => this.reflector.getAllAndOverride<T | undefined>(key, [ctx.getHandler(), ctx.getClass()]);
    if (meta('public')) return true;
    const req = ctx.switchToHttp().getRequest<Request & { user: User; sessionId: string | null }>();
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    if (meta('open') && !token) return true;
    if (!token) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');
    try { ({ user: req.user, sessionId: req.sessionId } = await this.authenticate(token)); }
    // A suspended person may still ask for help, as a visitor.
    catch (e) { if (meta('open') && e instanceof AppError && e.code === 'SUSPENDED') return true; throw e; }
    const role = meta<Role>('role');
    if (role && !atLeast(roleOf(req.user), role)) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
    // A super admin opens the staff pages with a password, also after Google or a code by email.
    if (role && roleOf(req.user) === 'super' && !(req.sessionId && await this.sessions.existsBy({ familyId: req.sessionId, userId: req.user.id, staffAt: MoreThan(new Date(Date.now() - STAFF_OPEN_HOURS * 3_600_000)) }))) throw new AppError(403, 'STAFF_LOCKED', 'Open the staff pages with your password first.');
    if (meta('member') && roleOf(req.user) !== 'member') throw new AppError(403, 'STAFF_ACCOUNT', 'Staff accounts cannot do this. Use another account for your own jobs.');
    if (meta('fresh') && !(req.sessionId && await this.sessions.existsBy({ familyId: req.sessionId, userId: req.user.id, signedInAt: MoreThan(new Date(Date.now() - RECENT_SIGN_IN_MINUTES * 60_000)) }))) throw new AppError(403, 'SIGN_IN_AGAIN', 'Sign in again to do this.');
    return true;
  }

  async authenticate(token: string): Promise<{ user: User; sessionId: string | null }> {
    let sub: string, sid: string | undefined;
    try { ({ sub, sid } = await this.jwt.verifyAsync<{ sub: string; sid?: string }>(token)); } catch { throw new AppError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.'); }
    if (typeof sub !== 'string' || !sub) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.'); // An empty id would match the first account.
    const user = await this.users.findOne({ where: { id: sub }, relations: { worker: true } });
    if (!user || user.deletedAt) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');
    if (user.suspendedAt) throw new AppError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
    // Signing out a lost phone must work at once, not when its token runs out.
    if (sid && !await this.sessions.existsBy({ familyId: sid, userId: sub })) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.');
    return { user, sessionId: sid ?? null };
  }
}

/** The number other people may call: the one the person typed, or the one proven by SMS in an earlier version. */
export const callable = (user: Pick<User, 'phone' | 'contactPhone'>): string | null => user.contactPhone ?? user.phone;
/** The two matched people must be able to call each other, so posting and working need a number. Nobody checks that it is theirs. */
export function needsContact(user: User): string {
  const number = callable(user);
  if (!number) throw new AppError(409, 'CONTACT_REQUIRED', 'Add a phone number first, so the other person can call you.');
  return number;
}
