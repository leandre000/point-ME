import { Injectable, Logger } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { DataSource, IsNull } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { AppError } from '../common/http.js';
import { config } from '../config.js';
import { User } from '../db/entities.js';

/** Enough for a person with a bad connection. A stranger cannot use up everyone's emails, or fill someone's inbox. */
export const PER_ADDRESS = 8;
/** Mobile networks put many people behind one address, so this one is wide. */
export const PER_VISITOR = 40;
const WARN_AT = 0.8;

/** Keeps the free daily allowance for the people who need it. Each count is one atomic statement, so parallel requests cannot slip past. */
@Injectable()
export class EmailBudget {
  private readonly log = new Logger('Email');
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService) {}

  private async add(kind: string, value: string): Promise<number> {
    const key = createHmac('sha256', config().OTP_PEPPER).update(`${kind}:${value}`).digest('hex');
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

  /** Counts one email of any kind, and warns staff once a day while there is still some left. */
  async count(): Promise<number> {
    const limit = config().EMAIL_DAILY_LIMIT;
    const sent = await this.add('all', '');
    if (sent === Math.ceil(limit * WARN_AT)) {
      this.log.warn(`${sent} of ${limit} emails used today`);
      const staff = await this.db.getRepository(User).find({ where: { isAdmin: true, deletedAt: IsNull(), suspendedAt: IsNull() }, select: { id: true } });
      await this.alerts.tell(staff.map((s) => s.id), 'alertEmailLow', { n: String(sent), max: String(limit) }, null);
    }
    return sent;
  }
}
