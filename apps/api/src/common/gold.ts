import type { User } from '../db/entities.js';

/** The end of Gold for a member, or null. */
export const goldUntil = (u: Pick<User, 'goldEndsAt'>, now = new Date()): Date | null => (u.goldEndsAt && u.goldEndsAt > now ? u.goldEndsAt : null);
