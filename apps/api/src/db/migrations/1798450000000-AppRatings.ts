import type { MigrationInterface, QueryRunner } from 'typeorm';

/** What people think of PointMe, and when somebody was last asked. One new table and one column that may be empty, so the previous release keeps working. */
export class AppRatings1798450000000 implements MigrationInterface {
  name = 'AppRatings1798450000000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "app_ratings" ("userId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "stars" integer NOT NULL, "comment" character varying(500) NOT NULL DEFAULT '', "share" boolean NOT NULL DEFAULT false, "shown" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_app_ratings_id" UNIQUE ("id"), CONSTRAINT "CHK_app_ratings_stars" CHECK ("stars" BETWEEN 1 AND 5), CONSTRAINT "PK_app_ratings" PRIMARY KEY ("userId"))`);
    await q.query(`ALTER TABLE "app_ratings" ADD CONSTRAINT "FK_app_ratings_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`ALTER TABLE "users" ADD "rateAskedAt" TIMESTAMP WITH TIME ZONE`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" DROP COLUMN "rateAskedAt"`);
    await q.query(`DROP TABLE "app_ratings"`);
  }
}
