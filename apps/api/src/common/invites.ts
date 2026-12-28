import { INVITE_RULES, type InviteRules, inviteDiscount } from '@pointme/shared';
import type { EntityManager } from 'typeorm';
import { InviteRule } from '../db/entities.js';

export async function inviteRules(tx: EntityManager): Promise<InviteRules> {
  const row = await tx.findOneBy(InviteRule, { id: 1 });
  return row ? { on: row.on, monthlyLimit: row.monthlyLimit, steps: row.steps ?? INVITE_RULES.steps } : { ...INVITE_RULES };
}
/** Invites that counted in the last 12 months. `over` is from the time of points: such an invite counted too. */
export async function invitesCounted(tx: EntityManager, userId: string): Promise<number> {
  const [row] = await tx.query(`SELECT count(*)::int AS n FROM invites WHERE "inviterId" = $1 AND state IN ('done', 'over') AND "decidedAt" > now() - interval '12 months'`, [userId]) as Array<{ n: number }>;
  return row?.n ?? 0;
}
/** Percent off the next month of Gold. */
export async function discountOf(tx: EntityManager, userId: string): Promise<number> {
  const { on, steps } = await inviteRules(tx);
  return on ? inviteDiscount(steps, await invitesCounted(tx, userId)) : 0;
}
