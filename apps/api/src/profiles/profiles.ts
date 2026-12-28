import { Controller, Delete, Get, Header, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Put, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { aboutSchema, certificateSchema, endorseSchema, experienceSchema, hasContact, MAX_CERTIFICATES, MAX_EXPERIENCES, profileStrength, publicSchema, reasonSchema, reportTextSchema, withoutContact, type CertificateInput, type EndorseInput, type EndorseInviteView, type ExperienceInput, type MyProfileView, type PublicProfileView, type StaffCertificateView, type StaffEndorsementView } from '@pointme/shared';
import { randomBytes } from 'node:crypto';
import { DataSource, EntityManager, In, IsNull, MoreThan } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { callable, CurrentUser, Needs, Public, MembersOnly } from '../common/auth.js';
import { AppError, ZBody } from '../common/http.js';
import { ADMINS, roleOf } from '../common/roles.js';
import { AuditLog, Block, Certificate, Endorsement, EndorsementReport, Experience, User, WorkerProfile } from '../db/entities.js';
import { FaceService } from '../users/face.js';
import { UsersService } from '../users/users.js';
import { certificateView, partsOf } from './parts.js';

/** A few each month is a person with a real past. More is somebody trading praise. */
const ENDORSEMENTS_A_MONTH = 5;
const gone = () => new AppError(404, 'NOT_FOUND', 'We could not find that.');
const token = () => randomBytes(18).toString('base64url');
/** What a worker writes is seen by everyone, so contact details stay in the fields made for them. */
const noContact = (...texts: string[]) => { if (texts.some(hasContact)) throw new AppError(422, 'CONTACT_IN_TEXT', 'Leave out phone numbers, email addresses and links.'); };

/** The longer part of a worker's profile, and what other people say about it. Nothing here changes a level, a rating or a place in search. */
@Injectable()
export class ProfilesService {
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService, private readonly users: UsersService, private readonly faces: FaceService) {}

  private worker(u: User): WorkerProfile {
    if (!u.worker) throw new AppError(409, 'WORKER_ONLY', 'Make a worker profile first.');
    return u.worker;
  }

  async mine(u: User): Promise<MyProfileView> {
    this.worker(u);
    const [w, parts] = await Promise.all([this.db.getRepository(WorkerProfile).findOneByOrFail({ userId: u.id }), partsOf(this.db, u.id, true)]);
    const strength = profileStrength({ photo: u.photoId, languages: u.languages, idVerified: Boolean(w.idVerifiedAt), ...parts, endorsements: parts.endorsements.filter((e) => e.status === 'shown') });
    return { ...parts, strength, endorseToken: w.endorseToken, publicSlug: w.publicAt ? w.publicSlug : null };
  }

  async about(u: User, b: { about: string; talents: string[] }): Promise<MyProfileView> {
    this.worker(u); noContact(b.about, ...b.talents);
    await this.db.getRepository(WorkerProfile).update({ userId: u.id }, b);
    return this.mine(u);
  }

  /** The row of the worker is locked, so two taps cannot pass the limit together. */
  private add(u: User, work: (tx: EntityManager) => Promise<unknown>): Promise<void> {
    return this.db.transaction(async (tx) => { await tx.findOneOrFail(WorkerProfile, { where: { userId: u.id }, lock: { mode: 'pessimistic_write' } }); await work(tx); });
  }
  async saveExperience(u: User, id: string | null, b: ExperienceInput): Promise<MyProfileView> {
    this.worker(u); noContact(b.title, b.employer, b.description);
    const row = { title: b.title, employer: b.employer, fromMonth: b.from, toMonth: b.to, description: b.description };
    if (id) { if (!(await this.db.getRepository(Experience).update({ id, userId: u.id }, row)).affected) throw gone(); }
    else await this.add(u, async (tx) => { if (await tx.countBy(Experience, { userId: u.id }) >= MAX_EXPERIENCES) throw new AppError(409, 'LIST_FULL', 'This list is full. Remove one first.'); await tx.insert(Experience, { userId: u.id, ...row }); });
    return this.mine(u);
  }
  async addCertificate(u: User, b: CertificateInput): Promise<MyProfileView> {
    this.worker(u); noContact(b.name, b.school);
    await this.add(u, async (tx) => { if (await tx.countBy(Certificate, { userId: u.id }) >= MAX_CERTIFICATES) throw new AppError(409, 'LIST_FULL', 'This list is full. Remove one first.'); await tx.insert(Certificate, { userId: u.id, ...b }); });
    return this.mine(u);
  }
  async remove(u: User, kind: typeof Experience | typeof Certificate, id: string): Promise<MyProfileView> {
    if (!(await this.db.getRepository<Experience | Certificate>(kind).delete({ id, userId: u.id })).affected) throw gone();
    return this.mine(u);
  }

  // Endorsements

  /** A new link stops the old one. */
  async newLink(u: User): Promise<MyProfileView> { this.worker(u); await this.db.getRepository(WorkerProfile).update({ userId: u.id }, { endorseToken: token() }); return this.mine(u); }

  private async invited(u: User, link: string): Promise<User> {
    const w = await this.db.getRepository(WorkerProfile).findOne({ where: { endorseToken: link }, relations: { user: true } });
    if (!w || w.user.suspendedAt || w.user.deletedAt || await this.db.getRepository(Block).existsBy([{ blockerId: w.userId, blockedId: u.id }, { blockerId: u.id, blockedId: w.userId }])) throw gone();
    return Object.assign(w.user, { worker: w });
  }
  async invite(u: User, link: string): Promise<EndorseInviteView> {
    const w = await this.invited(u, link);
    return { name: w.name, headline: w.worker!.headline, skills: w.worker!.skills, talents: w.worker!.talents, own: w.id === u.id, already: await this.db.getRepository(Endorsement).existsBy({ workerId: w.id, authorId: u.id }) };
  }
  async endorse(u: User, link: string, b: EndorseInput): Promise<void> {
    if (!u.name) throw new AppError(409, 'NAME_REQUIRED', 'Add your name first.');
    const w = await this.invited(u, link);
    // The same phone number on both accounts is one person with two accounts.
    if (w.id === u.id || (callable(w) && callable(w) === callable(u))) throw new AppError(409, 'OWN_PROFILE', 'You cannot endorse yourself.');
    noContact(b.note);
    if (b.skills.some((s) => ![...w.worker!.skills, ...w.worker!.talents].includes(s))) throw new AppError(422, 'VALIDATION', 'Choose skills from the list.');
    await this.db.transaction(async (tx) => {
      await tx.findOneOrFail(User, { where: { id: u.id }, lock: { mode: 'pessimistic_write' } });
      if (await tx.existsBy(Endorsement, { workerId: w.id, authorId: u.id })) throw new AppError(409, 'ALREADY_ENDORSED', 'You already endorsed this worker.');
      if (await tx.countBy(Endorsement, { authorId: u.id, createdAt: MoreThan(new Date(Date.now() - 30 * 86_400_000)) }) >= ENDORSEMENTS_A_MONTH) throw new AppError(429, 'ENDORSE_LIMIT', 'You wrote several endorsements this month. Please wait.');
      await tx.insert(Endorsement, { workerId: w.id, authorId: u.id, ...b });
    });
    await this.alerts.tell([w.id], 'alertEndorsed', { name: u.name }, null);
  }
  /** The worker decides what appears, never what it says. What staff removed stays away. */
  async show(u: User, id: string, status: 'shown' | 'hidden'): Promise<MyProfileView> {
    if (!(await this.db.getRepository(Endorsement).update({ id, workerId: u.id, status: In(['waiting', 'shown', 'hidden']) }, { status })).affected) throw gone();
    return this.mine(u);
  }
  async report(u: User, id: string, details: string): Promise<void> {
    const e = await this.db.getRepository(Endorsement).findOneBy({ id });
    // Only the worker sees one that is not shown.
    if (!e || e.status === 'removed' || (e.status !== 'shown' && e.workerId !== u.id)) throw gone();
    const added = await this.db.createQueryBuilder().insert().into(EndorsementReport).values({ endorsementId: id, reporterId: u.id, details }).orIgnore().returning('id').execute();
    if (!(added.raw as unknown[]).length) return; // Reported before: one is enough.
    const staff = await this.db.getRepository(User).find({ where: ADMINS, select: { id: true } });
    await this.alerts.tell(staff.map((s) => s.id), 'alertEndorseReport', {}, null);
  }

  // The public page

  /** The address is kept, so turning the page on again brings back the same link. */
  async setPublic(u: User, on: boolean): Promise<MyProfileView> {
    const w = this.worker(u);
    await this.db.getRepository(WorkerProfile).update({ userId: u.id }, on ? { publicAt: new Date(), publicSlug: w.publicSlug ?? token().slice(0, 12) } : { publicAt: null });
    return this.mine(u);
  }
  private async publicWorker(slug: string): Promise<User> {
    const w = await this.db.getRepository(WorkerProfile).findOne({ where: { publicSlug: slug }, relations: { user: true } });
    if (!w?.publicAt || w.user.suspendedAt || w.user.deletedAt || roleOf(w.user) !== 'member') throw gone();
    return Object.assign(w.user, { worker: w });
  }
  /** Chosen field by field, so something added to the profile later never appears here by accident. */
  async publicPage(slug: string): Promise<PublicProfileView> {
    const u = await this.publicWorker(slug);
    const p = await this.users.profile(u.id, u.id);
    const first = (name: string) => name.split(' ')[0] ?? '';
    return {
      name: withoutContact(p.name), hasPhoto: Boolean(p.photo), headline: withoutContact(p.headline ?? ''), area: withoutContact(p.area ?? ''), trustLevel: p.trustLevel, idVerified: p.idVerified, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount, jobsCompleted: p.jobsCompleted, memberSince: p.memberSince,
      about: withoutContact(p.about ?? ''), skills: p.skills, licences: p.licences, talents: (p.talents ?? []).map(withoutContact), done: p.done, languages: p.languages,
      experience: (p.experience ?? []).map((e) => ({ ...e, title: withoutContact(e.title), employer: withoutContact(e.employer), description: withoutContact(e.description) })),
      certificates: (p.certificates ?? []).map((c) => ({ ...c, name: withoutContact(c.name), school: withoutContact(c.school) })),
      endorsements: (p.endorsements ?? []).map((e) => ({ ...e, name: first(e.name), note: withoutContact(e.note) })),
      reviews: p.reviews.map((r) => ({ ...r, comment: withoutContact(r.comment) })),
    };
  }
  async publicPhoto(slug: string): Promise<Buffer> {
    const u = await this.publicWorker(slug);
    if (!u.photoId) throw gone();
    return this.faces.read(u.id, u.photoId);
  }

  // Staff

  async reported(): Promise<StaffEndorsementView[]> {
    const rows = await this.db.getRepository(EndorsementReport).find({ where: { resolvedAt: IsNull() }, relations: { endorsement: { author: true, worker: true }, reporter: true }, order: { createdAt: 'ASC' }, take: 100 });
    const byId = new Map<string, StaffEndorsementView>();
    for (const { endorsement: e, reporter, details, createdAt } of rows) {
      const view = byId.get(e.id) ?? { id: e.id, author: { id: e.authorId, name: e.author.name }, worker: { id: e.workerId, name: e.worker.name }, relation: e.relation, skills: e.skills, note: e.note, status: e.status, reports: [] };
      view.reports.push({ name: reporter.name, details, createdAt: createdAt.toISOString() });
      byId.set(e.id, view);
    }
    return [...byId.values()];
  }
  async decide(staff: User, id: string, remove: boolean, reason: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const e = await tx.findOne(Endorsement, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!e) throw gone();
      const open = await tx.update(EndorsementReport, { endorsementId: id, resolvedAt: IsNull() }, { resolvedAt: new Date() });
      if (!open.affected) throw new AppError(409, 'NOTHING_OPEN', 'Someone already decided this.');
      if (remove) await tx.update(Endorsement, { id }, { status: 'removed' });
      await tx.insert(AuditLog, { actorId: staff.id, action: remove ? 'endorsement.removed' : 'endorsement.kept', targetId: id, data: { note: reason } });
    });
  }
  async unchecked(): Promise<StaffCertificateView[]> {
    const rows = await this.db.getRepository(Certificate).find({ where: { checkedAt: IsNull(), user: { suspendedAt: IsNull() } }, relations: { user: true }, order: { createdAt: 'ASC' }, take: 200 });
    return rows.map((c) => ({ ...certificateView(c), person: { id: c.userId, name: c.user.name } }));
  }
  /** Staff saw the paper. As with an ID, no copy is kept. */
  async check(staff: User, id: string, reason: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const c = await tx.findOne(Certificate, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!c) throw gone();
      if (c.checkedAt) return;
      await tx.update(Certificate, { id }, { checkedAt: new Date() });
      await tx.insert(AuditLog, { actorId: staff.id, action: 'certificate.checked', targetId: c.userId, data: { note: `${c.name}: ${reason}` } });
    });
  }
}

const id = () => Param('id', ParseUUIDPipe);

@ApiTags('profiles') @ApiBearerAuth() @Controller()
export class ProfilesController {
  constructor(private readonly svc: ProfilesService) {}
  @MembersOnly() @Get('me/profile') mine(@CurrentUser() u: User) { return this.svc.mine(u); }
  @MembersOnly() @Put('me/profile') about(@CurrentUser() u: User, @ZBody(aboutSchema) b: { about: string; talents: string[] }) { return this.svc.about(u, b); }
  @MembersOnly() @Post('me/experiences') @HttpCode(200) addExperience(@CurrentUser() u: User, @ZBody(experienceSchema) b: ExperienceInput) { return this.svc.saveExperience(u, null, b); }
  @MembersOnly() @Put('me/experiences/:id') experience(@CurrentUser() u: User, @id() x: string, @ZBody(experienceSchema) b: ExperienceInput) { return this.svc.saveExperience(u, x, b); }
  @MembersOnly() @Delete('me/experiences/:id') dropExperience(@CurrentUser() u: User, @id() x: string) { return this.svc.remove(u, Experience, x); }
  @MembersOnly() @Post('me/certificates') @HttpCode(200) addCertificate(@CurrentUser() u: User, @ZBody(certificateSchema) b: CertificateInput) { return this.svc.addCertificate(u, b); }
  @MembersOnly() @Delete('me/certificates/:id') dropCertificate(@CurrentUser() u: User, @id() x: string) { return this.svc.remove(u, Certificate, x); }
  @MembersOnly() @Post('me/endorse-link') @HttpCode(200) link(@CurrentUser() u: User) { return this.svc.newLink(u); }
  @MembersOnly() @Post('me/endorsements/:id/show') @HttpCode(200) show(@CurrentUser() u: User, @id() x: string) { return this.svc.show(u, x, 'shown'); }
  @MembersOnly() @Post('me/endorsements/:id/hide') @HttpCode(200) hide(@CurrentUser() u: User, @id() x: string) { return this.svc.show(u, x, 'hidden'); }
  @MembersOnly() @Put('me/public') setPublic(@CurrentUser() u: User, @ZBody(publicSchema) b: { on: boolean }) { return this.svc.setPublic(u, b.on); }
  @Get('endorse/:token') @Throttle({ default: { limit: 30, ttl: 60_000 } }) invite(@CurrentUser() u: User, @Param('token') t: string) { return this.svc.invite(u, t); }
  @MembersOnly() @Post('endorse/:token') @HttpCode(204) @Throttle({ default: { limit: 10, ttl: 60_000 } }) endorse(@CurrentUser() u: User, @Param('token') t: string, @ZBody(endorseSchema) b: EndorseInput) { return this.svc.endorse(u, t, b); }
  @Post('endorsements/:id/report') @HttpCode(204) @Throttle({ default: { limit: 10, ttl: 60_000 } }) report(@CurrentUser() u: User, @id() x: string, @ZBody(reportTextSchema) b: { details: string }) { return this.svc.report(u, x, b.details); }
}

/** Open to everyone, and only while the worker wants it. Never cached, so turning it off works at once. */
@ApiTags('public') @Public() @Controller('public/workers')
export class PublicProfilesController {
  constructor(private readonly svc: ProfilesService) {}
  @Get(':slug') @Header('cache-control', 'no-store') page(@Param('slug') s: string) { return this.svc.publicPage(s); }
  @Get(':slug/photo') @Header('cache-control', 'no-store') async photo(@Param('slug') s: string) { return new StreamableFile(await this.svc.publicPhoto(s), { type: 'image/jpeg' }); }
}

@ApiTags('admin') @ApiBearerAuth() @Needs('admin') @Controller('admin')
export class StaffProfilesController {
  constructor(private readonly svc: ProfilesService) {}
  @Get('endorsements') reported() { return this.svc.reported(); }
  @Post('endorsements/:id/remove') @HttpCode(204) remove(@CurrentUser() staff: User, @id() x: string, @ZBody(reasonSchema) b: { reason: string }) { return this.svc.decide(staff, x, true, b.reason); }
  @Post('endorsements/:id/keep') @HttpCode(204) keep(@CurrentUser() staff: User, @id() x: string, @ZBody(reasonSchema) b: { reason: string }) { return this.svc.decide(staff, x, false, b.reason); }
  @Get('certificates') unchecked() { return this.svc.unchecked(); }
  @Post('certificates/:id/check') @HttpCode(204) check(@CurrentUser() staff: User, @id() x: string, @ZBody(reasonSchema) b: { reason: string }) { return this.svc.check(staff, x, b.reason); }
}
