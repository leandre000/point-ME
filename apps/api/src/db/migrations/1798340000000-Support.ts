import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Help requests and their answers. Two new tables, so the previous release does not notice. */
export class Support1798340000000 implements MigrationInterface {
  name = 'Support1798340000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "support_tickets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "number" SERIAL NOT NULL, "userId" uuid, "topic" character varying(12) NOT NULL, "email" character varying(254) NOT NULL, "locale" character varying(2) NOT NULL, "jobId" uuid, "status" character varying(8) NOT NULL DEFAULT 'new', "assigneeId" uuid, "requestKey" uuid NOT NULL, "mailedAt" TIMESTAMP WITH TIME ZONE, "mailTries" integer NOT NULL DEFAULT '0', "mailAfter" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "solvedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_support_tickets_request" UNIQUE ("requestKey"), CONSTRAINT "PK_support_tickets" PRIMARY KEY ("id"))`);
    await q.query(`CREATE INDEX "IDX_support_tickets_user" ON "support_tickets" ("userId")`);
    await q.query(`CREATE INDEX "IDX_support_tickets_status" ON "support_tickets" ("status", "updatedAt")`);
    await q.query(`ALTER TABLE "support_tickets" ADD CONSTRAINT "FK_support_tickets_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await q.query(`ALTER TABLE "support_tickets" ADD CONSTRAINT "FK_support_tickets_job" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    await q.query(`ALTER TABLE "support_tickets" ADD CONSTRAINT "FK_support_tickets_assignee" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    await q.query(`CREATE TABLE "support_messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ticketId" uuid NOT NULL, "staffId" uuid, "private" boolean NOT NULL DEFAULT false, "body" character varying(2000) NOT NULL, "mailedAt" TIMESTAMP WITH TIME ZONE, "mailTries" integer NOT NULL DEFAULT '0', "mailAfter" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_support_messages" PRIMARY KEY ("id"))`);
    await q.query(`CREATE INDEX "IDX_support_messages_ticket" ON "support_messages" ("ticketId", "createdAt")`);
    await q.query(`ALTER TABLE "support_messages" ADD CONSTRAINT "FK_support_messages_ticket" FOREIGN KEY ("ticketId") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "support_messages"`);
    await q.query(`DROP TABLE "support_tickets"`);
  }
}
