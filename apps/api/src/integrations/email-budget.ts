import { Injectable, Logger } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { ADMINS } from '../common/roles.js';
import { AppError } from '../common/http.js';
import { config } from '../config.js';
import { User } from '../db/entities.js';

/** Enough for a person with a bad connection. A stranger cannot use up everyone's emails, or fill someone's inbox. */
export const PER_ADDRESS = 8;
/** Mobile networks put many people behind one address, so this one is wide. */
export const PER_VISITOR = 40;
const WARN_AT = 0.8;
/** Support letters stop here, so the rest of the day's emails stay free for sign-in codes. */
const SUPPORT_SHARE = 0.5;
const REQUESTS_PER_ADDRESS = 5;
const REQUESTS_PER_VISITOR = 10;

/** Keeps the free daily allowance for the people who need it. Each count is one atomic statement, so parallel requests cannot slip past. */
@Injectable()
export class EmailBudget {
  private readonly log = new Logger('Email');
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService) {}

  private key(kind: string, value: string): string { return createHmac('sha256', config().OTP_PEPPER).update(`${kind}:${value}`).digest('hex'); }
  private async add(kind: string, value: string): Promise<number> {
    const key = this.key(kind, value);
    const [row] = await this.db.query(`INSERT INTO email_counts AS e ("day", "key", "sent") VALUES ((now() AT TIME ZONE 'utc')::date, $1, 1) ON CONFLICT ("day", "key") DO UPDATE SET "sent" = e."sent" + 1 RETURNING "sent"`, [key]) as [{ sent: number }];
    return row.sent;
  }

  /** Before a code goes out. Throws when this address, this visitor or the whole day is used up. */
  async take(to: string, visitor: string): Promise<void> {
    const enough = () => new AppError(429, 'EMAIL_LIMIT', 'Too many codes were sent today. Try again tomorrow.');
    if (await this.add('to', to) > PER_ADDRESS || await this.add('visitor', visitor) > PER_VISITOR) throw enough();
    if (await this.count() <= config().EMAIL_DAILY_LIMIT) return;
    if (!config().GOOGLE_CLIENT_ID) throw enough();
    throw new AppError(503, 'EMAIL_FULL', 'We cannot email more codes today. Continue with Google, or try again tomorrow.');
  }

  /** Before a help request is saved. */
  async takeRequest(email: string, visitor: string): Promise<void> {
    if (await this.add('request-to', email) > REQUESTS_PER_ADDRESS || await this.add('request-visitor', visitor) > REQUESTS_PER_VISITOR) throw new AppError(429, 'SUPPORT_LIMIT', 'You sent many requests today. We have them. Try again tomorrow.');
  }
  /** Counts one support letter, or says that today's share is used up. */
  async roomForSupport(): Promise<boolean> {
    if (await this.today() >= config().EMAIL_DAILY_LIMIT * SUPPORT_SHARE) return false;
    await this.count();
    return true;
  }
  async today(): Promise<number> {
    const [row] = await this.db.query(`SELECT "sent" FROM email_counts WHERE "day" = (now() AT TIME ZONE 'utc')::date AND "key" = $1`, [this.key('all', '')]) as Array<{ sent: number }>;
    return row?.sent ?? 0;
  }

  /** Counts one email of any kind, and warns staff once a day while there is still some left. */
  async count(): Promise<number> {
    const limit = config().EMAIL_DAILY_LIMIT;
    const sent = await this.add('all', '');
    if (sent === Math.ceil(limit * WARN_AT)) {
      this.log.warn(`${sent} of ${limit} emails used today`);
      const staff = await this.db.getRepository(User).find({ where: ADMINS, select: { id: true } });
      await this.alerts.tell(staff.map((s) => s.id), 'alertEmailLow', { n: String(sent), max: String(limit) }, null);
    }
    return sent;
  }
}
