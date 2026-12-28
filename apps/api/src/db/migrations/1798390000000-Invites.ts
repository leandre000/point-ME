import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Invites and points. Only new tables and one column that may be empty, so the previous release keeps working. */
export class Invites1798390000000 implements MigrationInterface {
  name = 'Invites1798390000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "inviteCode" character varying(8)`);
    await q.query(`ALTER TABLE "users" ADD CONSTRAINT "UQ_users_invite_code" UNIQUE ("inviteCode")`);
    // One row at most. Without it the start values count, and the switch is off.
    await q.query(`CREATE TABLE "invite_rules" ("id" integer NOT NULL DEFAULT 1, "on" boolean NOT NULL, "pointsPerInvite" integer NOT NULL, "pointsForDays" integer NOT NULL, "freeDays" integer NOT NULL, "monthlyLimit" integer NOT NULL, CONSTRAINT "PK_invite_rules" PRIMARY KEY ("id"), CONSTRAINT "CHK_invite_rules_one" CHECK ("id" = 1))`);
    await q.query(`CREATE TABLE "invites" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "inviterId" uuid NOT NULL, "invitedId" uuid NOT NULL, "state" character varying(8) NOT NULL DEFAULT 'joined', "doubt" character varying(8), "otherId" uuid, "decidedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_invites" PRIMARY KEY ("id"), CONSTRAINT "UQ_invites_invited" UNIQUE ("invitedId"), CONSTRAINT "FK_invites_inviter" FOREIGN KEY ("inviterId") REFERENCES "users"("id") ON DELETE CASCADE, CONSTRAINT "FK_invites_invited" FOREIGN KEY ("invitedId") REFERENCES "users"("id") ON DELETE CASCADE)`);
    await q.query(`CREATE INDEX "IDX_invites_inviter" ON "invites" ("inviterId", "createdAt")`);
    await q.query(`CREATE INDEX "IDX_invites_state" ON "invites" ("state")`);
    await q.query(`CREATE TABLE "point_entries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "points" integer NOT NULL, "kind" character varying(8) NOT NULL, "once" character varying(60) NOT NULL, "days" integer NOT NULL DEFAULT 0, "forId" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_point_entries" PRIMARY KEY ("id"), CONSTRAINT "UQ_point_entries_once" UNIQUE ("once"), CONSTRAINT "FK_point_entries_user" FOREIGN KEY ("userId") REFERENCES "users"("id"))`);
    await q.query(`CREATE INDEX "IDX_point_entries_user" ON "point_entries" ("userId")`);
    await q.query(`CREATE INDEX "IDX_point_entries_for" ON "point_entries" ("forId")`);
    await q.query(`CREATE OR REPLACE FUNCTION point_entries_are_permanent() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'points are a permanent record'; END $$`);
    await q.query(`CREATE TRIGGER point_entries_permanent BEFORE UPDATE OR DELETE ON "point_entries" FOR EACH ROW EXECUTE FUNCTION point_entries_are_permanent()`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const t of ['point_entries', 'invites', 'invite_rules']) await q.query(`DROP TABLE "${t}"`);
    await q.query(`DROP FUNCTION point_entries_are_permanent()`);
    await q.query(`ALTER TABLE "users" DROP CONSTRAINT "UQ_users_invite_code"`);
    await q.query(`ALTER TABLE "users" DROP "inviteCode"`);
  }
}
