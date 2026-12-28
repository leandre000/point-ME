import { Controller, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { checkoutSchema, formatRwf, needsPlan, PLANS, type PlanId } from '@pointme/shared';
import { randomUUID } from 'node:crypto';
import { Between, DataSource, EntityManager, MoreThan, Repository } from 'typeorm';
import { callable, CurrentUser, needsContact, MembersOnly } from '../common/auth.js';
import { AppError, ZBody } from '../common/http.js';
import { config } from '../config.js';
import { Payment, Subscription, User } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { EmailService, PaymentGateway } from '../integrations/integrations.js';

/** When this person can no longer send offers without paying again. Gold holds a plan, so its months count too. Null: no plan now. */
export async function planEnd(tx: EntityManager, userId: string): Promise<Date | null> {
  const sub = await tx.findOne(Subscription, { where: { userId, endsAt: MoreThan(new Date()) }, order: { endsAt: 'DESC' } });
  const gold = (await tx.findOneOrFail(User, { where: { id: userId }, select: { id: true, goldEndsAt: true } })).goldEndsAt;
  const ends = [sub?.endsAt, gold].filter((d) => d && d > new Date()) as Date[];
  return ends.toSorted((a, b) => b.getTime() - a.getTime())[0] ?? null;
}
/** Adds days behind the ones that are left: paying early adds time, it never wastes it. The caller holds the lock on the person. */
export async function addDays(tx: EntityManager, userId: string, plan: PlanId, days: number, sourceId: string): Promise<Date> {
  const startsAt = await planEnd(tx, userId) ?? new Date();
  const endsAt = new Date(startsAt.getTime() + days * 86_400_000);
  await tx.insert(Subscription, { userId, plan, paymentId: sourceId, startsAt, endsAt });
  return endsAt;
}

@Injectable()
export class BillingService {
  constructor(private readonly db: DataSource, private readonly gateway: PaymentGateway, private readonly email: EmailService, private readonly budget: EmailBudget, @InjectRepository(Subscription) private readonly subs: Repository<Subscription>, @InjectRepository(Payment) private readonly payments: Repository<Payment>) {}

  /** The plan that ends last. For older apps a month of Gold is a monthly plan. */
  async active(userId: string): Promise<{ plan: PlanId; endsAt: Date } | null> {
    const [sub, endsAt] = await Promise.all([this.subs.findOne({ where: { userId, endsAt: MoreThan(new Date()) }, order: { endsAt: 'DESC' } }), planEnd(this.db.manager, userId)]);
    return endsAt && { plan: sub?.plan ?? 'monthly', endsAt };
  }

  /** Asked before a NEW offer only. Jobs already matched can always be finished. */
  async canOffer(user: User): Promise<boolean> {
    if (config().PLANS_FREE) return true;
    const sub = await this.active(user.id);
    return !needsPlan(user.worker?.jobsCompleted ?? 0, sub?.endsAt ?? null);
  }
  planRequired() { return new AppError(402, 'PLAN_REQUIRED', 'You have finished your two free jobs. Choose a plan to keep sending offers.', { plans: PLANS }); }

  async checkout(user: User, plan: PlanId): Promise<Payment> {
    if (config().PLANS_FREE) throw new AppError(409, 'PLANS_FREE', 'Plans are free for now. You do not need to pay.');
    if (!user.worker) throw new AppError(409, 'NOT_A_WORKER', 'Only people who offer services need a plan. Asking for help is always free.');
    const phone = needsContact(user);
    const { payment, repeated } = await this.db.transaction(async (tx) => {
      await tx.findOneOrFail(User, { where: { id: user.id }, lock: { mode: 'pessimistic_write' } });
      // A second tap while the first prompt is still on the phone continues that payment instead of asking twice.
      const waiting = await tx.findOneBy(Payment, { userId: user.id, plan, status: 'pending', createdAt: MoreThan(new Date(Date.now() - 5 * 60_000)) });
      if (waiting) return { payment: waiting, repeated: true };
      return { payment: await tx.save(Payment, { id: randomUUID(), userId: user.id, plan, amount: PLANS[plan].priceRwf, provider: this.gateway.name, status: 'pending' as const }), repeated: false };
    });
    if (repeated) return payment;
    try { await this.gateway.request(payment.id, phone, payment.amount, `PointMe ${PLANS[plan].name}`); } catch (e) { await this.payments.update(payment.id, { status: 'failed' }); throw e; }
    return payment;
  }

  /** Idempotent. The row lock means two polls can never grant two plans for one payment. */
  async confirm({ id: userId, email, ...person }: Pick<User, 'id' | 'email' | 'phone' | 'contactPhone'>, id: string): Promise<{ status: string; endsAt: Date | null }> {
    const known = await this.payments.findOneBy({ id, userId });
    if (!known) throw new AppError(404, 'NOT_FOUND', 'Payment not found.');
    if (known.status !== 'pending') return { status: known.status, endsAt: (await this.active(userId))?.endsAt ?? null };
    const state = await this.gateway.status(id, callable(person) ?? '');
    const result = await this.db.transaction(async (tx) => {
      // Lock the person, not just the payment, so two different payments still stack instead of overlapping.
      await tx.findOneOrFail(User, { where: { id: userId }, lock: { mode: 'pessimistic_write' } });
      const payment = await tx.findOneByOrFail(Payment, { id });
      const current = await planEnd(tx, userId);
      if (payment.status !== 'pending' || state === 'pending') return { status: payment.status, endsAt: current };
      await tx.update(Payment, id, { status: state });
      if (state === 'failed') return { status: 'failed', endsAt: current };
      return { status: 'paid', endsAt: await addDays(tx, userId, payment.plan, PLANS[payment.plan].days, id), granted: true };
    });
    if ('granted' in result && email) void this.budget.count().then(() => this.email.send(email, 'Your PointMe receipt', `We received ${formatRwf(known.amount)} for your ${PLANS[known.plan].name} plan. It is active until ${result.endsAt?.toDateString()}. Reference: ${id}`)).catch(() => undefined);
    return { status: result.status, endsAt: result.endsAt };
  }

  /** Finds approvals that arrived after the person closed the page. MTN gives up on a prompt long before a day has passed. */
  async settlePending(): Promise<number> {
    const rows = await this.payments.find({ where: { status: 'pending', createdAt: Between(new Date(Date.now() - 86_400_000), new Date(Date.now() - 60_000)) }, relations: { user: true }, order: { createdAt: 'ASC' }, take: 50 });
    let settled = 0;
    for (const p of rows) if ((await this.confirm(p.user, p.id)).status !== 'pending') settled++;
    return settled;
  }
}

@ApiTags('billing') @ApiBearerAuth() @Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}
  @Get('plans') plans() { return Object.values(PLANS); }
  @MembersOnly() @Post('checkout') @Throttle({ default: { limit: 5, ttl: 60_000 } }) async checkout(@CurrentUser() u: User, @ZBody(checkoutSchema) b: { plan: PlanId }) { const p = await this.billing.checkout(u, b.plan); return { id: p.id, amount: p.amount, status: p.status }; }
  @Post('payments/:id/confirm') @HttpCode(200) confirm(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.billing.confirm(u, id); }
}
