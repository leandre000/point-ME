import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The previous release ignores both columns. A session without a start counts as old, so it can do nothing dangerous. */
export class Roles1798350000000 implements MigrationInterface {
  name = 'Roles1798350000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "role" character varying(10) NOT NULL DEFAULT 'member'`);
    await q.query(`UPDATE "users" SET "role" = 'admin' WHERE "isAdmin"`);
    await q.query(`ALTER TABLE "refresh_tokens" ADD "signedInAt" TIMESTAMP WITH TIME ZONE`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "refresh_tokens" DROP COLUMN "signedInAt"`);
    await q.query(`ALTER TABLE "users" DROP COLUMN "role"`);
  }
}
