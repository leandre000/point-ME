import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Passwords, wrong tries, and the devices of a super admin. New tables and one new column, so the previous release keeps working. */
export class Passwords1798420000000 implements MigrationInterface {
  name = 'Passwords1798420000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "passwords" ("userId" uuid NOT NULL, "hash" character varying(200) NOT NULL, "long" boolean NOT NULL, "changedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_passwords" PRIMARY KEY ("userId"), CONSTRAINT "FK_passwords_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE)`);
    await q.query(`CREATE TABLE "password_tries" ("key" character varying(64) NOT NULL, "tries" integer NOT NULL, "until" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_password_tries" PRIMARY KEY ("key"))`);
    await q.query(`CREATE TABLE "staff_devices" ("tokenHash" character varying(64) NOT NULL, "userId" uuid NOT NULL, "name" character varying(40) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "usedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_staff_devices" PRIMARY KEY ("tokenHash"), CONSTRAINT "FK_staff_devices_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE)`);
    await q.query(`CREATE INDEX "IDX_staff_devices_user" ON "staff_devices" ("userId")`);
    await q.query(`ALTER TABLE "refresh_tokens" ADD "staffAt" TIMESTAMP WITH TIME ZONE`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "refresh_tokens" DROP COLUMN "staffAt"`);
    await q.query(`DROP TABLE "staff_devices"`); await q.query(`DROP TABLE "password_tries"`); await q.query(`DROP TABLE "passwords"`);
  }
}
