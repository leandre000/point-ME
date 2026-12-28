import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Where staff meet workers, and who meets when. Two new tables, which the previous release does not know. */
export class Checks1798370000000 implements MigrationInterface {
  name = 'Checks1798370000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "meeting_places" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(80) NOT NULL, "area" character varying(80) NOT NULL, "directions" character varying(200) NOT NULL DEFAULT '', "days" smallint array NOT NULL, "opensAt" character varying(5) NOT NULL, "closesAt" character varying(5) NOT NULL, "active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_meeting_places" PRIMARY KEY ("id"))`);
    await q.query(`CREATE TABLE "id_checks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'requested', "wantedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "wish" character varying(200) NOT NULL DEFAULT '', "placeId" uuid, "place" character varying(160) NOT NULL DEFAULT '', "meetAt" TIMESTAMP WITH TIME ZONE, "bookedAt" TIMESTAMP WITH TIME ZONE, "staffId" uuid, "remindedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_id_checks" PRIMARY KEY ("id"), CONSTRAINT "FK_id_checks_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE, CONSTRAINT "FK_id_checks_place" FOREIGN KEY ("placeId") REFERENCES "meeting_places"("id") ON DELETE SET NULL, CONSTRAINT "FK_id_checks_staff" FOREIGN KEY ("staffId") REFERENCES "users"("id") ON DELETE SET NULL)`);
    // One open request for each worker, also when they press twice.
    await q.query(`CREATE UNIQUE INDEX "UQ_id_checks_open" ON "id_checks" ("userId") WHERE status IN ('requested', 'booked')`);
    await q.query(`CREATE INDEX "IDX_id_checks_status" ON "id_checks" ("status", "wantedAt")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "id_checks"`);
    await q.query(`DROP TABLE "meeting_places"`);
  }
}
