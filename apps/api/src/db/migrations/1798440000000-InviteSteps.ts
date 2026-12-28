import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The steps of the discount on Gold. One column that may be empty, so the previous release keeps working. The columns about points stay for old records. */
export class InviteSteps1798440000000 implements MigrationInterface {
  name = 'InviteSteps1798440000000';
  async up(q: QueryRunner): Promise<void> { await q.query(`ALTER TABLE "invite_rules" ADD "steps" jsonb`); }
  async down(q: QueryRunner): Promise<void> { await q.query(`ALTER TABLE "invite_rules" DROP COLUMN "steps"`); }
}
