import type { MigrationInterface, QueryRunner } from 'typeorm';

/** PointMe Gold: its rules, the months people paid for, and job alerts that wait five minutes. New tables and new columns, so the previous release keeps working. */
export class Gold1798430000000 implements MigrationInterface {
  name = 'Gold1798430000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "gold_rules" ("id" integer NOT NULL DEFAULT 1, "on" boolean NOT NULL, "price" integer NOT NULL, CONSTRAINT "CHK_gold_rules_one" CHECK ("id" = 1), CONSTRAINT "PK_gold_rules" PRIMARY KEY ("id"))`);
    await q.query(`CREATE TABLE "gold_months" ("id" uuid NOT NULL, "userId" uuid NOT NULL, "price" integer NOT NULL, "discount" integer NOT NULL DEFAULT 0, "amount" integer NOT NULL, "provider" character varying(10) NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'pending', "startsAt" TIMESTAMP WITH TIME ZONE, "endsAt" TIMESTAMP WITH TIME ZONE, "remindedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_gold_months_half" CHECK ("discount" BETWEEN 0 AND 50), CONSTRAINT "PK_gold_months" PRIMARY KEY ("id"), CONSTRAINT "FK_gold_months_user" FOREIGN KEY ("userId") REFERENCES "users"("id"))`);
    await q.query(`CREATE INDEX "IDX_gold_months_user" ON "gold_months" ("userId", "endsAt")`);
    await q.query(`CREATE INDEX "IDX_gold_months_status" ON "gold_months" ("status", "createdAt")`);
    await q.query(`ALTER TABLE "jobs" ADD "tellLaterAt" TIMESTAMP WITH TIME ZONE`);
    await q.query(`ALTER TABLE "users" ADD "goldEndsAt" TIMESTAMP WITH TIME ZONE`);
    await q.query(`ALTER TABLE "support_tickets" ADD "priority" integer NOT NULL DEFAULT 0`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "support_tickets" DROP COLUMN "priority"`); await q.query(`ALTER TABLE "users" DROP COLUMN "goldEndsAt"`);
    await q.query(`ALTER TABLE "jobs" DROP COLUMN "tellLaterAt"`);
    await q.query(`DROP TABLE "gold_months"`); await q.query(`DROP TABLE "gold_rules"`);
  }
}
