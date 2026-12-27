import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Two new tables. The previous release does not know them. */
export class Problems1798360000000 implements MigrationInterface {
  name = 'Problems1798360000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "problems" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source" character varying(10) NOT NULL, "what" character varying(80) NOT NULL, "place" character varying(160) NOT NULL, "requestId" uuid, "version" character varying(20) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_problems" PRIMARY KEY ("id"))`);
    await q.query(`CREATE INDEX "IDX_problems_created" ON "problems" ("createdAt")`);
    await q.query(`CREATE TABLE "marks" ("key" character varying(20) NOT NULL, "at" TIMESTAMP WITH TIME ZONE NOT NULL, "note" character varying(80) NOT NULL DEFAULT '', CONSTRAINT "PK_marks" PRIMARY KEY ("key"))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "marks"`);
    await q.query(`DROP TABLE "problems"`);
  }
}
