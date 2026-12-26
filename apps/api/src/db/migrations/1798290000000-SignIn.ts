import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Sign in by phone, email or Google. Only adds and loosens, so the previous release keeps working. */
export class SignIn1798290000000 implements MigrationInterface {
  name = 'SignIn1798290000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ALTER COLUMN "phone" DROP NOT NULL`);
    await q.query(`ALTER TABLE "users" ADD "loginEmail" character varying(254), ADD "googleId" character varying(255)`);
    await q.query(`ALTER TABLE "users" ADD CONSTRAINT "UQ_users_login_email" UNIQUE ("loginEmail"), ADD CONSTRAINT "UQ_users_google_id" UNIQUE ("googleId")`);
    await q.query(`ALTER TABLE "otp_codes" ALTER COLUMN "phone" TYPE character varying(254)`);
    await q.query(`CREATE TABLE "google_codes" ("codeHash" character varying(64) NOT NULL, "challenge" character varying(64) NOT NULL, "googleId" character varying(255) NOT NULL, "email" character varying(254), "ownsEmail" boolean NOT NULL, "name" character varying(60) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_google_codes" PRIMARY KEY ("codeHash"))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "google_codes"`);
    await q.query(`DELETE FROM "otp_codes" WHERE length("phone") > 20`);
    await q.query(`ALTER TABLE "otp_codes" ALTER COLUMN "phone" TYPE character varying(20)`);
    await q.query(`ALTER TABLE "users" DROP COLUMN "googleId", DROP COLUMN "loginEmail"`);
    // The older release needs a value here. It is not a number, so nobody can sign in with it.
    await q.query(`UPDATE "users" SET "phone" = 'n' || left(replace("id"::text, '-', ''), 19) WHERE "phone" IS NULL`);
    await q.query(`ALTER TABLE "users" ALTER COLUMN "phone" SET NOT NULL`);
  }
}
