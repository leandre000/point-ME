import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Licences that staff checked, and people waiting for a service nobody near them offers. Only adds, so the previous release keeps working. */
export class Services1798320000000 implements MigrationInterface {
  name = 'Services1798320000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "worker_profiles" ADD "licences" character varying(20) array NOT NULL DEFAULT '{}'`);
    await q.query(`CREATE TABLE "service_waits" ("userId" uuid NOT NULL, "category" character varying(20) NOT NULL, "lat" double precision NOT NULL, "lng" double precision NOT NULL, "radiusKm" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_service_waits" PRIMARY KEY ("userId", "category"))`);
    await q.query(`CREATE INDEX "IDX_service_waits_category" ON "service_waits" ("category")`);
    await q.query(`ALTER TABLE "service_waits" ADD CONSTRAINT "FK_service_waits_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "service_waits"`);
    await q.query(`ALTER TABLE "worker_profiles" DROP COLUMN "licences"`);
  }
}
