import { Controller, Delete, Get, HttpCode, Injectable, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { approximate, getCategory, inServiceArea, KEEP_PLACE_DAYS, mayOffer, waitSchema, type CategoryId, type WaitInput } from '@pointme/shared';
import { DataSource } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { CurrentUser, MembersOnly } from '../common/auth.js';
import { AppError, ZBody } from '../common/http.js';
import { roleOf } from '../common/roles.js';
import { ServiceWait, User, WorkerProfile } from '../db/entities.js';

/** Tells a person when someone near them starts to offer a service that nobody offered when they looked. */
@Injectable()
export class WaitsService {
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService) {}

  async list(userId: string): Promise<CategoryId[]> { return (await this.db.getRepository(ServiceWait).findBy({ userId })).map((w) => w.category); }

  async add(userId: string, w: WaitInput): Promise<void> {
    if (!inServiceArea(w)) throw new AppError(409, 'OUT_OF_AREA', 'PointMe is only open in Kigali for now.');
    // The neighbourhood is enough to find someone near, so the exact place is not kept.
    await this.db.getRepository(ServiceWait).upsert({ userId, ...w, ...approximate(w), createdAt: new Date() }, ['userId', 'category']);
  }
  async remove(userId: string, category: string): Promise<void> { await this.db.query('DELETE FROM service_waits WHERE "userId" = $1 AND category = $2', [userId, category]); }

  /** Called when a worker saves a profile or passes a check. Only counts services they may already answer, so the alert is never empty. */
  async tellAbout(workerId: string): Promise<void> {
    const w = await this.db.getRepository(WorkerProfile).findOne({ where: { userId: workerId }, relations: { user: true } });
    if (!w?.isAvailable || w.user.suspendedAt || roleOf(w.user) !== 'member') return;
    const ready = w.skills.filter((s) => mayOffer(s, { idVerified: Boolean(w.idVerifiedAt), licences: w.licences }));
    // Deleting first means two saves at once cannot tell the same person twice.
    const [rows] = await this.db.query(
      `DELETE FROM service_waits s WHERE s.category = ANY($1) AND s."userId" <> $2 AND 6371 * 2 * asin(least(1, sqrt(power(sin(radians(s.lat - $3) / 2), 2) + cos(radians($3)) * cos(radians(s.lat)) * power(sin(radians(s.lng - $4) / 2), 2)))) <= greatest(s."radiusKm", $5) RETURNING s."userId", s.category`,
      [ready, workerId, w.lat, w.lng, w.radiusKm]) as [Array<{ userId: string; category: CategoryId }>, number];
    if (!rows.length) return;
    const people = new Map((await this.db.getRepository(User).findBy(rows.map((r) => ({ id: r.userId })))).map((u) => [u.id, u]));
    for (const r of rows) { const u = people.get(r.userId); if (u) await this.alerts.tell([u.id], 'alertServiceHere', { service: getCategory(r.category).label[u.locale], kind: r.category }, null); }
  }

  async forgetOld(): Promise<number> {
    const [, n] = await this.db.query(`DELETE FROM service_waits WHERE "createdAt" < now() - interval '${KEEP_PLACE_DAYS} days'`) as [unknown, number];
    return n;
  }
}

@MembersOnly() @ApiTags('people') @ApiBearerAuth() @Controller('me/waits')
export class WaitsController {
  constructor(private readonly svc: WaitsService) {}
  @Get() list(@CurrentUser() u: User) { return this.svc.list(u.id); }
  @Post() @HttpCode(204) add(@CurrentUser() u: User, @ZBody(waitSchema) b: WaitInput) { return this.svc.add(u.id, b); }
  @Delete(':category') @HttpCode(204) remove(@CurrentUser() u: User, @Param('category') category: string) { return this.svc.remove(u.id, category); }
}
