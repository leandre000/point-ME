import { Controller, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { appRatingSchema, findRatingsSchema, RATE_ASK_DAYS, RATE_LOW, showRatingSchema, STAFF_PAGE, type AppRatingInput, type AppRatingView, type FindRatings, type PublicRatingsView, type StaffRatingRow, type StaffRatingsView } from '@pointme/shared';
import { DataSource } from 'typeorm';
import { CurrentUser, MembersOnly, Needs, Public } from '../common/auth.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { like } from '../common/sql.js';
import { AppRating, AuditLog, User } from '../db/entities.js';

/** Stars for PointMe itself. They never touch the reviews or the level of a worker. */
@Injectable()
export class RatingsService {
  constructor(private readonly db: DataSource) {}

  async mine(id: string): Promise<AppRatingView> {
    const r = await this.db.getRepository(AppRating).findOneBy({ userId: id });
    return { mine: r && { stars: r.stars, comment: r.comment, share: r.share } };
  }
  /** Other words were not seen by staff yet, so they are not public any more. */
  async save(id: string, { stars, comment, share }: AppRatingInput): Promise<AppRatingView> {
    await this.db.query(`INSERT INTO app_ratings ("userId", stars, comment, share) VALUES ($1, $2, $3, $4)
      ON CONFLICT ("userId") DO UPDATE SET stars = $2, comment = $3, share = $4, "updatedAt" = now(), shown = app_ratings.shown AND $4 AND app_ratings.comment = $3 AND app_ratings.stars = $2`, [id, stars, comment, share]);
    return this.mine(id);
  }
  /** May we ask now? A yes is written down in the same step, so two open screens ask once. */
  async ask(id: string): Promise<{ ask: boolean }> {
    const [rows] = await this.db.query(`UPDATE users u SET "rateAskedAt" = now() WHERE u.id = $1
      AND (u."rateAskedAt" IS NULL OR u."rateAskedAt" < now() - make_interval(days => $2))
      AND EXISTS (SELECT 1 FROM jobs j WHERE (j."clientId" = u.id OR j."workerId" = u.id) AND j.status = 'completed' AND j."completedAt" > greatest(now() - interval '14 days', coalesce(u."rateAskedAt", '-infinity')))
      AND NOT EXISTS (SELECT 1 FROM jobs j WHERE (j."clientId" = u.id OR j."workerId" = u.id) AND j.status IN ('matched', 'disputed'))
      AND NOT EXISTS (SELECT 1 FROM support_tickets s WHERE s."userId" = u.id AND s.status IN ('new', 'open'))
      AND NOT EXISTS (SELECT 1 FROM payments p WHERE p."userId" = u.id AND p.status = 'pending' AND p."createdAt" > now() - interval '1 day')
      AND NOT EXISTS (SELECT 1 FROM gold_months g WHERE g."userId" = u.id AND g.status = 'pending' AND g."createdAt" > now() - interval '1 day')
      AND NOT EXISTS (SELECT 1 FROM app_ratings r WHERE r."userId" = u.id AND r."updatedAt" > now() - make_interval(days => $2))
      RETURNING u.id`, [id, RATE_ASK_DAYS]);
    return { ask: rows.length > 0 };
  }

  /** The average is of everybody, never only of the comments that are shown. */
  async open(): Promise<PublicRatingsView> {
    const comments = await this.db.query(`SELECT r.id, split_part(u.name, ' ', 1) AS name, r.stars, r.comment FROM app_ratings r JOIN users u ON u.id = r."userId" WHERE r.shown AND r.share AND r.comment <> '' AND u."deletedAt" IS NULL ORDER BY r."updatedAt" DESC LIMIT 6`);
    return { ...await this.total(), comments };
  }
  private async total(): Promise<{ average: number; count: number }> {
    const [n] = await this.db.query('SELECT coalesce(round(avg(stars), 1), 0)::float AS average, count(*)::int AS count FROM app_ratings');
    return n;
  }
  async summary(): Promise<StaffRatingsView> {
    const months = await this.db.query(`SELECT to_char("updatedAt" AT TIME ZONE 'Africa/Kigali', 'YYYY-MM') AS month, round(avg(stars), 1)::float AS average, count(*)::int AS count FROM app_ratings WHERE "updatedAt" > now() - interval '6 months' GROUP BY 1 ORDER BY 1`);
    return { ...await this.total(), months };
  }
  async list(f: FindRatings): Promise<StaffRatingRow[]> {
    const find = this.db.getRepository(AppRating).createQueryBuilder('r').innerJoinAndSelect('r.user', 'u').limit(STAFF_PAGE).offset((f.page - 1) * STAFF_PAGE);
    if (f.sort === 'low') find.orderBy('r.stars', 'ASC').addOrderBy('r.updatedAt', 'DESC'); else find.orderBy('r.updatedAt', f.sort === 'new' ? 'DESC' : 'ASC');
    find.addOrderBy('r.id');
    if (f.q) find.andWhere('(u.name ILIKE :q OR r.comment ILIKE :q)', { q: like(f.q) });
    if (f.show === 'comment') find.andWhere(`r.comment <> ''`);
    if (f.show === 'low') find.andWhere('r.stars <= :low', { low: RATE_LOW });
    if (f.show === 'may') find.andWhere(`r.share AND NOT r.shown AND r.comment <> ''`);
    if (f.show === 'shown') find.andWhere('r.shown');
    return (await find.getMany()).map((r) => ({ id: r.id, name: r.user.name, stars: r.stars, comment: r.comment, share: r.share, shown: r.shown, updatedAt: r.updatedAt.toISOString() }));
  }
  /** Only what the person allowed to be public, and only with words in it. */
  async show(staff: User, id: string, on: boolean, note: string): Promise<{ shown: boolean }> {
    await this.db.transaction(async (tx) => {
      const r = await tx.findOne(AppRating, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!r) throw new AppError(404, 'NOT_FOUND', 'Rating not found.');
      if (on && !(r.share && r.comment)) throw new AppError(409, 'NOT_ALLOWED', 'This person did not allow it.');
      if (r.shown === on) return;
      await tx.update(AppRating, r.userId, { shown: on });
      await tx.insert(AuditLog, { actorId: staff.id, action: on ? 'rating.shown' : 'rating.hidden', targetId: r.id, data: { note } });
    });
    return { shown: on };
  }
}

@MembersOnly() @ApiTags('users') @ApiBearerAuth() @Controller('me/rating')
export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}
  @Get() mine(@CurrentUser() u: User) { return this.ratings.mine(u.id); }
  @Put() @Throttle({ default: { limit: 10, ttl: 60_000 } }) save(@CurrentUser() u: User, @ZBody(appRatingSchema) b: AppRatingInput) { return this.ratings.save(u.id, b); }
  @Post('ask') @HttpCode(200) ask(@CurrentUser() u: User) { return this.ratings.ask(u.id); }
}
@ApiTags('users') @Public() @Controller('public/ratings')
export class PublicRatingsController {
  constructor(private readonly ratings: RatingsService) {}
  @Get() open() { return this.ratings.open(); }
}
@ApiTags('admin') @ApiBearerAuth() @Needs('support') @Controller('admin/ratings')
export class StaffRatingsController {
  constructor(private readonly ratings: RatingsService) {}
  @Get() summary() { return this.ratings.summary(); }
  @Get('comments') list(@ZQuery(findRatingsSchema) f: FindRatings) { return this.ratings.list(f); }
  @Needs('admin') @Post(':id/show') @HttpCode(200) show(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(showRatingSchema) b: { on: boolean; reason: string }) { return this.ratings.show(u, id, b.on, b.reason); }
}
