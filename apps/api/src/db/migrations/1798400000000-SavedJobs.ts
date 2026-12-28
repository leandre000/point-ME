import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Jobs a worker keeps for later. A new table only, so the previous release keeps working. */
export class SavedJobs1798400000000 implements MigrationInterface {
  name = 'SavedJobs1798400000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "saved_jobs" ("userId" uuid NOT NULL, "jobId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_saved_jobs" PRIMARY KEY ("userId", "jobId"), CONSTRAINT "FK_saved_jobs_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE, CONSTRAINT "FK_saved_jobs_job" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE)`);
    await q.query(`CREATE INDEX "IDX_saved_jobs_job" ON "saved_jobs" ("jobId")`);
  }

  async down(q: QueryRunner): Promise<void> { await q.query(`DROP TABLE "saved_jobs"`); }
}
