import { Controller, Delete, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { approximate, FREE_WORKER_JOBS, inServiceArea, nearbySchema, needsPlan, presignSchema, pushTokenSchema, trustLevel, updateMeSchema, workerProfileSchema, type CategoryId, type MeView, type PersonView, type WorkerProfileInput } from '@pointme/shared';
import { DataSource, In, Repository } from 'typeorm';
import { BillingService } from '../billing/billing.js';
import { CurrentUser } from '../common/auth.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { AuditLog, Job, Message, OtpCode, Payment, PushToken, RefreshToken, Review, User, WorkerProfile } from '../db/entities.js';
import { StorageService } from '../integrations/integrations.js';

export function personView(u: User): PersonView {
  const w = u.worker;
  const ratingAvg = w?.ratingCount ? Math.round((w.ratingSum / w.ratingCount) * 10) / 10 : 0;
  const base = { ratingAvg, ratingCount: w?.ratingCount ?? 0, jobsCompleted: w?.jobsCompleted ?? 0, idVerified: Boolean(w?.idVerifiedAt) };
  return { id: u.id, name: u.name || 'New member', headline: w?.headline ?? null, ...base, trustLevel: trustLevel(base) };
}

/** Straight-line distance in km. Swap for PostGIS when one query scans more than about 50,000 rows. */
export const distanceSql = (alias: string) => `6371 * 2 * asin(least(1, sqrt(power(sin(radians(${alias}.lat - :lat) / 2), 2) + cos(radians(:lat)) * cos(radians(${alias}.lat)) * power(sin(radians(${alias}.lng - :lng) / 2), 2))))`;
/** Cheap index-friendly box applied before the exact distance. */
export const boxSql = (alias: string) => `${alias}.lat BETWEEN :lat - :r / 111.0 AND :lat + :r / 111.0 AND ${alias}.lng BETWEEN :lng - :r / 110.0 AND :lng + :r / 110.0`;

export interface Nearby { lat: number; lng: number; radiusKm: number; category?: CategoryId }

@Injectable()
export class UsersService {
  constructor(private readonly db: DataSource, private readonly billing: BillingService, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(WorkerProfile) private readonly workers: Repository<WorkerProfile>) {}

  async me(id: string): Promise<MeView> {
    const u = await this.users.findOneOrFail({ where: { id }, relations: { worker: true } });
    const sub = await this.billing.active(id);
    const w = u.worker;
    const done = w?.jobsCompleted ?? 0;
    return {
      id, phone: u.phone, name: u.name, email: u.email, locale: u.locale, isAdmin: u.isAdmin,
      worker: w ? { ...personView(u), skills: w.skills, lat: w.lat, lng: w.lng, radiusKm: w.radiusKm, isAvailable: w.isAvailable } : null,
      plan: sub ? { id: sub.plan, endsAt: sub.endsAt.toISOString() } : null,
      freeJobsLeft: Math.max(0, FREE_WORKER_JOBS - done), needsPlan: Boolean(w) && needsPlan(done, sub?.endsAt ?? null),
    };
  }

  async upsertWorker(user: User, p: WorkerProfileInput): Promise<MeView> {
    if (!user.name) throw new AppError(409, 'NAME_REQUIRED', 'Add your name first so clients know who is coming.');
    if (!inServiceArea(p)) throw new AppError(409, 'OUT_OF_AREA', 'PointMe is only open in Kigali for now.');
    await this.workers.upsert({ userId: user.id, ...p }, ['userId']);
    return this.me(user.id);
  }

  async nearbyWorkers(viewerId: string, q: Nearby) {
    const qb = this.workers.createQueryBuilder('w').innerJoinAndSelect('w.user', 'u')
      .where(boxSql('w')).andWhere(`${distanceSql('w')} <= :r`).andWhere('w."isAvailable" AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND w."userId" <> :viewerId')
      .setParameters({ lat: q.lat, lng: q.lng, r: q.radiusKm, viewerId }).take(50);
    if (q.category) qb.andWhere(':category = ANY(w.skills)', { category: q.category });
    return (await qb.getMany()).map((w) => ({ ...personView(Object.assign(w.user, { worker: w })), skills: w.skills, ...approximate(w) }));
  }

  async profile(id: string) {
    const u = await this.users.findOne({ where: { id }, relations: { worker: true } });
    if (!u || u.deletedAt) throw new AppError(404, 'NOT_FOUND', 'Profile not found.');
    const reviews = await this.db.getRepository(Review).find({ where: { subjectId: id }, order: { createdAt: 'DESC' }, take: 20, select: { id: true, stars: true, comment: true, createdAt: true } });
    return { ...personView(u), skills: u.worker?.skills ?? [], reviews };
  }

  /** Data access right: everything we hold that the person gave us. */
  async exportData(id: string) {
    const [me, jobs, messages, reviews, payments] = await Promise.all([this.me(id), this.db.getRepository(Job).findBy([{ clientId: id }, { workerId: id }]), this.db.getRepository(Message).findBy({ senderId: id }), this.db.getRepository(Review).findBy({ authorId: id }), this.db.getRepository(Payment).findBy({ userId: id })]);
    return { exportedAt: new Date(), me, jobs, messages, reviews, payments };
  }

  /** Erasure right: identity is removed; job and payment records stay without a name for accounting and safety. */
  async erase(user: User): Promise<void> {
    await this.db.transaction(async (tx) => {
      const live = await tx.countBy(Job, [{ clientId: user.id, status: In(['matched', 'disputed']) }, { workerId: user.id, status: In(['matched', 'disputed']) }]);
      if (live) throw new AppError(409, 'ACTIVE_JOB', 'Finish or cancel your current job before deleting your account.');
      await tx.update(Job, { clientId: user.id, status: 'open' }, { status: 'cancelled' });
      await tx.update(Job, { clientId: user.id }, { description: '', lat: 0, lng: 0, area: 'removed' });
      await tx.update(Message, { senderId: user.id }, { body: '[deleted]' });
      await tx.delete(RefreshToken, { userId: user.id });
      await tx.delete(PushToken, { userId: user.id });
      await tx.delete(WorkerProfile, { userId: user.id });
      await tx.delete(OtpCode, { phone: user.phone });
      await tx.update(User, user.id, { phone: `x${user.id.slice(0, 18)}`, name: 'Deleted member', email: null, deletedAt: new Date() });
      await tx.insert(AuditLog, { actorId: user.id, action: 'account.erased', targetId: user.id, data: {} });
    });
  }
}

@ApiTags('people') @ApiBearerAuth() @Controller()
export class UsersController {
  constructor(private readonly svc: UsersService, private readonly storage: StorageService, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(PushToken) private readonly tokens: Repository<PushToken>) {}
  @Get('me') me(@CurrentUser() u: User) { return this.svc.me(u.id); }
  @Patch('me') async update(@CurrentUser() u: User, @ZBody(updateMeSchema) b: Partial<User>) { if (Object.keys(b).length) await this.users.update(u.id, b); return this.svc.me(u.id); }
  @Get('me/export') export(@CurrentUser() u: User) { return this.svc.exportData(u.id); }
  @Delete('me') @HttpCode(204) erase(@CurrentUser() u: User) { return this.svc.erase(u); }
  @Put('me/worker') worker(@CurrentUser() u: User, @ZBody(workerProfileSchema) b: WorkerProfileInput) { return this.svc.upsertWorker(u, b); }
  @Post('me/push-tokens') @HttpCode(204) async push(@CurrentUser() u: User, @ZBody(pushTokenSchema) b: { token: string }) { await this.tokens.save({ token: b.token, userId: u.id }); }
  @Post('files/presign') presign(@CurrentUser() u: User, @ZBody(presignSchema) b: { contentType: string; bytes: number }) { return this.storage.presign(u.id, b.contentType, b.bytes); }
  @Get('workers/nearby') nearby(@CurrentUser() u: User, @ZQuery(nearbySchema) q: Nearby) { return this.svc.nearbyWorkers(u.id, q); }
  @Get('people/:id') profile(@Param('id', ParseUUIDPipe) id: string) { return this.svc.profile(id); }
}
