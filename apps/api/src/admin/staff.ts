import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { atLeast, CATEGORIES, findJobsSchema, findPeopleSchema, reasonSchema, roleSchema, type AuditView, type JobStatus, type PEOPLE_FILTERS, type Role, type StaffHealthView, type StaffJobRow, type StaffPaymentRow, type StaffPersonRow, type StaffPersonView, type StaffServiceRow } from '@pointme/shared';
import { DataSource, In, type SelectQueryBuilder } from 'typeorm';
import { BillingService } from '../billing/billing.js';
import { callable, CurrentUser, Fresh, Needs } from '../common/auth.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { asRole, keepOneSuperAdmin, maySuspend, roleOf } from '../common/roles.js';
import { config, VERSION } from '../config.js';
import { ProblemsService } from '../problems/problems.js';
import { AuditLog, Job, Payment, RefreshToken, Report, User } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { RealtimeGateway } from '../realtime/realtime.js';

const startedAt = new Date().toISOString();
/** What was typed is searched as it is: % and _ mean themselves. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;
const row = (u: User): StaffPersonRow => ({ id: u.id, name: u.name, email: u.loginEmail ?? '', role: roleOf(u), worker: Boolean(u.worker), suspended: Boolean(u.suspendedAt), deleted: Boolean(u.deletedAt), joined: u.createdAt.toISOString() });

/** What staff see and may change. Private chats, exact places and codes are never part of an answer here, for any role. */
@ApiTags('admin') @ApiBearerAuth() @Needs('support') @Controller('admin')
export class StaffController {
  constructor(private readonly db: DataSource, private readonly live: RealtimeGateway, private readonly billing: BillingService, private readonly budget: EmailBudget, private readonly problems: ProblemsService) {}

  @Get('people')
  async people(@CurrentUser() me: User, @ZQuery(findPeopleSchema) f: { q: string; show: (typeof PEOPLE_FILTERS)[number] }): Promise<StaffPersonRow[]> {
    const find: SelectQueryBuilder<User> = this.db.getRepository(User).createQueryBuilder('u').leftJoinAndSelect('u.worker', 'w').where('u."deletedAt" IS NULL').orderBy('u.createdAt', 'DESC').take(50);
    if (f.q) find.andWhere(`(u.name ILIKE :q OR u."loginEmail" ILIKE :q${atLeast(roleOf(me), 'admin') ? ' OR u."contactPhone" LIKE :q OR u.phone LIKE :q' : ''})`, { q: like(f.q) });
    if (f.show === 'workers') find.andWhere('w."userId" IS NOT NULL');
    if (f.show === 'staff') find.andWhere(`(u.role <> 'member' OR u."isAdmin")`);
    if (f.show === 'suspended') find.andWhere('u."suspendedAt" IS NOT NULL');
    return (await find.getMany()).map(row);
  }

  @Get('people/:id')
  async person(@CurrentUser() me: User, @Param('id', ParseUUIDPipe) id: string): Promise<StaffPersonView> {
    const u = await this.db.getRepository(User).findOne({ where: { id }, relations: { worker: true } });
    if (!u) throw new AppError(404, 'NOT_FOUND', 'Person not found.');
    const admin = atLeast(roleOf(me), 'admin');
    const [jobsPosted, reports, plan, history] = await Promise.all([this.db.getRepository(Job).countBy({ clientId: id }), this.db.getRepository(Report).countBy({ subjectId: id }), this.billing.active(id), admin ? this.history(id) : []]);
    return { ...row(u), phone: admin && !u.deletedAt ? callable(u) : null, area: u.area, idVerified: Boolean(u.worker?.idVerifiedAt), skills: u.worker?.skills ?? [], jobsPosted, jobsDone: u.worker?.jobsCompleted ?? 0, reports, plan: plan ? plan.endsAt.toISOString() : null, history };
  }
  private async history(id: string): Promise<AuditView[]> {
    const rows = await this.db.getRepository(AuditLog).find({ where: { targetId: id }, order: { createdAt: 'DESC' }, take: 50 });
    const names = new Map((await this.db.getRepository(User).findBy({ id: In(rows.map((r) => r.actorId)) })).map((u) => [u.id, u.name]));
    return rows.map((r) => ({ id: r.id, action: r.action, actorName: names.get(r.actorId) ?? '', targetId: r.targetId, note: String((r.data as { note?: unknown }).note ?? ''), createdAt: r.createdAt.toISOString() }));
  }

  /** Signs the person out everywhere at once. Their open jobs stop being shown, because every list leaves suspended people out. */
  @Needs('admin') @Fresh() @Post('people/:id/suspend') @HttpCode(204)
  async suspend(@CurrentUser() me: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(reasonSchema) b: { reason: string }) {
    await this.db.transaction(async (tx) => {
      const u = await maySuspend(tx, me, id);
      if (u.suspendedAt) throw new AppError(409, 'ACCOUNT_STATE', 'This account is already suspended.');
      await tx.update(User, id, { suspendedAt: new Date() });
      await tx.delete(RefreshToken, { userId: id });
      await tx.insert(AuditLog, { actorId: me.id, action: 'person.suspended', targetId: id, data: { note: b.reason } });
    });
    this.live.disconnect(id);
  }
  @Needs('admin') @Fresh() @Post('people/:id/restore') @HttpCode(204)
  async restore(@CurrentUser() me: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(reasonSchema) b: { reason: string }) {
    await this.db.transaction(async (tx) => {
      const u = await maySuspend(tx, me, id);
      if (!u.suspendedAt) throw new AppError(409, 'ACCOUNT_STATE', 'This account is not suspended.');
      await tx.update(User, id, { suspendedAt: null });
      await tx.insert(AuditLog, { actorId: me.id, action: 'person.restored', targetId: id, data: { note: b.reason } });
    });
  }

  @Needs('super') @Get('staff') async staff(): Promise<StaffPersonRow[]> { return (await this.db.getRepository(User).createQueryBuilder('u').leftJoinAndSelect('u.worker', 'w').where(`(u.role <> 'member' OR u."isAdmin") AND u."deletedAt" IS NULL`).orderBy('u.name').getMany()).map(row); }
  /** The super admin's own role comes from a server setting, so it cannot be given or taken here. */
  @Needs('super') @Fresh() @Post('people/:id/role') @HttpCode(204)
  async role(@CurrentUser() me: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(roleSchema) b: { role: Role; reason: string }) {
    await this.db.transaction(async (tx) => {
      await keepOneSuperAdmin(tx, id);
      const u = await tx.findOne(User, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!u || u.deletedAt) throw new AppError(404, 'NOT_FOUND', 'Person not found.');
      if (u.suspendedAt && b.role !== 'member') throw new AppError(409, 'ACCOUNT_STATE', 'Restore this account first.');
      if (!u.loginEmail && !u.googleId && b.role !== 'member') throw new AppError(409, 'ACCOUNT_STATE', 'Staff need a proven email address or Google account.');
      const from = roleOf(u);
      if (from === b.role) return;
      await tx.update(User, id, asRole(b.role));
      await tx.insert(AuditLog, { actorId: me.id, action: 'role.changed', targetId: id, data: { note: `${from} to ${b.role}: ${b.reason}` } });
    });
  }

  /** No description, no chat and no point on the map: only what is needed to find a job and say how it stands. */
  @Get('jobs')
  async jobs(@ZQuery(findJobsSchema) f: { q: string; status?: JobStatus }): Promise<StaffJobRow[]> {
    const find = this.db.getRepository(Job).createQueryBuilder('j').innerJoinAndSelect('j.client', 'c').leftJoinAndSelect('j.worker', 'w').orderBy('j.createdAt', 'DESC').take(50);
    if (f.status) find.andWhere('j.status = :status', { status: f.status });
    if (f.q) find.andWhere('(j.title ILIKE :q OR j.area ILIKE :q OR c.name ILIKE :q OR w.name ILIKE :q)', { q: like(f.q) });
    return (await find.getMany()).map((j) => ({ id: j.id, title: j.title, category: j.category, status: j.status, area: j.area, client: j.client.name, worker: j.worker?.name ?? null, price: j.agreedPrice ?? j.suggestedPrice, createdAt: j.createdAt.toISOString() }));
  }

  /** To look at only. A payment is real when the provider says so, never because staff say so. */
  @Needs('admin') @Get('payments')
  async payments(): Promise<StaffPaymentRow[]> {
    const rows = await this.db.getRepository(Payment).find({ relations: { user: true }, order: { createdAt: 'DESC' }, take: 100 });
    return rows.map((p) => ({ id: p.id, name: p.user.name, plan: p.plan, amount: p.amount, provider: p.provider, status: p.status, createdAt: p.createdAt.toISOString() }));
  }

  @Get('services')
  async services(): Promise<StaffServiceRow[]> {
    const count = async (sql: string) => new Map((await this.db.query(sql) as Array<{ id: string; n: number }>).map((r) => [r.id, r.n]));
    const [workers, open, waiting] = await Promise.all([count(`SELECT s AS id, count(*)::int AS n FROM worker_profiles w JOIN users u ON u.id = w."userId" AND u."suspendedAt" IS NULL, unnest(w.skills) s GROUP BY s`), count(`SELECT category AS id, count(*)::int AS n FROM jobs WHERE status = 'open' AND "expiresAt" > now() GROUP BY category`), count(`SELECT category AS id, count(*)::int AS n FROM service_waits GROUP BY category`)]);
    return CATEGORIES.map((c) => ({ id: c.id, workers: workers.get(c.id) ?? 0, open: open.get(c.id) ?? 0, waiting: waiting.get(c.id) ?? 0 }));
  }

  @Needs('admin') @Get('health')
  async health(): Promise<StaffHealthView> {
    const [row] = await this.db.query(`SELECT (SELECT count(*) FROM support_tickets WHERE "mailedAt" IS NULL)::int + (SELECT count(*) FROM support_messages WHERE "staffId" IS NOT NULL AND NOT "private" AND "mailedAt" IS NULL)::int AS mail, (SELECT count(*) FROM file_removals WHERE "after" <= now())::int AS waiting, ((SELECT count(*) FROM job_photos) + (SELECT count(*) FROM job_voices) + (SELECT count(*) FROM user_photos))::int AS files, ceil(pg_database_size(current_database()) / 1e6)::int AS mb`) as [{ mail: number; waiting: number; files: number; mb: number }];
    const [releasedAt, backupAt, warnedAt] = await Promise.all([this.problems.mark('release'), this.problems.mark('backup'), this.problems.mark('warning')]);
    return { version: VERSION, startedAt, releasedAt, backupAt, warnedAt, ...await this.problems.recent(), emails: { sent: await this.budget.today(), limit: config().EMAIL_DAILY_LIMIT }, mailWaiting: row.mail, filesToRemove: row.waiting, files: row.files, databaseMb: row.mb };
  }
}
