import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Files in the bucket that still have to be deleted. Only adds, so the previous release keeps working. */
export class FileRemovals1798310000000 implements MigrationInterface {
  name = 'FileRemovals1798310000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "file_removals" ("key" character varying(60) NOT NULL, "after" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_file_removals" PRIMARY KEY ("key"))`);
  }

  async down(q: QueryRunner): Promise<void> { await q.query(`DROP TABLE "file_removals"`); }
}
