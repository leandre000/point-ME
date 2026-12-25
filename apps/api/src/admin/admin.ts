import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { resolveReportSchema } from '@pointme/shared';
import { DataSource, IsNull } from 'typeorm';
import { AdminOnly, CurrentUser } from '../common/auth.js';
import { AppError, ZBody } from '../common/http.js';
import { AuditLog, Job, RefreshToken, Report, User, WorkerProfile } from '../db/entities.js';

/** Staff tools. Every change writes an audit row in the same transaction. */
@ApiTags('admin') @ApiBearerAuth() @AdminOnly() @Controller('admin')
export class AdminController {
  constructor(private readonly db: DataSource) {}

  @Get('workers/pending')
  async pending() {
    const rows = await this.db.getRepository(WorkerProfile).find({ where: { idVerifiedAt: IsNull() }, relations: { user: true }, take: 100 });
    return rows.map((w) => ({ id: w.userId, name: w.user.name, phone: w.user.phone, headline: w.headline, skills: w.skills }));
  }

  /** Staff check the ID in person. PointMe records that it was checked and by whom, not the ID number. */
  @Post('workers/:id/verify') @HttpCode(204)
  async verify(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string) {
    await this.db.transaction(async (tx) => {
      const r = await tx.update(WorkerProfile, { userId: id }, { idVerifiedAt: new Date() });
      if (!r.affected) throw new AppError(404, 'NOT_FOUND', 'Worker not found.');
      await tx.insert(AuditLog, { actorId: admin.id, action: 'worker.verified', targetId: id, data: {} });
    });
  }

  @Get('reports') reports() { return this.db.getRepository(Report).find({ where: { resolvedAt: IsNull() }, relations: { job: true }, order: { createdAt: 'ASC' }, take: 100 }); }

  @Post('reports/:id/resolve') @HttpCode(204)
  async resolve(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(resolveReportSchema) b: { note: string; suspendUserId?: string; outcome: 'completed' | 'cancelled' }) {
    await this.db.transaction(async (tx) => {
      const report = await tx.findOneBy(Report, { id });
      if (!report) throw new AppError(404, 'NOT_FOUND', 'Report not found.');
      if (b.suspendUserId && b.suspendUserId !== report.subjectId && b.suspendUserId !== report.reporterId) throw new AppError(409, 'WRONG_PERSON', 'You can only suspend someone named in this report.');
      const job = await tx.findOneOrFail(Job, { where: { id: report.jobId }, lock: { mode: 'pessimistic_write' } });
      if (job.status === 'disputed') {
        await tx.update(Job, job.id, { status: b.outcome, completedAt: b.outcome === 'completed' ? new Date() : null });
        if (b.outcome === 'completed') await tx.increment(WorkerProfile, { userId: job.workerId! }, 'jobsCompleted', 1);
      }
      await tx.update(Report, id, { resolution: b.note, resolvedAt: new Date() });
      if (b.suspendUserId) { await tx.update(User, b.suspendUserId, { suspendedAt: new Date() }); await tx.delete(RefreshToken, { userId: b.suspendUserId }); }
      await tx.insert(AuditLog, { actorId: admin.id, action: 'report.resolved', targetId: id, data: { ...b } });
    });
  }

  @Get('stats')
  async stats() {
    const [users, workers, open, completed] = await Promise.all([this.db.getRepository(User).count(), this.db.getRepository(WorkerProfile).count(), this.db.getRepository(Job).countBy({ status: 'open' }), this.db.getRepository(Job).countBy({ status: 'completed' })]);
    return { users, workers, open, completed };
  }
}
