import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One voice note per job. Only adds, so the previous release keeps working. */
export class Voice1798280000000 implements MigrationInterface {
  name = 'Voice1798280000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "job_voices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "jobId" uuid NOT NULL, "type" character varying(4) NOT NULL, "seconds" integer NOT NULL, "storage" character varying(4) NOT NULL, "data" bytea, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_job_voices_job" UNIQUE ("jobId"), CONSTRAINT "PK_job_voices" PRIMARY KEY ("id"))`);
    await q.query(`ALTER TABLE "job_voices" ADD CONSTRAINT "FK_job_voices_job" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  async down(q: QueryRunner): Promise<void> { await q.query(`DROP TABLE "job_voices"`); }
}
