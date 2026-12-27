import { Controller, HttpCode, Injectable, Logger, OnApplicationBootstrap, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { problemSchema, type ProblemInput, type ProblemView } from '@pointme/shared';
import { DataSource } from 'typeorm';
import { Public } from '../common/auth.js';
import { ZBody } from '../common/http.js';
import { safeError } from '../common/safe-error.js';
import { config, VERSION } from '../config.js';
import { Problem } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { EmailService } from '../integrations/integrations.js';

const KEEP_DAYS = 30;
/** Anyone can send a report, so strangers cannot fill the table. */
const REPORTS_PER_DAY = 500;
/** In the last quarter of an hour. Reports from outside can be invented, so it takes many more of them. */
const MANY = { server: 5, apps: 25 };

/** Dates staff need and nothing else knows: the last backup, the last release, the last warning. */
type Mark = 'backup' | 'release' | 'warning';

@Injectable()
export class ProblemsService implements OnApplicationBootstrap {
  private readonly log = new Logger('Problems');
  constructor(private readonly db: DataSource, private readonly budget: EmailBudget, private readonly email: EmailService) {}

  async onApplicationBootstrap() {
    // The server also restarts after a rest. Only a new version counts as a release.
    await this.db.query(`INSERT INTO marks ("key", "at", "note") VALUES ('release', now(), $1) ON CONFLICT ("key") DO UPDATE SET "at" = now(), "note" = $1 WHERE marks."note" <> $1`, [VERSION]).catch((e: unknown) => this.log.warn(JSON.stringify(safeError(e))));
  }

  /** Never throws: a failure while saving a failure must not reach the person. */
  async keep(source: ProblemView['source'], p: Omit<ProblemInput, 'source'>): Promise<void> {
    await this.db.getRepository(Problem).insert({ ...p, requestId: p.requestId ?? null, source }).catch((e: unknown) => this.log.error(JSON.stringify(safeError(e))));
  }
  async report(b: ProblemInput): Promise<void> {
    const [row] = await this.db.query(`SELECT count(*)::int AS n FROM problems WHERE source <> 'server' AND "createdAt" > now() - interval '1 day'`) as [{ n: number }];
    if (row.n < REPORTS_PER_DAY) await this.keep(b.source, b);
  }

  async mark(key: Mark): Promise<string | null> {
    const [row] = await this.db.query('SELECT "at" FROM marks WHERE "key" = $1', [key]) as Array<{ at: Date }>;
    return row?.at.toISOString() ?? null;
  }
  async recent(): Promise<{ problemsToday: number; problems: ProblemView[] }> {
    const repo = this.db.getRepository(Problem);
    const [today] = await this.db.query(`SELECT count(*)::int AS n FROM problems WHERE "createdAt" > now() - interval '1 day'`) as [{ n: number }];
    return { problemsToday: today.n, problems: (await repo.find({ order: { createdAt: 'DESC' }, take: 50 })).map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })) };
  }

  /** Emails the super admin when errors rise suddenly, at most once an hour, also with two servers. */
  async watch(): Promise<number> {
    const to = config().SUPER_ADMIN_EMAIL;
    if (!to) return 0;
    const [now] = await this.db.query(`SELECT count(*) FILTER (WHERE late AND source = 'server')::int AS server, count(*) FILTER (WHERE late AND source <> 'server')::int AS apps, count(*) FILTER (WHERE NOT late)::float / 95 AS usual
      FROM (SELECT source, "createdAt" > now() - interval '15 minutes' AS late FROM problems WHERE "createdAt" > now() - interval '1 day') p`) as [{ server: number; apps: number; usual: number }];
    if ((now.server < MANY.server && now.apps < MANY.apps) || now.server + now.apps <= 3 * now.usual) return 0;
    const mine = await this.db.query(`INSERT INTO marks ("key", "at", "note") VALUES ('warning', now(), '') ON CONFLICT ("key") DO UPDATE SET "at" = now() WHERE marks."at" < now() - interval '1 hour' RETURNING "key"`) as unknown[];
    if (!mine.length) return 0;
    const top = await this.db.query(`SELECT source, what, place, count(*)::int AS n FROM problems WHERE "createdAt" > now() - interval '15 minutes' GROUP BY 1, 2, 3 ORDER BY n DESC LIMIT 5`) as Array<{ source: string; what: string; place: string; n: number }>;
    await this.budget.count();
    const sent = await this.email.send(to, `PointMe: ${now.server + now.apps} errors in 15 minutes`, [`Server: ${now.server}. Website and app: ${now.apps}.`, '', ...top.map((t) => `${t.n} x ${t.source}: ${t.what}, ${t.place}`), '', 'Open Admin, then System, for the request IDs. What to do: docs/RUNBOOK.md.', 'You get this email at most once an hour.'].join('\n'));
    // Not sent, so the next round tries again.
    if (!sent) await this.db.query(`DELETE FROM marks WHERE "key" = 'warning'`);
    return sent ? 1 : 0;
  }
  async forgetOld(): Promise<number> {
    const [, n] = await this.db.query(`DELETE FROM problems WHERE "createdAt" < now() - interval '${KEEP_DAYS} days'`) as [unknown, number];
    return n;
  }
}

/** Works signed out, because the app can also fail there. */
@ApiTags('problems') @Public() @Controller('problems')
export class ProblemsController {
  constructor(private readonly svc: ProblemsService) {}
  @Post() @HttpCode(204) @Throttle({ default: { limit: 5, ttl: 60_000 } })
  report(@ZBody(problemSchema) b: ProblemInput) { return this.svc.report(b); }
}
