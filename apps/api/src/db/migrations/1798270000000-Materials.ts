import type { MigrationInterface, QueryRunner } from 'typeorm';

/** How much of an offer's price is for materials. 0 means the worker did not say. Only adds, so the previous release keeps working. */
export class Materials1798270000000 implements MigrationInterface {
  name = 'Materials1798270000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "offers" ADD "materials" integer NOT NULL DEFAULT 0`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "offers" DROP COLUMN "materials"`);
  }
}
