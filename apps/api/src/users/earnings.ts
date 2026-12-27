import { type EarningPeriod, type EarningsView } from '@pointme/shared';
import type { DataSource } from 'typeorm';

/** Days and months are those of Kigali. "All" counts everything and draws the last 12 months. */
const SHAPE: Record<EarningPeriod, { unit: 'day' | 'month'; bars: number }> = { week: { unit: 'day', bars: 7 }, month: { unit: 'day', bars: 30 }, all: { unit: 'month', bars: 12 } };
const DONE = `FROM jobs WHERE "workerId" = $1 AND status = 'completed' AND "completedAt" IS NOT NULL`;
const TODAY = `(now() AT TIME ZONE 'Africa/Kigali')`;
const WHEN = `("completedAt" AT TIME ZONE 'Africa/Kigali')`;

/** What the worker and their clients agreed for finished jobs. PointMe never holds this money. */
export async function earningsOf(db: DataSource, workerId: string, period: EarningPeriod): Promise<EarningsView> {
  const { unit, bars } = SHAPE[period];
  const since = period === 'all' ? '' : ` AND ${WHEN} >= ${TODAY}::date - ${bars - 1}`;
  const [[sum], drawn, jobs] = await Promise.all([
    db.query(`SELECT count(*)::int AS jobs, coalesce(sum("agreedPrice"), 0)::int AS earned ${DONE}${since}`, [workerId]),
    db.query(`SELECT to_char(b.at, 'YYYY-MM-DD') AS "from", coalesce(d.earned, 0)::int AS earned FROM generate_series(date_trunc('${unit}', ${TODAY}) - interval '${bars - 1} ${unit}', date_trunc('${unit}', ${TODAY}), interval '1 ${unit}') AS b(at)
      LEFT JOIN (SELECT date_trunc('${unit}', ${WHEN}) AS at, sum("agreedPrice") AS earned ${DONE} GROUP BY 1) d USING (at) ORDER BY 1`, [workerId]),
    db.query(`SELECT id, title, category, "agreedPrice" AS price, "completedAt" AS "finishedAt" ${DONE}${since} ORDER BY "completedAt" DESC LIMIT 50`, [workerId]),
  ]) as [[{ jobs: number; earned: number }], EarningsView['bars'], EarningsView['list']];
  return { period, ...sum, bars: drawn, list: jobs };
}
