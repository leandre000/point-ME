import { Controller, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { findGoldSchema, formatRwf, GOLD_DAYS, GOLD_REMIND_DAYS, GOLD_RULES, goldAmount, goldCheckoutSchema, goldRulesSchema, STAFF_PAGE, t, type FindGold, type GoldIncomeView, type GoldMemberRow, type GoldRulesInput, type GoldRulesView, type GoldView } from '@pointme/shared';
import { randomUUID } from 'node:crypto';
import { Between, DataSource, EntityManager, MoreThan } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { callable, CurrentUser, Fresh, MembersOnly, Needs, needsContact, Public } from '../common/auth.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { goldUntil } from '../common/gold.js';
import { discountOf } from '../common/invites.js';
import { like } from '../common/sql.js';
import { config, webUrl } from '../config.js';
import { AuditLog, GoldMonth, GoldRule, User, WorkerProfile } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { EmailService, PaymentGateway } from '../integrations/integrations.js';
import { addDays, planEnd } from './billing.js';

const DAY = 86_400_000;
const notFound = () => new AppError(404, 'NOT_FOUND', 'Payment not found.');

/** One month at a time, paid on the website. For a worker the month also holds a plan, and days of a plan already paid for wait behind it. */
@Injectable()
export class GoldService {
  constructor(private readonly db: DataSource, private readonly gateway: PaymentGateway, private readonly alerts: AlertsService, private readonly email: EmailService, private readonly budget: EmailBudget) {}

  async rules(tx: EntityManager = this.db.manager): Promise<GoldRulesView> {
    const row = await tx.findOneBy(GoldRule, { id: 1 });
    // Where plans cost nothing there is no Mobile Money to pay with.
    return { on: (row?.on ?? GOLD_RULES.on) && !config().PLANS_FREE, price: row?.price ?? GOLD_RULES.price };
  }
  private async ends(tx: EntityManager, id: string): Promise<Date | null> { return goldUntil(await tx.findOneByOrFail(User, { id })); }

  async mine(u: User): Promise<GoldView> {
    const [rules, discount, endsAt, plan] = await Promise.all([this.rules(), discountOf(this.db.manager, u.id), this.ends(this.db.manager, u.id), planEnd(this.db.manager, u.id)]);
    const now = Date.now();
    const goldEnd = new Date((endsAt?.getTime() ?? now) + GOLD_DAYS * DAY);
    const planAfter = u.worker ? new Date((plan?.getTime() ?? now) + GOLD_DAYS * DAY) : null;
    return { ...rules, discount, amount: goldAmount(rules.price, discount), endsAt: endsAt?.toISOString() ?? null, planEndsAt: u.worker ? plan?.toISOString() ?? null : null,
      after: { endsAt: goldEnd.toISOString(), planEndsAt: planAfter?.toISOString() ?? null, daysKept: planAfter ? Math.max(0, Math.round((planAfter.getTime() - goldEnd.getTime()) / DAY)) : 0 } };
  }

  async checkout(user: User, seen: number): Promise<GoldMonth> {
    if (!(await this.rules()).on) throw new AppError(409, 'GOLD_OFF', 'PointMe Gold is not open now.');
    const phone = needsContact(user);
    const { month, repeated } = await this.db.transaction(async (tx) => {
      await tx.findOneOrFail(User, { where: { id: user.id }, lock: { mode: 'pessimistic_write' } });
      // A second tap while the first prompt is still on the phone continues that payment instead of asking twice.
      const waiting = await tx.findOneBy(GoldMonth, { userId: user.id, status: 'pending', createdAt: MoreThan(new Date(Date.now() - 5 * 60_000)) });
      if (waiting) return { month: waiting, repeated: true };
      const { price } = await this.rules(tx);
      const discount = await discountOf(tx, user.id);
      const amount = goldAmount(price, discount);
      // Nobody is asked for another amount than the one on their screen.
      if (amount !== seen) throw new AppError(409, 'GOLD_PRICE', 'The price has just changed. Look at the new price first.');
      return { month: await tx.save(GoldMonth, { id: randomUUID(), userId: user.id, price, discount, amount, provider: this.gateway.name, status: 'pending' as const }), repeated: false };
    });
    if (repeated) return month;
    try { await this.gateway.request(month.id, phone, month.amount, 'PointMe Gold'); } catch (e) { await this.db.getRepository(GoldMonth).update(month.id, { status: 'failed' }); throw e; }
    return month;
  }

  /** Idempotent, like a plan: the lock on the person means one payment never gives two months. */
  async confirm({ id: userId, email, locale, ...person }: Pick<User, 'id' | 'email' | 'locale' | 'phone' | 'contactPhone'>, id: string): Promise<{ status: string; endsAt: Date | null }> {
    const months = this.db.getRepository(GoldMonth);
    const known = await months.findOneBy({ id, userId });
    if (!known) throw notFound();
    if (known.status !== 'pending') return { status: known.status, endsAt: await this.ends(this.db.manager, userId) };
    const state = await this.gateway.status(id, callable(person) ?? '');
    const result = await this.db.transaction(async (tx) => {
      await tx.findOneOrFail(User, { where: { id: userId }, lock: { mode: 'pessimistic_write' } });
      const month = await tx.findOneByOrFail(GoldMonth, { id });
      const current = await this.ends(tx, userId);
      if (month.status !== 'pending' || state === 'pending') return { status: month.status, endsAt: current, granted: false };
      if (state === 'failed') { await tx.update(GoldMonth, id, { status: 'failed' }); return { status: 'failed', endsAt: current, granted: false }; }
      // The plan days first, while the end of the running Gold still counts for where they start.
      if (await tx.existsBy(WorkerProfile, { userId })) await addDays(tx, userId, 'monthly', GOLD_DAYS, id);
      const startsAt = current ?? new Date();
      const endsAt = new Date(startsAt.getTime() + GOLD_DAYS * DAY);
      await tx.update(GoldMonth, id, { status: 'paid', startsAt, endsAt });
      await tx.update(User, userId, { goldEndsAt: endsAt });
      return { status: 'paid', endsAt, granted: true };
    });
    if (result.granted && email) void this.write(email, t(locale, 'mailGoldSubject'), t(locale, 'mailGoldText', { amount: formatRwf(known.amount), date: kigaliDay(result.endsAt!), id }));
    return { status: result.status, endsAt: result.endsAt };
  }
  private async write(to: string, subject: string, text: string): Promise<void> { try { await this.budget.count(); await this.email.send(to, subject, text); } catch { /* The alert in the app is there. */ } }

  async settlePending(): Promise<number> {
    const rows = await this.db.getRepository(GoldMonth).find({ where: { status: 'pending', createdAt: Between(new Date(Date.now() - DAY), new Date(Date.now() - 60_000)) }, relations: { user: true }, order: { createdAt: 'ASC' }, take: 50 });
    let settled = 0;
    for (const m of rows) if ((await this.confirm(m.user, m.id)).status !== 'pending') settled++;
    return settled;
  }
  /** Once, three days before the last month a person paid for ends. */
  async remind(): Promise<number> {
    const [rows] = await this.db.query(`UPDATE gold_months m SET "remindedAt" = now() FROM users u WHERE u.id = m."userId" AND u."deletedAt" IS NULL AND m.status = 'paid' AND m."remindedAt" IS NULL AND m."endsAt" > now() AND m."endsAt" <= now() + interval '${GOLD_REMIND_DAYS} days' AND NOT EXISTS (SELECT 1 FROM gold_months x WHERE x."userId" = m."userId" AND x.status = 'paid' AND x."endsAt" > m."endsAt") RETURNING m."userId" AS id, m."endsAt", u.email, u.locale`) as [Array<{ id: string; endsAt: Date; email: string | null; locale: User['locale'] }>, number];
    for (const r of rows) {
      const date = kigaliDay(r.endsAt);
      await this.alerts.tell([r.id], 'alertGoldEnds', { date }, null);
      if (r.email) await this.write(r.email, t(r.locale, 'mailGoldEndsSubject'), t(r.locale, 'mailGoldEndsText', { date, url: `${webUrl()}/gold` }));
    }
    return rows.length;
  }

  // The super admin

  async income(): Promise<GoldIncomeView> {
    const row = await this.db.getRepository(GoldRule).findOneBy({ id: 1 });
    const [n] = await this.db.query(`SELECT (SELECT count(*)::int FROM users WHERE "goldEndsAt" > now() AND "deletedAt" IS NULL) AS members, coalesce(sum(amount) FILTER (WHERE status = 'paid'), 0)::int AS total, coalesce(sum(amount) FILTER (WHERE status = 'paid' AND date_trunc('month', "createdAt" AT TIME ZONE 'Africa/Kigali') = date_trunc('month', now() AT TIME ZONE 'Africa/Kigali')), 0)::int AS month FROM gold_months`) as [{ members: number; month: number; total: number }];
    return { on: row?.on ?? GOLD_RULES.on, price: row?.price ?? GOLD_RULES.price, ...n };
  }
  async list(f: FindGold): Promise<GoldMemberRow[]> {
    const find = this.db.getRepository(GoldMonth).createQueryBuilder('m').innerJoinAndSelect('m.user', 'u').limit(STAFF_PAGE).offset((f.page - 1) * STAFF_PAGE).orderBy(f.sort === 'ends' ? 'm.endsAt' : 'm.createdAt', f.sort === 'new' ? 'DESC' : 'ASC', 'NULLS LAST').addOrderBy('m.id');
    if (f.q) find.andWhere('u.name ILIKE :q', { q: like(f.q) });
    if (f.state === 'now') find.andWhere(`m.status = 'paid' AND m."startsAt" <= now() AND m."endsAt" > now()`); else if (f.state) find.andWhere('m.status = :s', { s: f.state });
    return (await find.getMany()).map((m) => ({ id: m.id, person: { id: m.userId, name: m.user.name }, status: m.status, amount: m.amount, discount: m.discount, provider: m.provider, startsAt: m.startsAt?.toISOString() ?? null, endsAt: m.endsAt?.toISOString() ?? null, createdAt: m.createdAt.toISOString() }));
  }
  /** A new price counts for new payments only. What somebody already paid for stays as it was, also when Gold is switched off. */
  async save(staff: User, { reason, ...rules }: GoldRulesInput): Promise<GoldIncomeView> {
    await this.db.transaction(async (tx) => {
      const before = await tx.findOneBy(GoldRule, { id: 1 });
      await tx.save(GoldRule, { id: 1, ...rules });
      await tx.insert(AuditLog, { actorId: staff.id, action: 'gold.rules', targetId: 'gold', data: { note: reason, before: before ? { on: before.on, price: before.price } : { ...GOLD_RULES }, after: rules } });
    });
    return this.income();
  }
}
const kigaliDay = (at: Date) => at.toLocaleDateString('en-GB', { timeZone: 'Africa/Kigali' });

@MembersOnly() @ApiTags('billing') @ApiBearerAuth() @Controller('billing/gold')
export class GoldController {
  constructor(private readonly gold: GoldService) {}
  @Get() mine(@CurrentUser() u: User) { return this.gold.mine(u); }
  @Post() @Throttle({ default: { limit: 5, ttl: 60_000 } }) async checkout(@CurrentUser() u: User, @ZBody(goldCheckoutSchema) b: { amount: number }) { const m = await this.gold.checkout(u, b.amount); return { id: m.id, amount: m.amount, status: m.status }; }
  @Post(':id/confirm') @HttpCode(200) confirm(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.gold.confirm(u, id); }
}
/** The price for someone who has not signed in. */
@ApiTags('billing') @Public() @Controller('public/gold')
export class PublicGoldController {
  constructor(private readonly gold: GoldService) {}
  @Get() rules() { return this.gold.rules(); }
}
/** To look at, and to set the price and the switch. A payment is real when the provider says so, never because staff say so. */
@ApiTags('admin') @ApiBearerAuth() @Needs('super') @Controller('admin/gold')
export class StaffGoldController {
  constructor(private readonly gold: GoldService) {}
  @Get() income() { return this.gold.income(); }
  @Get('members') list(@ZQuery(findGoldSchema) f: FindGold) { return this.gold.list(f); }
  @Fresh() @Put() save(@CurrentUser() u: User, @ZBody(goldRulesSchema) b: GoldRulesInput) { return this.gold.save(u, b); }
}
