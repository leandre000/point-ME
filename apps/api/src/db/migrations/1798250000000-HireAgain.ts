import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Saved workers, asking for one by name, and a chosen start time. Only adds, so the previous release keeps working. */
export class HireAgain1798250000000 implements MigrationInterface {
  name = 'HireAgain1798250000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "jobs" ADD "startsAt" TIMESTAMP WITH TIME ZONE`);
    await q.query(`ALTER TABLE "jobs" ADD "askedWorkerId" uuid`);
    await q.query(`CREATE TABLE "saved_workers" ("clientId" uuid NOT NULL, "workerId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_saved_workers" PRIMARY KEY ("clientId", "workerId"))`);
    await q.query(`CREATE INDEX "IDX_saved_workers_worker" ON "saved_workers" ("workerId")`);
    await q.query(`ALTER TABLE "saved_workers" ADD CONSTRAINT "FK_saved_workers_client" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`ALTER TABLE "saved_workers" ADD CONSTRAINT "FK_saved_workers_worker" FOREIGN KEY ("workerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "saved_workers"`);
    await q.query(`ALTER TABLE "jobs" DROP COLUMN "askedWorkerId"`);
    await q.query(`ALTER TABLE "jobs" DROP COLUMN "startsAt"`);
  }
}
