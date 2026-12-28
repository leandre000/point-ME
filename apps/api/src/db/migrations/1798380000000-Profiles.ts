import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Fuller worker profiles. Every new column has a default or may be empty, so the previous release keeps working. */
export class Profiles1798380000000 implements MigrationInterface {
  name = 'Profiles1798380000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "worker_profiles" ADD "about" character varying(600) NOT NULL DEFAULT '', ADD "talents" character varying(40) array NOT NULL DEFAULT '{}', ADD "publicSlug" character varying(24), ADD "publicAt" TIMESTAMP WITH TIME ZONE, ADD "endorseToken" character varying(32)`);
    await q.query(`ALTER TABLE "worker_profiles" ADD CONSTRAINT "UQ_worker_profiles_slug" UNIQUE ("publicSlug"), ADD CONSTRAINT "UQ_worker_profiles_endorse" UNIQUE ("endorseToken")`);
    const table = (name: string, columns: string) => q.query(`CREATE TABLE "${name}" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), ${columns}, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_${name}" PRIMARY KEY ("id"))`);
    const person = (name: string, column: string, short: string) => `CONSTRAINT "FK_${name}_${short}" FOREIGN KEY ("${column}") REFERENCES "users"("id") ON DELETE CASCADE`;
    await table('experiences', `"userId" uuid NOT NULL, "title" character varying(80) NOT NULL, "employer" character varying(80) NOT NULL DEFAULT '', "fromMonth" character varying(7) NOT NULL, "toMonth" character varying(7), "description" character varying(400) NOT NULL DEFAULT '', ${person('experiences', 'userId', 'user')}`);
    await q.query(`CREATE INDEX "IDX_experiences_user" ON "experiences" ("userId")`);
    await table('certificates', `"userId" uuid NOT NULL, "name" character varying(100) NOT NULL, "school" character varying(100) NOT NULL, "year" integer NOT NULL, "checkedAt" TIMESTAMP WITH TIME ZONE, ${person('certificates', 'userId', 'user')}`);
    await q.query(`CREATE INDEX "IDX_certificates_user" ON "certificates" ("userId")`);
    await table('endorsements', `"workerId" uuid NOT NULL, "authorId" uuid NOT NULL, "relation" character varying(8) NOT NULL, "skills" character varying(40) array NOT NULL, "note" character varying(400) NOT NULL, "status" character varying(8) NOT NULL DEFAULT 'waiting', ${person('endorsements', 'workerId', 'worker')}, ${person('endorsements', 'authorId', 'author')}, CONSTRAINT "UQ_endorsements_pair" UNIQUE ("workerId", "authorId")`);
    await q.query(`CREATE INDEX "IDX_endorsements_author" ON "endorsements" ("authorId", "createdAt")`);
    await table('endorsement_reports', `"endorsementId" uuid NOT NULL, "reporterId" uuid NOT NULL, "details" character varying(500) NOT NULL, "resolvedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "FK_endorsement_reports_endorsement" FOREIGN KEY ("endorsementId") REFERENCES "endorsements"("id") ON DELETE CASCADE, ${person('endorsement_reports', 'reporterId', 'reporter')}, CONSTRAINT "UQ_endorsement_reports_pair" UNIQUE ("endorsementId", "reporterId")`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const t of ['endorsement_reports', 'endorsements', 'certificates', 'experiences']) await q.query(`DROP TABLE "${t}"`);
    await q.query(`ALTER TABLE "worker_profiles" DROP CONSTRAINT "UQ_worker_profiles_endorse", DROP CONSTRAINT "UQ_worker_profiles_slug"`);
    await q.query(`ALTER TABLE "worker_profiles" DROP "endorseToken", DROP "publicAt", DROP "publicSlug", DROP "talents", DROP "about"`);
  }
}
