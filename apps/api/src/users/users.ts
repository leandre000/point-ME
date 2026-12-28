import { Controller, Delete, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Patch, Post, Put, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { approximate, atLeast, earningsSchema, type EarningPeriod, type EarningsView, FREE_WORKER_JOBS, getCategory, inServiceArea, knownTo, MAX_SKILLS, nearbySchema, needsPlan, plain, pushTokenSchema, searchSchema, searchServices, trustLevel, updateMeSchema, workerProfileSchema, type AdminMatchView, type CategoryId, type MeView, type PersonView, type ProfileView, type SearchView, type TrustNeeded, type WorkerNearView, type WorkerProfileInput } from '@pointme/shared';
import type { Request } from 'express';
import { DataSource, In, Repository } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { earningsOf } from './earnings.js';
import { BillingService } from '../billing/billing.js';
import { callable, CurrentUser, needsContact, SessionId, MembersOnly } from '../common/auth.js';
import { catalogOf } from '../common/catalog.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { ADMINS, asRole, keepOneSuperAdmin, roleOf, MEMBER_SQL } from '../common/roles.js';
import { config } from '../config.js';
import { goldUntil } from '../common/gold.js';
import { GoldService } from '../billing/gold.js';
import { Alert, AppRating, AuditLog, Block, Certificate, Endorsement, EndorsementReport, Experience, GoldMonth, IdCheck, Invite, InviteRule, Job, JobPhoto, JobVoice, Message, Offer, OtpCode, Password, Payment, PointEntry, PushToken, RefreshToken, Review, SavedJob, SavedWorker, ServiceWait, StaffDevice, SupportTicket, User, UserPhoto, WorkerProfile } from '../db/entities.js';
import { StorageService } from '../integrations/storage.js';
import { partsOf } from '../profiles/parts.js';
import { apart } from './blocks.js';
import { WaitsService } from './waits.js';

export function personView(u: User): PersonView {
  const w = u.worker;
  const ratingAvg = w?.ratingCount ? Math.round((w.ratingSum / w.ratingCount) * 10) / 10 : 0;
  const base = { ratingAvg, ratingCount: w?.ratingCount ?? 0, jobsCompleted: w?.jobsCompleted ?? 0, idVerified: Boolean(w?.idVerifiedAt) };
  return { id: u.id, photo: u.photoId, name: u.name || 'New member', gold: goldUntil(u) !== null, headline: w?.headline ?? null, ...base, trustLevel: trustLevel(base) };
}

/** Straight-line distance in km. Swap for PostGIS when one query scans more than about 50,000 rows. */
export const distanceSql = (alias: string) => `6371 * 2 * asin(least(1, sqrt(power(sin(radians(${alias}.lat - :lat) / 2), 2) + cos(radians(:lat)) * cos(radians(${alias}.lat)) * power(sin(radians(${alias}.lng - :lng) / 2), 2))))`;
/** Cheap index-friendly box applied before the exact distance. */
export const boxSql = (alias: string) => `${alias}.lat BETWEEN :lat - :r / 111.0 AND :lat + :r / 111.0 AND ${alias}.lng BETWEEN :lng - :r / 110.0 AND :lng + :r / 110.0`;

export interface Nearby { lat: number; lng: number; radiusKm: number; category?: CategoryId; when?: 'now' | 'today' | 'flexible' }
/** "Désiré" and "desire" are the same search, like `plain` in the shared package. */
const bare = (column: string) => `translate(lower(${column}), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc')`;
const SEARCH_KM = 15;

@Injectable()
export class UsersService {
  constructor(private readonly db: DataSource, private readonly billing: BillingService, private readonly gold: GoldService, private readonly alerts: AlertsService, private readonly storage: StorageService, private readonly waits: WaitsService, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(WorkerProfile) private readonly workers: Repository<WorkerProfile>) {}

  async me(id: string): Promise<MeView> {
    const u = await this.users.findOneOrFail({ where: { id }, relations: { worker: true } });
    const sub = await this.billing.active(id);
    const w = u.worker;
    const done = w?.jobsCompleted ?? 0;
    const week = w ? await earningsOf(this.db, id, 'week') : null;
    return {
      id, photo: u.photoId, area: u.area, languages: u.languages, mutedAlerts: u.mutedAlerts, phone: u.phone, contactPhone: callable(u), loginEmail: u.loginEmail, google: u.googleId !== null, hasPassword: await this.db.getRepository(Password).existsBy({ userId: id }), name: u.name, email: u.email, locale: u.locale, isAdmin: atLeast(roleOf(u), 'admin'), role: roleOf(u),
      invites: roleOf(u) === 'member' && await this.db.getRepository(InviteRule).existsBy({ on: true }),
      worker: w ? { ...personView(u), skills: w.skills, licences: w.licences, hours: w.hours, lat: w.lat, lng: w.lng, radiusKm: w.radiusKm, isAvailable: w.isAvailable } : null,
      gold: goldUntil(u) && { endsAt: u.goldEndsAt!.toISOString() }, goldOpen: roleOf(u) === 'member' && (await this.gold.rules()).on,
      plan: sub ? { id: sub.plan, endsAt: sub.endsAt.toISOString() } : null,
      freeJobsLeft: config().PLANS_FREE ? FREE_WORKER_JOBS : Math.max(0, FREE_WORKER_JOBS - done), needsPlan: !config().PLANS_FREE && Boolean(w) && needsPlan(done, sub?.endsAt ?? null), plansFree: config().PLANS_FREE,
      week: { jobs: week?.jobs ?? 0, earned: week?.earned ?? 0 }, unreadAlerts: await this.alerts.unread(id),
    };
  }

  earnings(id: string, period: EarningPeriod): Promise<EarningsView> { return earningsOf(this.db, id, period); }

  async update(user: User, b: Partial<User>): Promise<MeView> {
    if (Object.keys(b).length) await this.users.update(user.id, b);
    if (b.contactPhone && b.contactPhone !== callable(user) && (await this.sharedWithSuspended(user.id)).length) {
      const staff = await this.users.find({ where: ADMINS, select: { id: true } });
      await this.alerts.tell(staff.map((s) => s.id), 'alertSameNumber', { name: user.name || 'New member' }, null);
    }
    return this.me(user.id);
  }
  /** A typed number proves nothing, so a match is something for staff to look at, never an automatic refusal. */
  sharedWithSuspended(only?: string): Promise<AdminMatchView[]> {
    return this.db.query(`SELECT u.id, u.name, coalesce(u."contactPhone", u.phone) AS phone, string_agg(DISTINCT s.name, ', ') AS suspended FROM users u JOIN users s ON s."suspendedAt" IS NOT NULL AND s.id <> u.id AND coalesce(u."contactPhone", u.phone) IN (s.phone, s."contactPhone") WHERE u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND ($1::uuid IS NULL OR u.id = $1) GROUP BY u.id ORDER BY u."createdAt" DESC LIMIT 100`, [only ?? null]);
  }

  async upsertWorker(user: User, p: WorkerProfileInput, version: number): Promise<MeView> {
    if (!user.name) throw new AppError(409, 'NAME_REQUIRED', 'Add your name first so clients know who is coming.');
    needsContact(user);
    if (!inServiceArea(p)) throw new AppError(409, 'OUT_OF_AREA', 'PointMe is only open in Kigali for now.');
    // An older app cannot show the newer services, so saving from it must not remove them.
    const hidden = user.worker?.skills.filter((s) => knownTo(s, version) !== s) ?? [];
    const sent = hidden.length && !user.worker!.skills.includes('other') ? p.skills.filter((s) => s !== 'other') : p.skills;
    await this.workers.upsert({ userId: user.id, ...p, skills: [...new Set([...sent, ...hidden])].slice(0, MAX_SKILLS) }, ['userId']);
    await this.waits.tellAbout(user.id);
    return this.me(user.id);
  }

  async nearbyWorkers(viewerId: string, q: Nearby): Promise<WorkerNearView[]> {
    const qb = this.workers.createQueryBuilder('w').innerJoinAndSelect('w.user', 'u')
      .where(boxSql('w')).andWhere(`${distanceSql('w')} <= :r`).andWhere('w."isAvailable" AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND w."userId" <> :viewerId').andWhere(MEMBER_SQL).andWhere(apart(':viewerId', 'w."userId"'))
      .setParameters({ lat: q.lat, lng: q.lng, r: q.radiusKm, viewerId }).take(50);
    if (q.category) {
      // Only people who may answer this kind of job, so the number shown is true.
      qb.andWhere(':category = ANY(w.skills)', { category: q.category });
      const { needs } = getCategory(q.category);
      if (needs !== 'open') qb.andWhere('w."idVerifiedAt" IS NOT NULL');
      if (needs === 'licence') qb.andWhere(':category = ANY(w.licences)');
    }
    return (await qb.getMany()).map((w) => ({ ...personView(Object.assign(w.user, { worker: w })), skills: w.skills, ...approximate(w) }));
  }

  /** Services by their words in three languages, and people nearby by service, name or headline. Same rules as the list of people nearby. */
  async search(viewerId: string, q: { q: string; lat: number; lng: number }): Promise<SearchView> {
    const services = searchServices(q.q).slice(0, 6);
    const words = plain(q.q).split(/\s+/).slice(0, 5);
    const which = (needs: TrustNeeded) => services.filter((c) => c.needs === needs).map((c) => c.id);
    const text = words.map((_, i) => `(${bare('u.name')} || ' ' || ${bare('w.headline')}) LIKE :w${i}`).join(' AND ');
    const near = await this.workers.createQueryBuilder('w').innerJoin('w.user', 'u').select('w."userId"', 'id')
      .where(boxSql('w')).andWhere(`${distanceSql('w')} <= :r`).andWhere('w."isAvailable" AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND w."userId" <> :viewerId').andWhere(MEMBER_SQL).andWhere(apart(':viewerId', 'w."userId"'))
      // By service, only people who may answer it today.
      .andWhere(`((${text}) OR w.skills && CAST(:open AS varchar[]) OR (w."idVerifiedAt" IS NOT NULL AND (w.skills && CAST(:id AS varchar[]) OR (w.skills && CAST(:licence AS varchar[]) AND w.licences && CAST(:licence AS varchar[])))))`)
      .setParameters({ lat: q.lat, lng: q.lng, r: SEARCH_KM, viewerId, open: which('open'), id: which('id'), licence: which('licence'), ...Object.fromEntries(words.map((w, i) => [`w${i}`, `%${w.replace(/[\\%_]/g, '\\$&')}%`])) })
      .orderBy(distanceSql('w')).limit(30).getRawMany<{ id: string }>();
    const found = await this.workers.find({ where: { userId: In(near.map((n) => n.id)) }, relations: { user: true } });
    return { services: services.map((c) => c.id), workers: near.flatMap((n) => found.filter((w) => w.userId === n.id)).map((w) => ({ ...personView(Object.assign(w.user, { worker: w })), skills: w.skills, ...approximate(w) })) };
  }

  async saved(clientId: string): Promise<PersonView[]> {
    const rows = await this.db.getRepository(SavedWorker).find({ where: { clientId }, relations: { worker: { worker: true } }, order: { createdAt: 'DESC' }, take: 50 });
    return rows.filter((r) => r.worker.worker && !r.worker.suspendedAt).map((r) => personView(r.worker));
  }
  async save(clientId: string, workerId: string): Promise<void> {
    const w = await this.workers.findOne({ where: { userId: workerId }, relations: { user: true } });
    if (!w || w.user.suspendedAt || workerId === clientId || await this.db.getRepository(Block).existsBy([{ blockerId: clientId, blockedId: workerId }, { blockerId: workerId, blockedId: clientId }])) throw new AppError(404, 'NOT_FOUND', 'We could not find that worker.');
    await this.db.getRepository(SavedWorker).upsert({ clientId, workerId }, ['clientId', 'workerId']);
  }
  async unsave(clientId: string, workerId: string): Promise<void> { await this.db.getRepository(SavedWorker).delete({ clientId, workerId }); }

  async profile(id: string, viewerId: string): Promise<ProfileView> {
    const u = await this.users.findOne({ where: { id }, relations: { worker: true } });
    if (!u || u.deletedAt || (u.suspendedAt && id !== viewerId)) throw new AppError(404, 'NOT_FOUND', 'Profile not found.');
    const reviews = await this.db.getRepository(Review).find({ where: { subjectId: id }, order: { createdAt: 'DESC' }, take: 20, select: { id: true, stars: true, comment: true, createdAt: true } });
    const done = await this.db.query(`SELECT category, count(*)::int AS jobs FROM jobs WHERE "workerId" = $1 AND status = 'completed' GROUP BY category ORDER BY jobs DESC, category`, [id]) as ProfileView['done'];
    const parts = u.worker ? await partsOf(this.db, id) : {};
    return { ...personView(u), ...parts, area: u.area, languages: u.languages, hours: u.worker?.hours ?? null, done, blocked: await this.db.getRepository(Block).existsBy({ blockerId: viewerId, blockedId: id }), skills: u.worker?.skills ?? [], licences: u.worker?.licences.filter((l) => u.worker!.skills.includes(l)) ?? [], isWorker: Boolean(u.worker), memberSince: u.createdAt.toISOString().slice(0, 7), saved: await this.db.getRepository(SavedWorker).existsBy({ clientId: viewerId, workerId: id }), reviews: reviews.map((r) => ({ id: r.id, stars: r.stars, comment: r.comment, createdAt: r.createdAt.toISOString() })) };
  }

  /** Data access right: everything we hold that the person gave us. */
  async exportData(id: string) {
    const [me, jobs, work, offers, messages, reviews, payments, savedWorkers, blocked, requests, idChecks, parts, written, invites, points, keptJobs, goldMonths, appRating] = await Promise.all([this.me(id), this.db.getRepository(Job).findBy({ clientId: id }),
      // The client's exact place belongs to the client, so a worker's copy leaves it out.
      this.db.getRepository(Job).find({ where: { workerId: id }, select: { id: true, title: true, category: true, area: true, status: true, agreedPrice: true, createdAt: true, completedAt: true } }), this.db.getRepository(Offer).findBy({ workerId: id }), this.db.getRepository(Message).findBy({ senderId: id }), this.db.getRepository(Review).findBy({ authorId: id }), this.db.getRepository(Payment).findBy({ userId: id }), this.saved(id), this.db.getRepository(Block).find({ where: { blockerId: id }, relations: { blocked: true } }), this.db.getRepository(SupportTicket).find({ where: { userId: id }, relations: { messages: true }, order: { createdAt: 'ASC', messages: { createdAt: 'ASC' } } }), this.db.getRepository(IdCheck).find({ where: { userId: id }, select: { status: true, wantedAt: true, wish: true, place: true, meetAt: true, createdAt: true }, order: { createdAt: 'ASC' } }), partsOf(this.db, id, true), this.db.getRepository(Endorsement).find({ where: { authorId: id }, select: { relation: true, skills: true, note: true, createdAt: true } }),
      // How many and how far, not who: a name belongs to that person.
      this.db.getRepository(Invite).find({ where: { inviterId: id }, select: { state: true, createdAt: true, decidedAt: true } }), this.db.getRepository(PointEntry).find({ where: { userId: id }, select: { points: true, kind: true, days: true, createdAt: true } }),
      this.db.getRepository(SavedJob).find({ where: { userId: id }, relations: { job: true } }), this.db.getRepository(GoldMonth).find({ where: { userId: id }, order: { createdAt: 'ASC' } }), this.db.getRepository(AppRating).findOne({ where: { userId: id }, select: { stars: true, comment: true, share: true, shown: true, createdAt: true, updatedAt: true } })]);
    return { exportedAt: new Date(), me, jobs, work, offers, messages, reviews, payments, goldMonths, appRating, savedWorkers: savedWorkers.map((p) => p.name), savedJobs: keptJobs.map((k) => k.job.title), blocked: blocked.map((b) => b.blocked.name), idChecks, profile: parts, endorsementsWritten: written, invites, points, requests: requests.map((x) => ({ number: x.number, topic: x.topic, email: x.email, status: x.status, createdAt: x.createdAt, messages: x.messages.filter((m) => !m.private).map((m) => ({ from: m.staffId ? 'PointMe' : 'me', body: m.body, createdAt: m.createdAt })) })) };
  }

  /** Erasure right: identity is removed; job and payment records stay without a name for accounting and safety. */
  async erase(user: User): Promise<void> {
    await this.db.transaction(async (tx) => {
      await keepOneSuperAdmin(tx, user.id);
      // The same lock that posting a job takes, so no new job can slip in while the account closes.
      await tx.findOneOrFail(User, { where: { id: user.id }, lock: { mode: 'pessimistic_write' } });
      const live = await tx.countBy(Job, [{ clientId: user.id, status: In(['matched', 'disputed']) }, { workerId: user.id, status: In(['matched', 'disputed']) }]);
      if (live) throw new AppError(409, 'ACTIVE_JOB', 'Finish or cancel your current job before deleting your account.');
      await tx.update(Job, { clientId: user.id, status: 'open' }, { status: 'cancelled' });
      await tx.update(Job, { clientId: user.id }, { title: 'Removed', description: '', lat: 0, lng: 0, area: 'removed' });
      const photos = await tx.find(JobPhoto, { where: { job: { clientId: user.id } } });
      if (photos.length) await tx.delete(JobPhoto, photos.map((p) => p.id));
      await this.storage.remove(tx, photos, 'photos');
      const voices = await tx.find(JobVoice, { where: { job: { clientId: user.id } } });
      if (voices.length) await tx.delete(JobVoice, voices.map((v) => v.id));
      await this.storage.remove(tx, voices, 'voices');
      await tx.update(Offer, { workerId: user.id }, { message: '' });
      await tx.update(Review, { authorId: user.id }, { comment: '' });
      await tx.delete(Alert, { userId: user.id });
      // Alerts already sent to other people carry this person's name.
      await tx.query(`UPDATE alerts a SET "values" = a."values" || '{"name":"Deleted member"}' FROM jobs j WHERE a."jobId" = j.id AND a."values"->>'name' = $2 AND (j."clientId" = $1 OR j."workerId" = $1 OR EXISTS (SELECT 1 FROM offers o WHERE o."jobId" = j.id AND o."workerId" = $1))`, [user.id, user.name]);
      // After the alerts, because the offers are how they are found.
      await tx.query(`DELETE FROM offers o USING jobs j WHERE o."jobId" = j.id AND o."workerId" = $1 AND j.status = 'open'`, [user.id]);
      await tx.update(Message, { senderId: user.id }, { body: '[deleted]' });
      await tx.update(Job, { askedWorkerId: user.id }, { askedWorkerId: null });
      await tx.delete(SavedWorker, [{ clientId: user.id }, { workerId: user.id }]);
      await tx.delete(SavedJob, { userId: user.id });
      await tx.delete(AppRating, { userId: user.id });
      await tx.delete(ServiceWait, { userId: user.id });
      await tx.delete(IdCheck, { userId: user.id });
      await tx.delete(Experience, { userId: user.id });
      await tx.delete(Certificate, { userId: user.id });
      await tx.delete(Endorsement, [{ workerId: user.id }, { authorId: user.id }]);
      await tx.delete(EndorsementReport, { reporterId: user.id });
      // The points record stays, without a name. An invite that counted stays for the person who sent it.
      await tx.delete(Invite, [{ inviterId: user.id }, { invitedId: user.id, state: In(['joined', 'checking']) }]);
      await tx.update(IdCheck, { staffId: user.id }, { staffId: null });
      await tx.delete(SupportTicket, { userId: user.id });
      // Staff who leave: their open requests go back to everyone.
      await tx.update(SupportTicket, { assigneeId: user.id }, { assigneeId: null });
      await tx.delete(Block, [{ blockerId: user.id }, { blockedId: user.id }]);
      const faces = await tx.find(UserPhoto, { where: { userId: user.id } });
      if (faces.length) await tx.delete(UserPhoto, faces.map((f) => f.id));
      await this.storage.remove(tx, faces, 'faces');
      await tx.delete(RefreshToken, { userId: user.id });
      await tx.delete(Password, { userId: user.id });
      await tx.delete(StaffDevice, { userId: user.id });
      await tx.delete(PushToken, { userId: user.id });
      await tx.delete(WorkerProfile, { userId: user.id });
      await tx.delete(OtpCode, { phone: In([user.phone, user.loginEmail].filter((v) => v !== null)) });
      await tx.update(User, user.id, { phone: `x${user.id.slice(0, 18)}`, name: 'Deleted member', contactPhone: null, area: null, languages: [], photoId: null, email: null, loginEmail: null, googleId: null, inviteCode: null, goldEndsAt: null, ...asRole('member'), deletedAt: new Date() });
      await tx.insert(AuditLog, { actorId: user.id, action: 'account.erased', targetId: user.id, data: {} });
    });
    this.storage.sweepSoon();
  }
}

@ApiTags('people') @ApiBearerAuth() @Controller()
export class UsersController {
  constructor(private readonly svc: UsersService, @InjectRepository(PushToken) private readonly tokens: Repository<PushToken>) {}
  @Get('me') me(@CurrentUser() u: User) { return this.svc.me(u.id); }
  @Patch('me') update(@CurrentUser() u: User, @ZBody(updateMeSchema) b: Partial<User>) { return this.svc.update(u, b); }
  @MembersOnly() @Get('me/earnings') earnings(@CurrentUser() u: User, @ZQuery(earningsSchema) q: { period: EarningPeriod }) { return this.svc.earnings(u.id, q.period); }
  @Get('me/export') export(@CurrentUser() u: User) { return this.svc.exportData(u.id); }
  @Delete('me') @HttpCode(204) erase(@CurrentUser() u: User) { return this.svc.erase(u); }
  @MembersOnly() @Put('me/worker') worker(@CurrentUser() u: User, @ZBody(workerProfileSchema) b: WorkerProfileInput, @Req() req: Request) { return this.svc.upsertWorker(u, b, catalogOf(req)); }
  @Post('me/push-tokens') @HttpCode(204) async push(@CurrentUser() u: User, @SessionId() familyId: string | null, @ZBody(pushTokenSchema) b: { token: string }) { await this.tokens.save({ token: b.token, userId: u.id, familyId }); }
  /** On sign-out, so the next person on this phone does not get these alerts. */
  @Delete('me/push-tokens') @HttpCode(204) async unpush(@CurrentUser() u: User, @ZBody(pushTokenSchema) b: { token: string }) { await this.tokens.delete({ token: b.token, userId: u.id }); }
  @MembersOnly() @Get('workers/nearby') nearby(@CurrentUser() u: User, @ZQuery(nearbySchema) q: Nearby) { return this.svc.nearbyWorkers(u.id, q); }
  @MembersOnly() @Get('search') @Throttle({ default: { limit: 40, ttl: 60_000 } }) search(@CurrentUser() u: User, @ZQuery(searchSchema) q: { q: string; lat: number; lng: number }) { return this.svc.search(u.id, q); }
  @Get('people/:id') profile(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.profile(id, u.id); }
  @MembersOnly() @Get('me/saved') saved(@CurrentUser() u: User) { return this.svc.saved(u.id); }
  @MembersOnly() @Put('me/saved/:id') @HttpCode(204) save(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.save(u.id, id); }
  @MembersOnly() @Delete('me/saved/:id') @HttpCode(204) unsave(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.unsave(u.id, id); }
}
