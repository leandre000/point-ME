import type { Role } from '@pointme/shared';
import { type EntityManager, IsNull, Not } from 'typeorm';
import { config } from '../config.js';
import { User } from '../db/entities.js';
import { AppError } from './http.js';

/** `isAdmin` is the switch of the previous release. It still counts, so going back a release locks nobody out. */
export const roleOf = (u: Pick<User, 'role' | 'isAdmin'>): Role => (u.role === 'member' && u.isAdmin ? 'admin' : u.role);
/** Both columns, always written together. The previous release knows only full admins, so support stays out of it. */
export const asRole = (role: Role) => ({ role, isAdmin: role === 'admin' || role === 'super' });

/** People in lists of workers. `u` is the users table. */
export const MEMBER_SQL = `u.role = 'member' AND NOT u."isAdmin"`;

const active = { deletedAt: IsNull(), suspendedAt: IsNull() };
export const ADMINS = [{ isAdmin: true, ...active }];
export const STAFF = [{ role: Not('member' as const), ...active }, ...ADMINS];

/** Only for an address the person has just proven, by a code or by Google. `loginEmail` never holds a typed one. */
export const isNamedSuperAdmin = (u: Pick<User, 'loginEmail'>): boolean => Boolean(u.loginEmail) && u.loginEmail === config().SUPER_ADMIN_EMAIL;

/**
 * Before a super admin loses the role, is suspended or leaves. The lock makes two such changes wait for each other.
 * It must come before any other lock on a person, or two super admins acting on each other would block for ever.
 */
export async function keepOneSuperAdmin(tx: EntityManager, id: string): Promise<void> {
  const all = await tx.find(User, { where: { role: 'super', deletedAt: IsNull(), suspendedAt: IsNull() }, select: { id: true }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
  if (all.some((u) => u.id === id) && all.length < 2) throw new AppError(409, 'LAST_SUPER_ADMIN', 'This is the last super admin. PointMe always keeps one.');
}

/** Staff cannot suspend themselves, and only the super admin can suspend other staff. Locks the person. */
export async function maySuspend(tx: EntityManager, actor: User, id: string): Promise<User> {
  if (id === actor.id) throw new AppError(409, 'NOT_YOURSELF', 'You cannot do this to your own account.');
  await keepOneSuperAdmin(tx, id);
  const target = await tx.findOne(User, { where: { id, deletedAt: IsNull() }, lock: { mode: 'pessimistic_write' } });
  if (!target) throw new AppError(404, 'NOT_FOUND', 'Person not found.');
  if (roleOf(target) !== 'member' && roleOf(actor) !== 'super') throw new AppError(403, 'FORBIDDEN', 'Only the super admin can do this to staff.');
  return target;
}
