import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { canTransition, CATEGORIES, getCategory, isCategory, reasonSchema, resolveReportSchema, findAuditSchema, type FindAudit, type AdminMatchView, type AdminReportView, type AdminWorkerView, type AuditView } from '@pointme/shared';
import { DataSource, In, IsNull } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { closeCheck } from '../checks/checks.js';
import { callable, CurrentUser, Fresh, Needs } from '../common/auth.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { like } from '../common/sql.js';
import { maySuspend } from '../common/roles.js';
import { AuditLog, Job, RefreshToken, Report, User, WorkerProfile } from '../db/entities.js';
import { RealtimeGateway } from '../realtime/realtime.js';
import { UsersService } from '../users/users.js';
import { WaitsService } from '../users/waits.js';

/** Staff tools. Every change writes an audit row in the same transaction. */
@ApiTags('admin') @ApiBearerAuth() @Needs('admin') @Controller('admin')
export class AdminController {
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService, private readonly live: RealtimeGateway, private readonly users: UsersService, private readonly waits: WaitsService) {}

  @Get('workers/pending')
  async pending(): Promise<AdminWorkerView[]> {
    const licensed = CATEGORIES.filter((c) => c.needs === 'licence').map((c) => c.id);
    const rows = await this.db.getRepository(WorkerProfile).createQueryBuilder('w').innerJoinAndSelect('w.user', 'u').where('u."suspendedAt" IS NULL').andWhere('(w."idVerifiedAt" IS NULL OR EXISTS (SELECT 1 FROM unnest(w.skills) s WHERE s = ANY(:licensed) AND NOT s = ANY(w.licences)))', { licensed }).take(100).getMany();
    return rows.map((w) => ({ id: w.userId, name: w.user.name, phone: callable(w.user), headline: w.headline, skills: w.skills, idVerified: Boolean(w.idVerifiedAt), licencesToCheck: w.skills.filter((s) => licensed.includes(s) && !w.licences.includes(s)) }));
  }

  /** Staff check the ID in person. PointMe records that it was checked and by whom, not the ID number. */
  @Post('workers/:id/verify') @HttpCode(204)
  async verify(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(reasonSchema) b: { reason: string }) {
    const fresh = await this.db.transaction(async (tx) => {
      const r = await tx.update(WorkerProfile, { userId: id, idVerifiedAt: IsNull() }, { idVerifiedAt: new Date() });
      if (!r.affected && (await tx.existsBy(WorkerProfile, { userId: id }))) return false; // Already checked: keep the first record.
      if (!r.affected) throw new AppError(404, 'NOT_FOUND', 'Worker not found.');
      await tx.insert(AuditLog, { actorId: admin.id, action: 'worker.verified', targetId: id, data: { note: b.reason } });
      await closeCheck(tx, id);
      return true;
    });
    if (fresh) { await this.alerts.tell([id], 'alertVerified', {}, null); await this.waits.tellAbout(id); }
  }

  /** Staff saw the licence for one service. As with the ID, only the fact is kept, not the document. */
  @Post('workers/:id/licences/:service') @HttpCode(204)
  async licence(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string, @Param('service') service: string, @ZBody(reasonSchema) b: { reason: string }) {
    if (!isCategory(service) || getCategory(service).needs !== 'licence') throw new AppError(422, 'VALIDATION', 'This service does not need a licence.');
    const worker = await this.db.transaction(async (tx) => {
      const w = await tx.findOne(WorkerProfile, { where: { userId: id }, lock: { mode: 'pessimistic_write' } });
      if (!w?.skills.includes(service)) throw new AppError(404, 'NOT_FOUND', 'This worker does not list that service.');
      if (w.licences.includes(service)) return null;
      await tx.update(WorkerProfile, { userId: id }, { licences: [...w.licences, service] });
      await tx.insert(AuditLog, { actorId: admin.id, action: 'worker.licence', targetId: id, data: { note: `${service}: ${b.reason}` } });
      await closeCheck(tx, id);
      return tx.findOneByOrFail(User, { id });
    });
    if (worker) { await this.alerts.tell([id], 'alertLicence', { service: getCategory(service).label[worker.locale] }, null); await this.waits.tellAbout(id); }
  }

  /** What staff need to call both people. The exact place is left out because they do not need it. */
  @Get('reports')
  async reports(): Promise<AdminReportView[]> {
    const rows = await this.db.getRepository(Report).find({ where: { resolvedAt: IsNull() }, relations: { job: true }, order: { createdAt: 'ASC' }, take: 100 });
    const people = new Map((await this.db.getRepository(User).findBy({ id: In(rows.flatMap((r) => [r.reporterId, r.subjectId!])) })).map((u) => [u.id, { id: u.id, name: u.name, phone: callable(u) }]));
    return rows.map((r) => ({ id: r.id, reason: r.reason, details: r.details, createdAt: r.createdAt.toISOString(), jobId: r.jobId, jobTitle: r.job.title, jobStatus: r.job.status, reporter: people.get(r.reporterId)!, subject: people.get(r.subjectId!)! }));
  }

  /** People whose contact number also belongs to someone who was suspended. */
  @Get('matches') matches(): Promise<AdminMatchView[]> { return this.users.sharedWithSuspended(); }

  /** A hundred at a time. */
  @Get('audit')
  async audit(@ZQuery(findAuditSchema) f: FindAudit): Promise<AuditView[]> {
    const find = this.db.getRepository(AuditLog).createQueryBuilder('a').orderBy('a.createdAt', f.sort === 'old' ? 'ASC' : 'DESC').addOrderBy('a.id').limit(100).offset((f.page - 1) * 100);
    if (f.before) find.andWhere('a."createdAt" < :before', { before: f.before });
    if (f.q) find.andWhere(`(a.action ILIKE :q OR a.data->>'note' ILIKE :q)`, { q: like(f.q) });
    const rows = await find.getMany();
    const names = new Map((await this.db.getRepository(User).findBy({ id: In(rows.map((r) => r.actorId)) })).map((u) => [u.id, u.name]));
    return rows.map((r) => ({ id: String(r.id), action: r.action, actorName: names.get(r.actorId!) ?? '', targetId: String(r.targetId), note: String((r.data as { note?: unknown }).note ?? ''), createdAt: r.createdAt.toISOString() }));
  }

  @Fresh() @Post('reports/:id/resolve') @HttpCode(204)
  async resolve(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(resolveReportSchema) b: { note: string; suspendUserId?: string; outcome: 'completed' | 'cancelled' }) {
    const job = await this.db.transaction(async (tx) => {
      const report = await tx.findOne(Report, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!report) throw new AppError(404, 'NOT_FOUND', 'Report not found.');
      if (report.resolvedAt) throw new AppError(409, 'BAD_STATE', 'This report is already closed.');
      if (b.suspendUserId && b.suspendUserId !== report.subjectId && b.suspendUserId !== report.reporterId) throw new AppError(409, 'WRONG_PERSON', 'You can only suspend someone named in this report.');
      const job = await tx.findOneOrFail(Job, { where: { id: report.jobId }, lock: { mode: 'pessimistic_write' } });
      if (canTransition(job.status, b.outcome) && job.status === 'disputed') {
        await tx.update(Job, job.id, { status: b.outcome, completedAt: b.outcome === 'completed' ? new Date() : null });
        if (b.outcome === 'completed') await tx.increment(WorkerProfile, { userId: job.workerId! }, 'jobsCompleted', 1);
      }
      await tx.update(Report, id, { resolution: b.note, resolvedAt: new Date() });
      if (b.suspendUserId) { await maySuspend(tx, admin, b.suspendUserId); await tx.update(User, b.suspendUserId, { suspendedAt: new Date() }); await tx.delete(RefreshToken, { userId: b.suspendUserId }); }
      await tx.insert(AuditLog, { actorId: admin.id, action: 'report.resolved', targetId: id, data: { ...b } });
      return job;
    });
    const parties = [job.clientId, job.workerId!];
    for (const p of parties) this.live.toUser(p, 'job:update', { jobId: job.id });
    await this.alerts.tell(parties.filter((p) => p !== b.suspendUserId), 'alertResolved', { title: job.title }, job.id);
    if (b.suspendUserId) this.live.disconnect(b.suspendUserId);
  }

  @Needs('support') @Get('stats')
  async stats() {
    const [users, workers, open, completed] = await Promise.all([this.db.getRepository(User).count(), this.db.getRepository(WorkerProfile).count(), this.db.getRepository(Job).countBy({ status: 'open' }), this.db.getRepository(Job).countBy({ status: 'completed' })]);
    return { users, workers, open, completed };
  }
}
