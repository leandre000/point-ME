import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1798093792453 implements MigrationInterface {
    name = 'Init1798093792453'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone" character varying(20) NOT NULL, "name" character varying(60) NOT NULL DEFAULT '', "email" character varying(254), "locale" character varying(2) NOT NULL DEFAULT 'rw', "isAdmin" boolean NOT NULL DEFAULT false, "suspendedAt" TIMESTAMP WITH TIME ZONE, "deletedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a000cca60bcf04454e727699490" UNIQUE ("phone"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "worker_profiles" ("userId" uuid NOT NULL, "headline" character varying(80) NOT NULL, "skills" character varying(20) array NOT NULL, "lat" double precision NOT NULL, "lng" double precision NOT NULL, "radiusKm" integer NOT NULL DEFAULT '5', "isAvailable" boolean NOT NULL DEFAULT true, "idVerifiedAt" TIMESTAMP WITH TIME ZONE, "jobsCompleted" integer NOT NULL DEFAULT '0', "ratingSum" integer NOT NULL DEFAULT '0', "ratingCount" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_cfd44b87cffe592d428ab20edad" PRIMARY KEY ("userId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_5bd182b0e06a44cef07052d0ef" ON "worker_profiles"  ("lat", "lng") `);
        await queryRunner.query(`CREATE TABLE "jobs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "clientId" uuid NOT NULL, "workerId" uuid, "category" character varying(20) NOT NULL, "title" character varying(80) NOT NULL, "description" text NOT NULL DEFAULT '', "suggestedPrice" integer NOT NULL, "agreedPrice" integer, "urgency" character varying(10) NOT NULL, "status" character varying(12) NOT NULL DEFAULT 'open', "area" character varying(80) NOT NULL, "lat" double precision NOT NULL, "lng" double precision NOT NULL, "matchedAt" TIMESTAMP WITH TIME ZONE, "clientDoneAt" TIMESTAMP WITH TIME ZONE, "workerDoneAt" TIMESTAMP WITH TIME ZONE, "completedAt" TIMESTAMP WITH TIME ZONE, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_cf0a6c42b72fcc7f7c237def345" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_3aecf2bdf4b81b3308b72019bb" ON "jobs"  ("workerId", "createdAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_97a71bff35fbeea194de06fb22" ON "jobs"  ("clientId", "createdAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_ded131144110f48d83371fc503" ON "jobs"  ("status", "lat", "lng") `);
        await queryRunner.query(`CREATE TABLE "offers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "jobId" uuid NOT NULL, "workerId" uuid NOT NULL, "price" integer NOT NULL, "etaMinutes" integer NOT NULL, "message" character varying(300) NOT NULL DEFAULT '', "status" character varying(10) NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_4541e63de0a31d7dbc4abcc637e" UNIQUE ("jobId", "workerId"), CONSTRAINT "PK_4c88e956195bba85977da21b8f4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "jobId" uuid NOT NULL, "senderId" uuid NOT NULL, "body" character varying(1000) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_18325f38ae6de43878487eff986" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_d3fd57118e2f036e9c2ab6a7ab" ON "messages"  ("jobId", "createdAt") `);
        await queryRunner.query(`CREATE TABLE "reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "jobId" uuid NOT NULL, "authorId" uuid NOT NULL, "subjectId" uuid NOT NULL, "stars" integer NOT NULL, "comment" character varying(500) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_0698f6fe15266cd21d96f201901" UNIQUE ("jobId", "authorId"), CONSTRAINT "CHK_4f8365e31d7b248c0950ac975e" CHECK ("stars" BETWEEN 1 AND 5), CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ba9d8ae7aff927ad649fb9d419" ON "reviews"  ("subjectId") `);
        await queryRunner.query(`CREATE TABLE "payments" ("id" uuid NOT NULL, "userId" uuid NOT NULL, "plan" character varying(10) NOT NULL, "amount" integer NOT NULL, "provider" character varying(10) NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_d35cb3c13a18e1ea1705b2817b" ON "payments"  ("userId") `);
        await queryRunner.query(`CREATE TABLE "subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "plan" character varying(10) NOT NULL, "paymentId" uuid NOT NULL, "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endsAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_73b00b7ccc5dcd3824c30da2e55" UNIQUE ("paymentId"), CONSTRAINT "PK_a87248d73155605cf782be9ee5e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_a3073fa55b3e8da77b58ff4e5f" ON "subscriptions"  ("userId", "endsAt") `);
        await queryRunner.query(`CREATE TABLE "reports" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "jobId" uuid NOT NULL, "reporterId" uuid NOT NULL, "subjectId" uuid NOT NULL, "reason" character varying(10) NOT NULL, "details" character varying(1000) NOT NULL DEFAULT '', "resolution" character varying(500), "resolvedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d9013193989303580053c0b5ef6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "otp_codes" ("phone" character varying(20) NOT NULL, "codeHash" character varying(64) NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "sentAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_da14d5fd28d202557193fb3fdf3" PRIMARY KEY ("phone"))`);
        await queryRunner.query(`CREATE TABLE "refresh_tokens" ("tokenHash" character varying(64) NOT NULL, "familyId" uuid NOT NULL, "userId" uuid NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_c25bc63d248ca90e8dcc1d92d06" PRIMARY KEY ("tokenHash"))`);
        await queryRunner.query(`CREATE INDEX "IDX_40e9a8b923a1b3fb4429a5c624" ON "refresh_tokens"  ("familyId") `);
        await queryRunner.query(`CREATE INDEX "IDX_610102b60fea1455310ccd299d" ON "refresh_tokens"  ("userId") `);
        await queryRunner.query(`CREATE TABLE "push_tokens" ("token" character varying(200) NOT NULL, "userId" uuid NOT NULL, CONSTRAINT "PK_869b4a9ba2c9e030aafc4b7dc7a" PRIMARY KEY ("token"))`);
        await queryRunner.query(`CREATE INDEX "IDX_95b226ff93ba9b9edfd06136be" ON "push_tokens"  ("userId") `);
        await queryRunner.query(`CREATE TABLE "audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "actorId" uuid NOT NULL, "action" character varying(40) NOT NULL, "targetId" character varying(60) NOT NULL, "data" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "worker_profiles" ADD CONSTRAINT "FK_cfd44b87cffe592d428ab20edad" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "jobs" ADD CONSTRAINT "FK_e638bfcae652e31c8a92ebac147" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "jobs" ADD CONSTRAINT "FK_b003c3e96d524079907b0248c7e" FOREIGN KEY ("workerId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "offers" ADD CONSTRAINT "FK_4017be0f2811f53a9ac56a9bf16" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "offers" ADD CONSTRAINT "FK_440ad65558345ac26cd8d4031fb" FOREIGN KEY ("workerId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_a0e8732e3c1a616f4424e1d461c" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_2db9cf2b3ca111742793f6c37ce" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "reviews" ADD CONSTRAINT "FK_c3c015435fedbf60baee6eac0ec" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_d35cb3c13a18e1ea1705b2817b1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_fbdba4e2ac694cf8c9cecf4dc84" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "reports" ADD CONSTRAINT "FK_9245b192024ef523a193e8dec57" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_610102b60fea1455310ccd299de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "push_tokens" ADD CONSTRAINT "FK_95b226ff93ba9b9edfd06136be0" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "push_tokens" DROP CONSTRAINT "FK_95b226ff93ba9b9edfd06136be0"`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_610102b60fea1455310ccd299de"`);
        await queryRunner.query(`ALTER TABLE "reports" DROP CONSTRAINT "FK_9245b192024ef523a193e8dec57"`);
        await queryRunner.query(`ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_fbdba4e2ac694cf8c9cecf4dc84"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_d35cb3c13a18e1ea1705b2817b1"`);
        await queryRunner.query(`ALTER TABLE "reviews" DROP CONSTRAINT "FK_c3c015435fedbf60baee6eac0ec"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_2db9cf2b3ca111742793f6c37ce"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_a0e8732e3c1a616f4424e1d461c"`);
        await queryRunner.query(`ALTER TABLE "offers" DROP CONSTRAINT "FK_440ad65558345ac26cd8d4031fb"`);
        await queryRunner.query(`ALTER TABLE "offers" DROP CONSTRAINT "FK_4017be0f2811f53a9ac56a9bf16"`);
        await queryRunner.query(`ALTER TABLE "jobs" DROP CONSTRAINT "FK_b003c3e96d524079907b0248c7e"`);
        await queryRunner.query(`ALTER TABLE "jobs" DROP CONSTRAINT "FK_e638bfcae652e31c8a92ebac147"`);
        await queryRunner.query(`ALTER TABLE "worker_profiles" DROP CONSTRAINT "FK_cfd44b87cffe592d428ab20edad"`);
        await queryRunner.query(`DROP TABLE "audit_logs"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_95b226ff93ba9b9edfd06136be"`);
        await queryRunner.query(`DROP TABLE "push_tokens"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_610102b60fea1455310ccd299d"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_40e9a8b923a1b3fb4429a5c624"`);
        await queryRunner.query(`DROP TABLE "refresh_tokens"`);
        await queryRunner.query(`DROP TABLE "otp_codes"`);
        await queryRunner.query(`DROP TABLE "reports"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_a3073fa55b3e8da77b58ff4e5f"`);
        await queryRunner.query(`DROP TABLE "subscriptions"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d35cb3c13a18e1ea1705b2817b"`);
        await queryRunner.query(`DROP TABLE "payments"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ba9d8ae7aff927ad649fb9d419"`);
        await queryRunner.query(`DROP TABLE "reviews"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d3fd57118e2f036e9c2ab6a7ab"`);
        await queryRunner.query(`DROP TABLE "messages"`);
        await queryRunner.query(`DROP TABLE "offers"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ded131144110f48d83371fc503"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_97a71bff35fbeea194de06fb22"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_3aecf2bdf4b81b3308b72019bb"`);
        await queryRunner.query(`DROP TABLE "jobs"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5bd182b0e06a44cef07052d0ef"`);
        await queryRunner.query(`DROP TABLE "worker_profiles"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
