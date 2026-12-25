import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Photos, stored alerts, repeat-safe posting, and an audit log the database itself protects. Only adds, so the previous release keeps working. */
export class SrsGaps1798230000000 implements MigrationInterface {
  name = 'SrsGaps1798230000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "jobs" ADD "requestKey" uuid`);
    await q.query(`ALTER TABLE "jobs" ADD CONSTRAINT "UQ_jobs_client_request" UNIQUE ("clientId", "requestKey")`);
    await q.query(`CREATE INDEX "IDX_jobs_status_expires" ON "jobs" ("status", "expiresAt")`);
    await q.query(`CREATE INDEX "IDX_payments_status_created" ON "payments" ("status", "createdAt")`);
    await q.query(`CREATE TABLE "job_photos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "jobId" uuid NOT NULL, "storage" character varying(4) NOT NULL, "data" bytea, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_job_photos" PRIMARY KEY ("id"))`);
    await q.query(`CREATE INDEX "IDX_job_photos_job" ON "job_photos" ("jobId")`);
    await q.query(`ALTER TABLE "job_photos" ADD CONSTRAINT "FK_job_photos_job" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`CREATE TABLE "alerts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "jobId" uuid, "key" character varying(30) NOT NULL, "values" jsonb NOT NULL DEFAULT '{}', "readAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_alerts" PRIMARY KEY ("id"))`);
    await q.query(`CREATE INDEX "IDX_alerts_user_created" ON "alerts" ("userId", "createdAt")`);
    await q.query(`ALTER TABLE "alerts" ADD CONSTRAINT "FK_alerts_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`ALTER TABLE "alerts" ADD CONSTRAINT "FK_alerts_job" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`CREATE FUNCTION audit_logs_are_permanent() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_logs rows cannot be changed or deleted'; END $$`);
    await q.query(`CREATE TRIGGER "audit_logs_permanent" BEFORE UPDATE OR DELETE ON "audit_logs" FOR EACH ROW EXECUTE FUNCTION audit_logs_are_permanent()`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TRIGGER "audit_logs_permanent" ON "audit_logs"`);
    await q.query(`DROP FUNCTION audit_logs_are_permanent()`);
    await q.query(`DROP TABLE "alerts"`);
    await q.query(`DROP TABLE "job_photos"`);
    await q.query(`DROP INDEX "IDX_payments_status_created"`);
    await q.query(`DROP INDEX "IDX_jobs_status_expires"`);
    await q.query(`ALTER TABLE "jobs" DROP CONSTRAINT "UQ_jobs_client_request"`);
    await q.query(`ALTER TABLE "jobs" DROP COLUMN "requestKey"`);
  }
}
