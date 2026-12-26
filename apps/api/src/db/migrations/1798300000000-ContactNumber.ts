import type { MigrationInterface, QueryRunner } from 'typeorm';

/** A typed contact number, apart from the proven one, and a daily count of emails. Only adds, so the previous release keeps working. */
export class ContactNumber1798300000000 implements MigrationInterface {
  name = 'ContactNumber1798300000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "contactPhone" character varying(20)`);
    await q.query(`CREATE TABLE "email_counts" ("day" date NOT NULL, "key" character varying(64) NOT NULL, "sent" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_email_counts" PRIMARY KEY ("day", "key"))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "email_counts"`);
    await q.query(`ALTER TABLE "users" DROP COLUMN "contactPhone"`);
  }
}
