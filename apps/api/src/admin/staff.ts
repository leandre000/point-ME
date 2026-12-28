import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { atLeast, CATEGORIES, EXPORTS, findJobsSchema, findPaymentsSchema, findPeopleSchema, reasonSchema, roleSchema, STAFF_PAGE, type AuditView, type ExportView, type FindJobs, type FindPayments, type FindPeople, type Role, type StaffHealthView, type StaffJobRow, type StaffPaymentRow, type StaffPersonRow, type StaffPersonView, type StaffServiceRow } from '@pointme/shared';
import { z } from 'zod';
import { csv } from './csv.js';
import { DataSource, In, type ObjectLiteral, type SelectQueryBuilder } from 'typeorm';
import { BillingService } from '../billing/billing.js';
import { callable, CurrentUser, Fresh, Needs } from '../common/auth.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { like } from '../common/sql.js';
import { asRole, keepOneSuperAdmin, maySuspend, roleOf } from '../common/roles.js';
import { config, VERSION } from '../config.js';
import { ProblemsService } from '../problems/problems.js';
import { AuditLog, Job, Payment, RefreshToken, Report, User } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { RealtimeGateway } from '../realtime/realtime.js';

const EXPORT_ROWS = 10_000;
const exportSchema = z.object({ ...reasonSchema.shape, find: z.record(z.string(), z.string().max(100)).default({}) });
/** The same search as on the page, from its first row. */
const searchOf = <T extends z.ZodType>(schema: T, find: Record<string, string>): z.output<T> => {
  const r = schema.safeParse({ ...find, page: 1 });
  if (!r.success) throw new AppError(422, 'VALIDATION', 'This search is not valid.');
  return r.data;
};
const startedAt = new Date().toISOString();
type Order = Record<string, [string, 'ASC' | 'DESC']>;
/** The id comes last, so a page never repeats or skips someone who shares a date or a name. */
const sorted = <T extends ObjectLiteral>(find: SelectQueryBuilder<T>, order: Order, sort: string, page: number, take: number) => find.orderBy(...order[sort]!).addOrderBy(`${find.alias}.id`).limit(take).offset((page - 1) * take);
const row = (u: User): StaffPersonRow => ({ id: u.id, name: u.name, email: u.loginEmail ?? '', role: roleOf(u), worker: Boolean(u.worker), suspended: Boolean(u.suspendedAt), deleted: Boolean(u.deletedAt), joined: u.createdAt.toISOString() });

/** What staff see and may change. Private chats, exact places and codes are never part of an answer here, for any role. */
@ApiTags('admin') @ApiBearerAuth() @Needs('support') @Controller('admin')
export class StaffController {
  constructor(private readonly db: DataSource, private readonly live: RealtimeGateway, private readonly billing: BillingService, private readonly budget: EmailBudget, private readonly problems: ProblemsService) {}

  @Get('people')
  people(@CurrentUser() me: User, @ZQuery(findPeopleSchema) f: FindPeople): Promise<StaffPersonRow[]> { return this.findPeople(me, f); }
  private async findPeople(me: User, f: FindPeople, take = STAFF_PAGE): Promise<StaffPersonRow[]> {
    const find: SelectQueryBuilder<User> = this.db.getRepository(User).createQueryBuilder('u').leftJoinAndSelect('u.worker', 'w').where('u."deletedAt" IS NULL');
    if (f.q) find.andWhere(`(u.name ILIKE :q OR u."loginEmail" ILIKE :q${atLeast(roleOf(me), 'admin') ? ' OR u."contactPhone" LIKE :q OR u.phone LIKE :q' : ''})`, { q: like(f.q) });
    if (f.show === 'workers') find.andWhere('w."userId" IS NOT NULL');
    if (f.show === 'staff') find.andWhere(`(u.role <> 'member' OR u."isAdmin")`);
    if (f.show === 'suspended') find.andWhere('u."suspendedAt" IS NOT NULL');
    return (await sorted(find, { new: ['u.createdAt', 'DESC'], old: ['u.createdAt', 'ASC'], name: ['u.name', 'ASC'] }, f.sort, f.page, take).getMany()).map(row);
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
  jobs(@ZQuery(findJobsSchema) f: FindJobs): Promise<StaffJobRow[]> { return this.findJobs(f); }
  private async findJobs(f: FindJobs, take = STAFF_PAGE): Promise<StaffJobRow[]> {
    const find = this.db.getRepository(Job).createQueryBuilder('j').innerJoinAndSelect('j.client', 'c').leftJoinAndSelect('j.worker', 'w');
    if (f.status) find.andWhere('j.status = :status', { status: f.status });
    if (f.q) find.andWhere('(j.title ILIKE :q OR j.area ILIKE :q OR c.name ILIKE :q OR w.name ILIKE :q)', { q: like(f.q) });
    return (await sorted(find, { new: ['j.createdAt', 'DESC'], old: ['j.createdAt', 'ASC'], price: ['j.suggestedPrice', 'DESC'] }, f.sort, f.page, take).getMany()).map((j) => ({ id: j.id, title: j.title, category: j.category, status: j.status, area: j.area, client: j.client.name, worker: j.worker?.name ?? null, price: j.agreedPrice ?? j.suggestedPrice, createdAt: j.createdAt.toISOString() }));
  }

  /** To look at only. A payment is real when the provider says so, never because staff say so. */
  @Needs('admin') @Get('payments')
  payments(@ZQuery(findPaymentsSchema) f: FindPayments): Promise<StaffPaymentRow[]> { return this.findPayments(f); }
  private async findPayments(f: FindPayments, take = STAFF_PAGE): Promise<StaffPaymentRow[]> {
    const find = this.db.getRepository(Payment).createQueryBuilder('p').innerJoinAndSelect('p.user', 'u');
    if (f.status) find.andWhere('p.status = :status', { status: f.status });
    if (f.q) find.andWhere('u.name ILIKE :q', { q: like(f.q) });
    return (await sorted(find, { new: ['p.createdAt', 'DESC'], old: ['p.createdAt', 'ASC'], amount: ['p.amount', 'DESC'] }, f.sort, f.page, take).getMany()).map((p) => ({ id: p.id, name: p.user.name, plan: p.plan, amount: p.amount, provider: p.provider, status: p.status, createdAt: p.createdAt.toISOString() }));
  }

  /** A file of one table, for the super admin only. The reason and the number of rows stay in the record. No phone number, email, chat or exact place is in it. */
  @Needs('super') @Fresh() @Post('export/:table') @HttpCode(200)
  async export(@CurrentUser() me: User, @Param('table') table: string, @ZBody(exportSchema) b: z.infer<typeof exportSchema>): Promise<ExportView> {
    if (!EXPORTS.some((x) => x === table)) throw new AppError(404, 'NOT_FOUND', 'There is no such table.');
    const f = b.find;
    const rows: object[] = table === 'people' ? (await this.findPeople(me, searchOf(findPeopleSchema, f), EXPORT_ROWS)).map((p) => ({ id: p.id, name: p.name, role: p.role, worker: p.worker, suspended: p.suspended, joined: p.joined }))
      : table === 'jobs' ? await this.findJobs(searchOf(findJobsSchema, f), EXPORT_ROWS) : table === 'payments' ? await this.findPayments(searchOf(findPaymentsSchema, f), EXPORT_ROWS)
      : (await this.db.getRepository(AuditLog).find({ order: { createdAt: 'DESC' }, take: EXPORT_ROWS })).map((a) => ({ id: a.id, action: a.action, by: a.actorId, about: a.targetId, note: (a.data as { note?: unknown }).note ?? '', createdAt: a.createdAt.toISOString() }));
    await this.db.getRepository(AuditLog).insert({ actorId: me.id, action: 'table.exported', targetId: me.id, data: { note: `${table}, ${rows.length} rows: ${b.reason}` } });
    return { name: `pointme-${table}-${new Date().toISOString().slice(0, 10)}.csv`, csv: csv(rows), rows: rows.length };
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
