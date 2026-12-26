import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Profile details and photo, blocked people, signed-in devices and reminders. Only adds, so the previous release keeps working. */
export class Account1798330000000 implements MigrationInterface {
  name = 'Account1798330000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "area" character varying(60), ADD "languages" character varying(2) array NOT NULL DEFAULT '{}', ADD "photoId" uuid, ADD "mutedAlerts" character varying(10) array NOT NULL DEFAULT '{}'`);
    await q.query(`ALTER TABLE "worker_profiles" ADD "hours" jsonb`);
    await q.query(`ALTER TABLE "jobs" ADD "remindedAt" TIMESTAMP WITH TIME ZONE`);
    await q.query(`ALTER TABLE "refresh_tokens" ADD "device" character varying(40) NOT NULL DEFAULT '', ADD "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
    await q.query(`ALTER TABLE "push_tokens" ADD "familyId" uuid`);
    await q.query(`CREATE TABLE "user_photos" ("id" uuid NOT NULL, "userId" uuid NOT NULL, "storage" character varying(4) NOT NULL, "data" bytea, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_user_photos" PRIMARY KEY ("id"))`);
    await q.query(`CREATE INDEX "IDX_user_photos_user" ON "user_photos" ("userId")`);
    await q.query(`ALTER TABLE "user_photos" ADD CONSTRAINT "FK_user_photos_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`CREATE TABLE "blocks" ("blockerId" uuid NOT NULL, "blockedId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_blocks" PRIMARY KEY ("blockerId", "blockedId"))`);
    await q.query(`CREATE INDEX "IDX_blocks_blocked" ON "blocks" ("blockedId")`);
    await q.query(`ALTER TABLE "blocks" ADD CONSTRAINT "FK_blocks_blocker" FOREIGN KEY ("blockerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`ALTER TABLE "blocks" ADD CONSTRAINT "FK_blocks_blocked" FOREIGN KEY ("blockedId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "blocks"`);
    await q.query(`DROP TABLE "user_photos"`);
    await q.query(`ALTER TABLE "push_tokens" DROP COLUMN "familyId"`);
    await q.query(`ALTER TABLE "refresh_tokens" DROP COLUMN "createdAt", DROP COLUMN "device"`);
    await q.query(`ALTER TABLE "jobs" DROP COLUMN "remindedAt"`);
    await q.query(`ALTER TABLE "worker_profiles" DROP COLUMN "hours"`);
    await q.query(`ALTER TABLE "users" DROP COLUMN "mutedAlerts", DROP COLUMN "photoId", DROP COLUMN "languages", DROP COLUMN "area"`);
  }
}
