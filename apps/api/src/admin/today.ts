import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { atLeast, CATEGORIES, type CategoryId, type TodayKey, type TodayView } from '@pointme/shared';
import { DataSource } from 'typeorm';
import { CurrentUser, Needs } from '../common/auth.js';
import { MEMBER_SQL, roleOf } from '../common/roles.js';
import { User } from '../db/entities.js';

/** What waits, as a table and a condition. The date column says since when. Support sees only its own line. */
const WAITING: ReadonlyArray<readonly [TodayKey, string, string]> = [
  ['reports', 'reports', '"resolvedAt" IS NULL'], ['support', 'support_tickets', "status = 'new'"], ['checks', 'id_checks', "status = 'requested'"], ['late', 'id_checks', `status = 'booked' AND "meetAt" < now()`],
  ['endorsements', 'endorsement_reports', '"resolvedAt" IS NULL'], ['invites', 'invites', "state = 'checking'"], ['payments', 'payments', `status = 'failed' AND "createdAt" > now() - interval '7 days'`], ['errors', 'problems', `"createdAt" > now() - interval '1 day'`],
];
const KM = (a: string, b: string) => `6371 * 2 * asin(least(1, sqrt(power(sin(radians(${a}.lat - ${b}.lat) / 2), 2) + cos(radians(${b}.lat)) * cos(radians(${a}.lat)) * power(sin(radians(${a}.lng - ${b}.lng) / 2), 2))))`;
const needing = (needs: string) => `ARRAY[${CATEGORIES.filter((c) => c.needs === needs).map((c) => `'${c.id}'`).join(', ')}]::varchar[]`;
/** Nobody near who takes jobs now and may do this one: some services need an ID check, some a licence too. */
const nobody = (x: string) => `NOT EXISTS (SELECT 1 FROM worker_profiles w JOIN users u ON u.id = w."userId" WHERE w."isAvailable" AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND ${MEMBER_SQL} AND ${x}.category = ANY(w.skills) AND (${x}.category = ANY(${needing('open')}) OR w."idVerifiedAt" IS NOT NULL) AND (NOT ${x}.category = ANY(${needing('licence')}) OR ${x}.category = ANY(w.licences)) AND ${KM('w', x)} <= w."radiusKm")`;

/** The first page for staff: what needs someone, then how PointMe is doing. Numbers only. */
@ApiTags('admin') @ApiBearerAuth() @Needs('support') @Controller('admin')
export class TodayController {
  constructor(private readonly db: DataSource) {}

  @Get('today')
  async today(@CurrentUser() me: User): Promise<TodayView> {
    const mine = WAITING.filter(([key]) => key === 'support' || atLeast(roleOf(me), 'admin'));
    const [waiting, days, quiet] = await Promise.all([
      this.db.query(mine.map(([key, table, where]) => `SELECT '${key}' AS key, count(*)::int AS count, min("createdAt") AS since FROM ${table} WHERE ${where}`).join(' UNION ALL ')) as Promise<Array<{ key: TodayKey; count: number; since: Date | null }>>,
      this.db.query(`WITH d AS (SELECT generate_series((now() AT TIME ZONE 'Africa/Kigali')::date - 13, (now() AT TIME ZONE 'Africa/Kigali')::date, interval '1 day')::date AS day),
        seen AS (SELECT 'people' AS what, "createdAt" AS at FROM users u WHERE "deletedAt" IS NULL AND ${MEMBER_SQL} AND "createdAt" > now() - interval '15 days'
          UNION ALL SELECT 'posted', "createdAt" FROM jobs WHERE "createdAt" > now() - interval '15 days'
          UNION ALL SELECT 'answered', min("createdAt") FROM offers GROUP BY "jobId" HAVING min("createdAt") > now() - interval '15 days'
          UNION ALL SELECT 'finished', "completedAt" FROM jobs WHERE status = 'completed' AND "completedAt" > now() - interval '15 days')
        SELECT to_char(d.day, 'YYYY-MM-DD') AS day, ${['people', 'posted', 'answered', 'finished'].map((x) => `count(*) FILTER (WHERE what = '${x}')::int AS ${x}`).join(', ')}
        FROM d LEFT JOIN seen ON (seen.at AT TIME ZONE 'Africa/Kigali')::date = d.day GROUP BY d.day ORDER BY d.day`) as Promise<TodayView['days']>,
      this.db.query(`SELECT id, sum(jobs)::int AS jobs, sum(waiting)::int AS waiting FROM (SELECT j.category AS id, 1 AS jobs, 0 AS waiting FROM jobs j WHERE j.status = 'open' AND j."expiresAt" > now() AND ${nobody('j')}
        UNION ALL SELECT s.category, 0, 1 FROM service_waits s WHERE ${nobody('s')}) x GROUP BY id ORDER BY sum(jobs) + sum(waiting) DESC, id LIMIT 10`) as Promise<Array<{ id: CategoryId; jobs: number; waiting: number }>>,
    ]);
    return { waiting: mine.map(([key]) => waiting.find((w) => w.key === key)!).map((w) => ({ ...w, since: w.since?.toISOString() ?? null })), days, quiet };
  }
}
