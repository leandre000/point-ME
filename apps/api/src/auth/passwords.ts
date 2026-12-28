import { hash as argon, verify as argonVerify } from '@node-rs/argon2';
import { Injectable } from '@nestjs/common';
import { SUPER_PASSWORD_MIN } from '@pointme/shared';
import { createHmac } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { AppError } from '../common/http.js';
import { config } from '../config.js';
import { Password } from '../db/entities.js';

/** Argon2id with 19 MB and two rounds, the least OWASP advises, because the server has half a gigabyte and a small part of a processor. One at a time, so many sign-ins together cannot fill the memory. */
const COST = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
const LINE = 40;
/** Wrong tries in a quarter of an hour. Many people share one address on mobile networks, so that limit is wider. */
export const TRIES_PER_ACCOUNT = 10;
export const TRIES_PER_VISITOR = 60;

@Injectable()
export class PasswordService {
  private queue: Promise<unknown> = Promise.resolve();
  private waiting = 0;
  private empty?: Promise<string>;
  constructor(private readonly db: DataSource) {}

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    if (this.waiting >= LINE) throw new AppError(503, 'BUSY', 'Many people are signing in. Try again in a moment.');
    this.waiting++;
    const next = this.queue.then(work).finally(() => { this.waiting--; });
    this.queue = next.catch(() => undefined);
    return next;
  }

  async save(tx: EntityManager, userId: string, password: string): Promise<void> {
    await tx.upsert(Password, { userId, hash: await this.inTurn(() => argon(password, COST)), long: [...password].length >= SUPER_PASSWORD_MIN, changedAt: new Date() }, ['userId']);
  }
  of(userId: string): Promise<Password | null> { return this.db.getRepository(Password).findOneBy({ userId }); }

  /** Without an account or a password it still does the same work, so the time of an answer says nothing. */
  async matches(userId: string | null, password: string): Promise<boolean> {
    const row = userId ? await this.of(userId) : null;
    this.empty ??= argon('nobody has this password', COST);
    const known = row?.hash ?? await this.empty;
    return await this.inTurn(() => argonVerify(known, password)) && row !== null;
  }

  private key(kind: string, value: string): string { return createHmac('sha256', config().OTP_PEPPER).update(`try:${kind}:${value}`).digest('hex'); }
  /** Counted before the check, in one statement, so guesses sent together cannot slip past. An address without an account counts the same. */
  async countTry(email: string, visitor: string): Promise<void> {
    for (const [key, most] of [[this.key('account', email), TRIES_PER_ACCOUNT], [this.key('visitor', visitor), TRIES_PER_VISITOR]] as const) {
      const [row] = await this.db.query(`INSERT INTO password_tries AS p ("key", "tries", "until") VALUES ($1, 1, now() + interval '15 minutes') ON CONFLICT ("key") DO UPDATE SET "tries" = CASE WHEN p."until" < now() THEN 1 ELSE p."tries" + 1 END, "until" = CASE WHEN p."until" < now() THEN now() + interval '15 minutes' ELSE p."until" END RETURNING "tries"`, [key]) as [{ tries: number }];
      if (row.tries > most) throw new AppError(429, 'PASSWORD_TRIES', 'Too many tries. Wait 15 minutes, or sign in with a code by email.');
    }
  }
  /** The right password: only wrong ones stay counted. */
  async forgive(email: string, visitor: string): Promise<void> {
    await this.db.query(`DELETE FROM password_tries WHERE "key" = $1`, [this.key('account', email)]);
    await this.db.query(`UPDATE password_tries SET "tries" = greatest(0, "tries" - 1) WHERE "key" = $1`, [this.key('visitor', visitor)]);
  }
  async forgetTries(): Promise<number> { const [, n] = await this.db.query(`DELETE FROM password_tries WHERE "until" < now()`) as [unknown, number]; return n; }
}
