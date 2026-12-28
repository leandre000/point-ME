import { Controller, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Put, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { cleanCode, findInvitesSchema, STAFF_PAGE, type FindInvites, INVITE_CLAIM_DAYS, INVITE_LETTERS, inviteCodeSchema, inviteDiscount, inviteRulesSchema, isInviteCode, reasonSchema, type InviteDoubt, type InviteRules, type InviteRulesInput, type InviteState, type InvitesView, type StaffInviteView } from '@pointme/shared';
import type { Request } from 'express';
import { randomInt } from 'node:crypto';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { CurrentUser, Needs, Public, MembersOnly } from '../common/auth.js';
import { catalogOf } from '../common/catalog.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { inviteRules, invitesCounted } from '../common/invites.js';
import { like } from '../common/sql.js';
import { roleOf } from '../common/roles.js';
import { AuditLog, Invite, InviteRule, Job, PointEntry, User } from '../db/entities.js';

/** Installed apps from before the discount would promise points. For them invites are closed. */
const knowsDiscount = (req: Request) => catalogOf(req) >= 9;
/** What the columns about points hold. Nothing reads them but the release before this one. */
const OLD_VALUES = { pointsPerInvite: 100, pointsForDays: 300, freeDays: 7 };
/** Less than this between agreeing and finishing is hardly a real job. */
const FAST_MINUTES = 10;
const off = () => new AppError(409, 'INVITES_OFF', 'Invites are not open yet.');
const unknownCode = () => new AppError(404, 'INVITE_UNKNOWN', 'We do not know this code.');
const newCode = () => Array.from({ length: 8 }, () => INVITE_LETTERS[randomInt(INVITE_LETTERS.length)]).join('');
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';
/** Locks people in one order, so two changes can wait for each other but never block for ever. */
const lockAll = async (tx: EntityManager, ids: string[]) => { for (const id of [...new Set(ids)].sort()) await tx.findOne(User, { where: { id }, select: { id: true }, lock: { mode: 'pessimistic_write' } }); };

@Injectable()
export class InvitesService {
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService) {}

  rules(tx: EntityManager = this.db.manager): Promise<InviteRules> { return inviteRules(tx); }
  private async open(u: User, tx?: EntityManager): Promise<InviteRules> {
    const rules = await this.rules(tx);
    if (!rules.on) throw off();
    if (roleOf(u) !== 'member') throw new AppError(403, 'FORBIDDEN', 'Staff do not take part in invites.');
    return rules;
  }

  async mine(u: User): Promise<InvitesView> {
    const { on, steps } = await this.rules();
    if (!on || roleOf(u) !== 'member') return { on: false };
    const [code, counted, rows, by, canClaim] = await Promise.all([
      this.codeOf(u.id), invitesCounted(this.db.manager, u.id),
      this.db.query(`SELECT i.id, i.state, i."createdAt", u.name FROM invites i JOIN users u ON u.id = i."invitedId" WHERE i."inviterId" = $1 ORDER BY i."createdAt" DESC LIMIT 200`, [u.id]) as Promise<Array<{ id: string; state: InviteState; createdAt: Date; name: string }>>,
      this.db.getRepository(Invite).findOne({ where: { invitedId: u.id }, relations: { inviter: true } }),
      this.mayClaim(this.db.manager, u),
    ]);
    return {
      on: true, code, counted, discount: inviteDiscount(steps, counted), steps,
      // A first name is enough to know who it is.
      invites: rows.map((r) => ({ id: r.id, name: firstName(r.name), state: r.state, joinedAt: r.createdAt.toISOString() })),
      invitedBy: by ? firstName(by.inviter.name) : null, canClaim: !by && canClaim,
    };
  }

  private async codeOf(id: string): Promise<string> {
    for (let i = 0; i < 5; i++) {
      const [row] = await this.db.query(`SELECT "inviteCode" AS code FROM users WHERE id = $1`, [id]) as Array<{ code: string | null }>;
      if (row?.code) return row.code;
      await this.db.query(`UPDATE users SET "inviteCode" = $2 WHERE id = $1 AND "inviteCode" IS NULL AND NOT EXISTS (SELECT 1 FROM users WHERE "inviteCode" = $2)`, [id, newCode()]);
    }
    throw new AppError(503, 'INTERNAL', 'Please try again.');
  }
  /** A month in Kigali. A refused invite gives its turn back. */
  private async thisMonth(tx: EntityManager, inviterId: string): Promise<number> {
    const [row] = await tx.query(`SELECT count(*)::int AS n FROM invites WHERE "inviterId" = $1 AND state = 'done' AND date_trunc('month', "decidedAt" AT TIME ZONE 'Africa/Kigali') = date_trunc('month', now() AT TIME ZONE 'Africa/Kigali')`, [inviterId]) as Array<{ n: number }>;
    return row?.n ?? 0;
  }
  /** Only someone new, before their first job. Otherwise old friends could trade invites. */
  private async mayClaim(tx: EntityManager, u: User): Promise<boolean> {
    if (Date.now() - u.createdAt.getTime() > INVITE_CLAIM_DAYS * 86_400_000) return false;
    return !await tx.existsBy(Job, [{ clientId: u.id, status: In(['matched', 'completed', 'disputed']) }, { workerId: u.id }]);
  }

  /** The person behind a code. Whoever holds the link sees a first name and nothing else. */
  async inviter(typed: string): Promise<{ name: string }> {
    const code = cleanCode(typed);
    if (!(await this.rules()).on || !isInviteCode(code)) throw unknownCode();
    const u = await this.db.getRepository(User).findOneBy({ inviteCode: code, deletedAt: IsNull(), suspendedAt: IsNull() });
    if (!u) throw unknownCode();
    return { name: firstName(u.name) };
  }

  async claim(u: User, code: string): Promise<InvitesView> {
    await this.open(u);
    await this.db.transaction(async (tx) => {
      const inviter = await tx.findOneBy(User, { inviteCode: code, deletedAt: IsNull(), suspendedAt: IsNull() });
      if (!inviter || roleOf(inviter) !== 'member') throw unknownCode();
      if (inviter.id === u.id || (u.contactPhone && u.contactPhone === inviter.contactPhone)) throw new AppError(409, 'INVITE_SELF', 'You cannot invite yourself.');
      await lockAll(tx, [u.id, inviter.id]);
      if (await tx.existsBy(Invite, { invitedId: u.id })) throw new AppError(409, 'INVITE_TWICE', 'You already said who invited you.');
      if (!await this.mayClaim(tx, u) || await tx.existsBy(Invite, { invitedId: inviter.id, inviterId: u.id })) throw new AppError(409, 'INVITE_LATE', 'A code only works for someone new, before their first job.');
      await tx.insert(Invite, { inviterId: inviter.id, invitedId: u.id });
    });
    return this.mine(u);
  }

  /** Signing up gives nothing. The first finished job with somebody else does. Runs after a job is finished, and again every ten minutes for what was missed. */
  async settle(people?: string[]): Promise<number> {
    if (!(await this.rules()).on) return 0;
    const waiting = await this.db.query(`SELECT i.id, i."inviterId" FROM invites i JOIN users a ON a.id = i."inviterId" AND a."deletedAt" IS NULL AND a."suspendedAt" IS NULL JOIN users b ON b.id = i."invitedId" AND b."suspendedAt" IS NULL
      WHERE i.state = 'joined' AND ($1::uuid[] IS NULL OR i."invitedId" = ANY($1)) AND EXISTS (SELECT 1 FROM jobs j WHERE j.status = 'completed' AND ((j."clientId" = i."invitedId" AND j."workerId" <> i."inviterId") OR (j."workerId" = i."invitedId" AND j."clientId" <> i."inviterId"))) ORDER BY i."createdAt" LIMIT 100`, [people ?? null]) as Array<{ id: string; inviterId: string }>;
    let settled = 0;
    for (const w of waiting) {
      const result = await this.db.transaction(async (tx) => {
        await lockAll(tx, [w.inviterId]); // Two finished jobs at once must not both take the last place of the month.
        const invite = await tx.findOneBy(Invite, { id: w.id, state: 'joined' });
        if (!invite) return false;
        const { otherId, doubt: strange } = await this.look(tx, invite);
        const doubt = strange ?? (await this.thisMonth(tx, invite.inviterId) >= (await this.rules(tx)).monthlyLimit ? 'many' : null);
        if (doubt) { await tx.update(Invite, invite.id, { state: 'checking', doubt, otherId }); return false; }
        await tx.update(Invite, invite.id, { otherId, state: 'done', decidedAt: new Date() });
        return true;
      });
      if (result) { settled++; await this.tellCounted(w.inviterId); }
    }
    return settled;
  }

  /** The first job of the invited person, and whether something about it asks for a human eye. */
  private async look(tx: EntityManager, i: Invite): Promise<{ otherId: string; doubt: InviteDoubt | null }> {
    const [r] = await tx.query(`WITH j AS (SELECT CASE WHEN "clientId" = $2 THEN "workerId" ELSE "clientId" END AS other, "matchedAt", "completedAt" FROM jobs WHERE status = 'completed' AND (("clientId" = $2 AND "workerId" <> $1) OR ("workerId" = $2 AND "clientId" <> $1)) ORDER BY "completedAt" LIMIT 1)
      SELECT j.other, j."completedAt" - j."matchedAt" < interval '${FAST_MINUTES} minutes' AS fast,
        (SELECT count(*) - count(DISTINCT "contactPhone") FROM users WHERE id IN ($1, $2, j.other) AND "contactPhone" IS NOT NULL) > 0 AS contact,
        EXISTS (SELECT 1 FROM invites x WHERE (x."inviterId" = $1 AND x."invitedId" = j.other) OR (x."inviterId" = j.other AND x."invitedId" = $1)) AS circle,
        EXISTS (SELECT 1 FROM invites x WHERE x."inviterId" = $1 AND x."otherId" = j.other AND x.id <> $3) AS repeat FROM j`, [i.inviterId, i.invitedId, i.id]) as Array<{ other: string; fast: boolean; contact: boolean; circle: boolean; repeat: boolean }>;
    return { otherId: r!.other, doubt: (['contact', 'circle', 'repeat', 'fast'] as const).find((k) => r![k]) ?? null };
  }

  private tellCounted(inviterId: string) { return this.alerts.tell([inviterId], 'alertInviteCounted', {}, null); }

  // Staff

  async list(f: FindInvites): Promise<StaffInviteView[]> {
    const find = this.db.getRepository(Invite).createQueryBuilder('i').innerJoinAndSelect('i.inviter', 'a').innerJoinAndSelect('i.invited', 'b')
      // What needs a decision comes first.
      .orderBy(`(i.state = 'checking')`, 'DESC').addOrderBy('i.createdAt', f.sort === 'old' ? 'ASC' : 'DESC').addOrderBy('i.id').limit(STAFF_PAGE).offset((f.page - 1) * STAFF_PAGE);
    if (f.state) find.andWhere('i.state = :state', { state: f.state });
    if (f.q) find.andWhere('(a.name ILIKE :q OR b.name ILIKE :q)', { q: like(f.q) });
    return (await find.getMany()).map((r) => ({ id: r.id, inviter: { id: r.inviterId, name: r.inviter.name }, invited: { id: r.invitedId, name: r.invited.name }, state: r.state, doubt: r.doubt, joinedAt: r.createdAt.toISOString(), decidedAt: r.decidedAt?.toISOString() ?? null }));
  }

  private async decide(staff: User, id: string, action: string, reason: string, from: InviteState[], work: (tx: EntityManager, invite: Invite) => Promise<unknown>): Promise<Invite> {
    return this.db.transaction(async (tx) => {
      const known = await tx.findOneBy(Invite, { id });
      if (!known) throw new AppError(404, 'NOT_FOUND', 'We could not find that invite.');
      if (known.inviterId === staff.id || known.invitedId === staff.id) throw new AppError(409, 'NOT_YOURSELF', 'You cannot decide about your own invite.');
      await lockAll(tx, [known.inviterId]);
      const invite = await tx.findOneBy(Invite, { id, state: In(from) });
      if (!invite) throw new AppError(409, 'BAD_STATE', 'This was already decided.');
      await work(tx, invite);
      await tx.insert(AuditLog, { actorId: staff.id, action, targetId: invite.inviterId, data: { note: reason, invite: id } });
      return invite;
    });
  }
  async approve(staff: User, id: string, reason: string): Promise<void> {
    const invite = await this.decide(staff, id, 'invite.approved', reason, ['checking'], (tx, i) => tx.update(Invite, i.id, { state: 'done', decidedAt: new Date() }));
    await this.tellCounted(invite.inviterId);
  }
  /** Points from before are taken back with a new row. A month of Gold already paid for stays as it was. */
  async refuse(staff: User, id: string, reason: string): Promise<void> {
    const invite = await this.decide(staff, id, 'invite.refused', reason, ['joined', 'checking', 'done', 'over'], async (tx, i) => {
      await tx.update(Invite, i.id, { state: 'refused', decidedAt: new Date() });
      const given = await tx.findOneBy(PointEntry, { once: `invite:${i.id}` });
      if (given) await tx.insert(PointEntry, { userId: i.inviterId, points: -given.points, kind: 'reverse', once: `reverse:${i.id}` });
    });
    await this.alerts.tell([invite.inviterId], 'alertInviteRefused', {}, null);
  }

  async saveRules(staff: User, { reason, ...rules }: InviteRulesInput): Promise<InviteRules> {
    await this.db.transaction(async (tx) => {
      const before = await this.rules(tx);
      await tx.save(InviteRule, { ...(await tx.existsBy(InviteRule, { id: 1 }) ? {} : OLD_VALUES), id: 1, ...rules });
      await tx.insert(AuditLog, { actorId: staff.id, action: 'invites.rules', targetId: 'invites', data: { note: reason, before, after: rules } });
    });
    return this.rules();
  }
}

@MembersOnly() @ApiTags('invites') @ApiBearerAuth() @Controller('me/invites')
export class InvitesController {
  constructor(private readonly svc: InvitesService) {}
  @Get() mine(@CurrentUser() u: User, @Req() req: Request) { return knowsDiscount(req) ? this.svc.mine(u) : { on: false }; }
  @Post('claim') @HttpCode(200) @Throttle({ default: { limit: 10, ttl: 60_000 } }) claim(@CurrentUser() u: User, @ZBody(inviteCodeSchema) b: { code: string }) { return this.svc.claim(u, b.code); }
}

@ApiTags('invites') @Public() @Controller('public/invites')
export class PublicInvitesController {
  constructor(private readonly svc: InvitesService) {}
  @Get(':code') @Throttle({ default: { limit: 30, ttl: 60_000 } }) inviter(@Param('code') code: string) { return this.svc.inviter(code); }
}

@ApiTags('admin') @ApiBearerAuth() @Needs('admin') @Controller('admin')
export class StaffInvitesController {
  constructor(private readonly svc: InvitesService) {}
  @Get('invites') list(@ZQuery(findInvitesSchema) f: FindInvites) { return this.svc.list(f); }
  @Post('invites/:id/approve') @HttpCode(204) approve(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(reasonSchema) b: { reason: string }) { return this.svc.approve(u, id, b.reason); }
  @Post('invites/:id/refuse') @HttpCode(204) refuse(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(reasonSchema) b: { reason: string }) { return this.svc.refuse(u, id, b.reason); }
  @Get('invite-rules') rules() { return this.svc.rules(); }
  @Put('invite-rules') @Needs('super') save(@CurrentUser() u: User, @ZBody(inviteRulesSchema) b: InviteRulesInput) { return this.svc.saveRules(u, b); }
}
