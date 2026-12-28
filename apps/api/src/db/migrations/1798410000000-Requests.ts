import type { MigrationInterface, QueryRunner } from 'typeorm';

/** When the person last opened a request, and when they cancelled it. New columns only: the previous release shows a cancelled request as solved. */
export class Requests1798410000000 implements MigrationInterface {
  name = 'Requests1798410000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "support_tickets" ADD "seenAt" TIMESTAMP WITH TIME ZONE, ADD "cancelledAt" TIMESTAMP WITH TIME ZONE`);
    // Answers that were already there are not new.
    await q.query(`UPDATE "support_tickets" SET "seenAt" = now()`);
  }

  async down(q: QueryRunner): Promise<void> { await q.query(`ALTER TABLE "support_tickets" DROP COLUMN "cancelledAt", DROP COLUMN "seenAt"`); }
}
