import { CanActivate, createParamDecorator, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { User } from '../db/entities.js';
import { AppError } from './http.js';

export const Public = () => SetMetadata('public', true);
export const AdminOnly = () => SetMetadata('admin', true);
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest<Request & { user: User }>().user);

/** Global guard: every route is private unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, @InjectRepository(User) private readonly users: Repository<User>) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const meta = (key: string) => this.reflector.getAllAndOverride<boolean>(key, [ctx.getHandler(), ctx.getClass()]);
    if (meta('public')) return true;
    const req = ctx.switchToHttp().getRequest<Request & { user: User }>();
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    if (!token) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');
    req.user = await this.authenticate(token);
    if (meta('admin') && !req.user.isAdmin) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
    return true;
  }

  async authenticate(token: string): Promise<User> {
    let sub: string;
    try { ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token)); } catch { throw new AppError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.'); }
    if (typeof sub !== 'string' || !sub) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.'); // An empty id would match the first account.
    const user = await this.users.findOne({ where: { id: sub }, relations: { worker: true } });
    if (!user || user.deletedAt) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');
    if (user.suspendedAt) throw new AppError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
    return user;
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
