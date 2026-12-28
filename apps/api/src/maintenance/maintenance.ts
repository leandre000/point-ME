import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { KEEP_MESSAGE_DAYS, KEEP_PLACE_DAYS, KEEP_TICKET_DAYS } from '@pointme/shared';
import { DataSource, In } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { BillingService } from '../billing/billing.js';
import { GoldService } from '../billing/gold.js';
import { JobsService } from '../jobs/jobs.js';
import { InvitesService } from '../invites/invites.js';
import { ChecksService } from '../checks/checks.js';
import { safeError } from '../common/safe-error.js';
import { config } from '../config.js';
import { JobPhoto, JobVoice } from '../db/entities.js';
import { StorageService } from '../integrations/storage.js';
import { ProblemsService } from '../problems/problems.js';
import { PasswordService } from '../auth/passwords.js';
import { SupportService } from '../support/support.js';
import { WaitsService } from '../users/waits.js';

const EVERY = 10 * 60_000;

/**
 * Housekeeping that no request triggers. It runs at start and every ten minutes, because free hosting sleeps and has no scheduler.
 * Each step is one conditional statement, so running it twice, or on two servers, changes nothing the second time.
 */
@Injectable()
export class MaintenanceService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Maintenance');
  private timer?: NodeJS.Timeout;
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService, private readonly billing: BillingService, private readonly invites: InvitesService, private readonly storage: StorageService, private readonly waits: WaitsService, private readonly support: SupportService, private readonly problems: ProblemsService, private readonly checks: ChecksService, private readonly passwords: PasswordService, private readonly gold: GoldService, private readonly jobs: JobsService) {}

  onApplicationBootstrap() {
    if (config().NODE_ENV === 'test') return;
    const tick = () => void this.run();
    tick();
    this.timer = setInterval(tick, EVERY);
    this.timer.unref();
  }
  onApplicationShutdown() { clearInterval(this.timer); }

  async run(): Promise<void> {
    for (const [name, step] of Object.entries({ problems: () => this.problems.watch(), oldProblems: () => this.problems.forgetOld(), expire: () => this.expireJobs(), reminders: () => this.remind(), checks: () => this.checks.remind(), invites: () => this.invites.settle(), oldChecks: () => this.checks.forgetOld(), oldTries: () => this.passwords.forgetTries(), payments: () => this.billing.settlePending(), goldPayments: () => this.gold.settlePending(), goldEnds: () => this.gold.remind(), jobAlerts: () => this.jobs.tellOthers(), places: () => this.forgetPlaces(), messages: () => this.forgetMessages(), logins: () => this.forgetLogins(), waits: () => this.waits.forgetOld(), support: () => this.support.sendWaiting(), requests: () => this.support.forgetOld(KEEP_TICKET_DAYS), copies: () => this.storage.copyFromDatabase(), files: () => this.storage.sweep() })) {
      try { const n = await step(); if (n) this.log.log(JSON.stringify({ step: name, rows: n })); } catch (e) { this.log.error(JSON.stringify({ step: name, error: safeError(e) })); }
    }
  }

  async expireJobs(): Promise<number> {
    const [rows] = await this.db.query(`UPDATE jobs SET status = 'expired' WHERE status = 'open' AND "expiresAt" <= now() RETURNING id, "clientId", title`) as [Array<{ id: string; clientId: string; title: string }>, number];
    for (const j of rows) await this.alerts.tell([j.clientId], 'alertExpired', { title: j.title }, j.id);
    return rows.length;
  }

  /** Once for each booked job, in the last three hours before it starts. A job agreed shortly before needs no reminder. */
  async remind(): Promise<number> {
    const [rows] = await this.db.query(`UPDATE jobs SET "remindedAt" = now() WHERE status = 'matched' AND "remindedAt" IS NULL AND "startsAt" > now() AND "startsAt" <= now() + interval '3 hours' AND "startsAt" - "matchedAt" > interval '4 hours' RETURNING id, "clientId", "workerId", title, to_char("startsAt" AT TIME ZONE 'Africa/Kigali', 'HH24:MI') AS time`) as [Array<{ id: string; clientId: string; workerId: string; title: string; time: string }>, number];
    for (const j of rows) await this.alerts.tell([j.clientId, j.workerId], 'alertReminder', { title: j.title, time: j.time }, j.id);
    return rows.length;
  }

  /** The exact place becomes a point about a kilometre wide, and photos and voice notes are deleted. The bucket cannot do this: Neon keeps lifecycle rules but does not run them. */
  async forgetPlaces(): Promise<number> {
    const old = `status IN ('completed', 'cancelled', 'expired') AND "createdAt" < now() - interval '${KEEP_PLACE_DAYS} days'`;
    let files = 0;
    for (const [entity, table, folder] of [[JobPhoto, 'job_photos', 'photos'], [JobVoice, 'job_voices', 'voices']] as const) {
      files += await this.db.transaction(async (tx) => {
        const rows = await tx.query(`SELECT id, storage FROM ${table} WHERE "jobId" IN (SELECT id FROM jobs WHERE ${old}) LIMIT 500`) as Array<{ id: string; storage: string }>;
        if (rows.length) await tx.delete(entity, { id: In(rows.map((r) => r.id)) });
        await this.storage.remove(tx, rows, folder);
        return rows.length;
      });
    }
    const [, n] = await this.db.query(`UPDATE jobs SET lat = round(lat::numeric, 2), lng = round(lng::numeric, 2) WHERE ${old} AND (lat <> round(lat::numeric, 2)::float8 OR lng <> round(lng::numeric, 2)::float8)`) as [unknown, number];
    return n + files;
  }

  async forgetMessages(): Promise<number> {
    const [, n] = await this.db.query(`DELETE FROM messages m USING jobs j WHERE m."jobId" = j.id AND j.status NOT IN ('matched', 'disputed') AND m."createdAt" < now() - interval '${KEEP_MESSAGE_DAYS} days'`) as [unknown, number];
    return n;
  }

  async forgetLogins(): Promise<number> {
    const [, codes] = await this.db.query(`DELETE FROM otp_codes WHERE "expiresAt" < now() - interval '1 day'`) as [unknown, number];
    await this.db.query(`DELETE FROM email_counts WHERE "day" < now() - interval '2 days'`);
    await this.db.query(`DELETE FROM google_codes WHERE "expiresAt" < now()`);
    const [, tokens] = await this.db.query(`DELETE FROM refresh_tokens WHERE "expiresAt" < now()`) as [unknown, number];
    return codes + tokens;
  }
}
