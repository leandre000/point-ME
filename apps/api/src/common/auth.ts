import { CanActivate, createParamDecorator, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { RefreshToken, User } from '../db/entities.js';
import { AppError } from './http.js';

export const Public = () => SetMetadata('public', true);
/** Works signed out too. The person is known when they are signed in. */
export const Open = () => SetMetadata('open', true);
export const AdminOnly = () => SetMetadata('admin', true);
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest<Request & { user: User }>().user);

/** Which sign-in this request belongs to. Empty for a token from before sessions had one, which lasts 15 minutes at most. */
export const SessionId = createParamDecorator((_: unknown, ctx: ExecutionContext): string | null => ctx.switchToHttp().getRequest<Request & { sessionId: string | null }>().sessionId);

/** Global guard: every route is private unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(RefreshToken) private readonly sessions: Repository<RefreshToken>) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const meta = (key: string) => this.reflector.getAllAndOverride<boolean>(key, [ctx.getHandler(), ctx.getClass()]);
    if (meta('public')) return true;
    const req = ctx.switchToHttp().getRequest<Request & { user: User; sessionId: string | null }>();
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    if (meta('open') && !token) return true;
    if (!token) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');
    try { ({ user: req.user, sessionId: req.sessionId } = await this.authenticate(token)); }
    // A suspended person may still ask for help, as a visitor.
    catch (e) { if (meta('open') && e instanceof AppError && e.code === 'SUSPENDED') return true; throw e; }
    if (meta('admin') && !req.user.isAdmin) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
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
