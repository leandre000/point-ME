import { Controller, Delete, Get, HttpCode, Injectable, Logger, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { approximate, askHelpSchema, canTransition, checkNeeded, createJobSchema, createOfferSchema, distanceKm, draftSchema, GOLD_MINUTES, inServiceArea, JOB_LIFETIME_HOURS, MAX_OPEN_JOBS, messageSchema, MIN_PRICES, nearbySchema, reportSchema, reviewSchema, tellAllAtOnce, type CategoryId, type CreateJob, type CreateOffer, type JobDraft, type JobStatus, type JobView, type MessageView } from '@pointme/shared';
import { DataSource, EntityManager, In, IsNull, MoreThan, Not, Repository } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { BillingService } from '../billing/billing.js';
import { InvitesService } from '../invites/invites.js';
import { callable, CurrentUser, needsContact, MembersOnly } from '../common/auth.js';
import { AppError, ZBody, ZQuery } from '../common/http.js';
import { safeError } from '../common/safe-error.js';
import { MEMBER_SQL } from '../common/roles.js';
import { Alert, Block, Job, Message, Offer, Report, Review, SavedJob, SavedWorker, User, WorkerProfile } from '../db/entities.js';
import { AiService } from '../integrations/integrations.js';
import { RealtimeGateway } from '../realtime/realtime.js';
import { apart } from '../users/blocks.js';
import { boxSql, distanceSql, personView, type Nearby } from '../users/users.js';

const RELATIONS = { client: { worker: true }, worker: { worker: true }, offers: { worker: { worker: true } }, photos: true, voice: true } as const;
const notFound = () => new AppError(404, 'NOT_FOUND', 'Job not found.');

@Injectable()
export class JobsService {
  private readonly log = new Logger('Jobs');
  constructor(private readonly db: DataSource, private readonly billing: BillingService, private readonly invites: InvitesService, private readonly alerts: AlertsService, private readonly live: RealtimeGateway, @InjectRepository(Job) private readonly jobs: Repository<Job>, @InjectRepository(WorkerProfile) private readonly workers: Repository<WorkerProfile>, @InjectRepository(Message) private readonly messages: Repository<Message>, @InjectRepository(Review) private readonly reviews: Repository<Review>) {}

  private view(job: Job, viewer: User, from: { lat: number; lng: number } | null = null, reviewed = false, saved = false): JobView {
    const role = job.clientId === viewer.id ? 'client' : job.workerId === viewer.id ? 'worker' : 'viewer';
    // Exact location and phone are for the two matched people only.
    const live = job.status === 'matched' || job.status === 'disputed';
    // A worker needs the door only while the job is active, so a cancelled or finished job hides it again.
    const exact = role === 'client' || (role === 'worker' && live);
    const offers = (job.offers ?? []).filter((o) => role === 'client' ? o.status !== 'withdrawn' : o.workerId === viewer.id);
    const status: JobStatus = job.status === 'open' && job.expiresAt <= new Date() ? 'expired' : job.status;
    // A voice can say more than the client meant to, so fewer people get it, and for less time, than the written words:
    // workers while the job is open, then only the one who was chosen, and nobody but the client once it ends.
    const mayHear = role === 'client' || (role === 'worker' ? live : status === 'open' && Boolean(viewer.worker));
    const other = !live ? null : role === 'client' ? job.worker : role === 'worker' ? job.client : null;
    return {
      id: job.id, category: job.category, title: job.title, description: job.description, suggestedPrice: job.suggestedPrice, agreedPrice: role !== 'viewer' ? job.agreedPrice : null,
      urgency: job.urgency, status, area: job.area, ...(exact ? { lat: job.lat, lng: job.lng } : approximate(job)), exactLocation: exact,
      startsAt: job.startsAt?.toISOString() ?? null, askedForMe: job.askedWorkerId === viewer.id, ...(role === 'client' ? {} : { saved }),
      distanceKm: from ? Math.round(distanceKm(from, job) * 10) / 10 : null, createdAt: job.createdAt.toISOString(), expiresAt: job.expiresAt.toISOString(), role,
      clientDone: Boolean(job.clientDoneAt), workerDone: Boolean(job.workerDoneAt), client: personView(job.client), worker: job.worker ? personView(job.worker) : null,
      offers: offers.toSorted((a, b) => a.price - b.price).map((o) => ({ id: o.id, price: o.price, materials: o.materials, etaMinutes: o.etaMinutes, message: o.message, status: o.status, createdAt: o.createdAt.toISOString(), worker: personView(o.worker) })),
      offerCount: (job.offers ?? []).filter((o) => o.status === 'pending').length, reviewedByMe: reviewed,
      photos: (job.photos ?? []).toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).map((p) => p.id),
      voice: job.voice && mayHear ? { id: job.voice.id, seconds: job.voice.seconds, type: job.voice.type } : null,
      contactPhone: other ? callable(other) : null, contactConfirmed: Boolean(other?.phone && callable(other) === other.phone),
    };
  }

  async get(id: string, viewer: User): Promise<JobView> {
    const job = await this.jobs.findOne({ where: { id }, relations: RELATIONS });
    if (!job) throw notFound();
    const involved = job.clientId === viewer.id || job.workerId === viewer.id || job.offers.some((o) => o.workerId === viewer.id);
    if (!involved && (job.status !== 'open' || job.expiresAt <= new Date() || job.client.suspendedAt || await this.blocked(viewer.id, job.clientId))) throw notFound();
    return this.view(job, viewer, viewer.worker, await this.reviews.existsBy({ jobId: id, authorId: viewer.id }), await this.db.getRepository(SavedJob).existsBy({ userId: viewer.id, jobId: id }));
  }

  /** Once a trade has enough finished jobs, the guide shows what people really paid: the middle half, rounded to 500. */
  async price(draft: JobDraft): Promise<JobDraft> {
    const [r] = await this.db.query(`SELECT count(*)::int AS n, percentile_cont(0.25) WITHIN GROUP (ORDER BY "agreedPrice") AS low, percentile_cont(0.75) WITHIN GROUP (ORDER BY "agreedPrice") AS high FROM jobs WHERE category = $1 AND status = 'completed' AND "completedAt" > now() - interval '180 days'`, [draft.category]) as Array<{ n: number; low: number | null; high: number | null }>;
    if (!r || r.n < MIN_PRICES || r.low === null || r.high === null) return draft;
    const round = (x: number) => Math.max(1000, Math.round(x / 500) * 500);
    return { ...draft, priceMin: round(r.low), priceMax: round(r.high), priceSource: 'finished_jobs' };
  }

  async create(user: User, input: CreateJob): Promise<JobView> {
    if (!user.name) throw new AppError(409, 'NAME_REQUIRED', 'Add your name first so workers know who they are helping.');
    needsContact(user);
    if (!inServiceArea(input)) throw new AppError(409, 'OUT_OF_AREA', 'PointMe is only open in Kigali for now.');
    if (input.askedWorkerId) await this.checkAsked(user, input.askedWorkerId, input.category);
    const { job, repeated } = await this.db.transaction(async (tx) => {
      // Locking the person makes the limit and the repeat check hold when several requests arrive together.
      await tx.findOneOrFail(User, { where: { id: user.id }, lock: { mode: 'pessimistic_write' } });
      const earlier = input.requestKey ? await tx.findOneBy(Job, { clientId: user.id, requestKey: input.requestKey }) : null;
      if (earlier) return { job: earlier, repeated: true };
      if ((await tx.countBy(Job, { clientId: user.id, status: 'open', expiresAt: MoreThan(new Date()) })) >= MAX_OPEN_JOBS) throw new AppError(409, 'TOO_MANY_OPEN', `You already have ${MAX_OPEN_JOBS} open jobs. Close one first.`);
      return { job: await tx.save(Job, { ...input, clientId: user.id, status: 'open' as const, expiresAt: input.startsAt ? new Date(input.startsAt) : new Date(Date.now() + JOB_LIFETIME_HOURS[input.urgency] * 3_600_000) }), repeated: false };
    });
    if (repeated) return this.get(job.id, user);
    const near = await this.workersFor(job);
    const asked = input.askedWorkerId;
    if (asked) await this.alerts.tell([asked], 'alertAsked', { name: user.name, title: job.title }, job.id);
    const others = near.filter((n) => n.id !== asked);
    const gold = tellAllAtOnce(job) ? [] : others.filter((n) => n.gold);
    // Nobody waits when there is no Gold member to go first.
    const first = gold.length ? gold : others;
    if (first.length < others.length) {
      await this.jobs.update(job.id, { tellLaterAt: new Date(Date.now() + GOLD_MINUTES * 60_000) });
      setTimeout(() => void this.tellOthers().catch((e: unknown) => this.log.error(JSON.stringify({ step: 'jobAlerts', error: safeError(e) }))), GOLD_MINUTES * 60_000 + 500).unref();
    }
    await this.alerts.tell(first.map((n) => n.id), 'alertNewJob', { area: job.area, title: job.title }, job.id);
    return this.get(job.id, user);
  }

  /** Workers near a job who do that work and take jobs now. */
  private workersFor(job: Pick<Job, 'lat' | 'lng' | 'category' | 'clientId'>): Promise<Array<{ id: string; gold: boolean }>> {
    return this.workers.createQueryBuilder('w').innerJoin('w.user', 'u').select('w."userId"', 'id').addSelect('coalesce(u."goldEndsAt" > now(), false)', 'gold').where(boxSql('w')).andWhere(`${distanceSql('w')} <= w."radiusKm"`).andWhere('w."isAvailable" AND :category = ANY(w.skills) AND w."userId" <> :me AND u."suspendedAt" IS NULL').andWhere(MEMBER_SQL).andWhere(apart(':me', 'w."userId"'))
      .setParameters({ lat: job.lat, lng: job.lng, r: 20, category: job.category, me: job.clientId }).limit(200).getRawMany<{ id: string; gold: boolean }>();
  }
  /** Five minutes after Gold members, everyone else. Also run with the housekeeping, in case the server slept in between. */
  async tellOthers(): Promise<number> {
    const [rows] = await this.db.query(`UPDATE jobs SET "tellLaterAt" = NULL WHERE "tellLaterAt" <= now() RETURNING id, status, "expiresAt"`) as [Array<{ id: string; status: JobStatus; expiresAt: Date }>, number];
    let told = 0;
    for (const r of rows) {
      if (r.status !== 'open' || r.expiresAt <= new Date()) continue;
      const job = await this.jobs.findOneByOrFail({ id: r.id });
      const knows = new Set((await this.db.getRepository(Alert).find({ where: { jobId: r.id, key: In(['alertNewJob', 'alertAsked']) }, select: { id: true, userId: true } })).map((a) => a.userId));
      const others = (await this.workersFor(job)).map((n) => n.id).filter((id) => !knows.has(id));
      await this.alerts.tell(others, 'alertNewJob', { area: job.area, title: job.title }, job.id);
      told += others.length;
    }
    return told;
  }

  /** You can ask for someone you saved or worked with, so nobody can send alerts to strangers one by one. */
  private async checkAsked(user: User, workerId: string, category: string): Promise<void> {
    const w = await this.workers.findOne({ where: { userId: workerId }, relations: { user: true } });
    const known = await this.db.getRepository(SavedWorker).existsBy({ clientId: user.id, workerId }) || await this.jobs.existsBy({ clientId: user.id, workerId, status: 'completed' });
    if (!w || !known || w.user.suspendedAt || workerId === user.id || await this.blocked(user.id, workerId)) throw new AppError(404, 'NOT_FOUND', 'We could not find that worker.');
    if (!w.skills.some((s) => s === category)) throw new AppError(409, 'ASKED_SKILL', 'This worker does not do that kind of work.');
  }

  async nearby(user: User, q: Nearby): Promise<JobView[]> {
    const qb = this.jobs.createQueryBuilder('j').leftJoinAndSelect('j.client', 'c').leftJoinAndSelect('c.worker', 'cw').leftJoinAndSelect('j.photos', 'p').leftJoinAndSelect('j.voice', 'v').leftJoinAndSelect('j.offers', 'o').leftJoinAndSelect('o.worker', 'ow').leftJoinAndSelect('ow.worker', 'oww')
      .where(`j.status = 'open' AND j."expiresAt" > now() AND j."clientId" <> :me AND c."suspendedAt" IS NULL`).andWhere(apart(':me', 'j."clientId"')).andWhere(`((${boxSql('j')} AND ${distanceSql('j')} <= :r) OR j."askedWorkerId" = :me)`)
      .setParameters({ me: user.id, lat: q.lat, lng: q.lng, r: q.radiusKm }).orderBy('j.createdAt', 'DESC').take(50);
    if (q.category) qb.andWhere('j.category = :category', { category: q.category });
    // A worker cannot answer other trades, so they are left out unless asked for.
    else if (user.worker) qb.andWhere('j.category = ANY(:skills)', { skills: user.worker.skills });
    if (q.when) qb.andWhere('j.urgency IN (:...when)', { when: q.when === 'today' ? ['now', 'today'] : [q.when] });
    const kept = await this.savedIds(user.id);
    // Jobs that ask for this worker by name come first.
    return (await qb.getMany()).map((j) => this.view(j, user, q, false, kept.has(j.id))).toSorted((a, b) => Number(b.askedForMe) - Number(a.askedForMe));
  }

  private async savedIds(userId: string): Promise<Set<string>> { return new Set((await this.db.getRepository(SavedJob).findBy({ userId })).map((s) => s.jobId)); }

  /** Kept jobs that can still be answered. One that is taken or over leaves the list by itself. */
  async savedJobs(user: User): Promise<JobView[]> {
    const rows = await this.jobs.createQueryBuilder('j').innerJoin(SavedJob, 's', 's."jobId" = j.id AND s."userId" = :me').innerJoin('j.client', 'c').select('j.id', 'id')
      .where(`j.status = 'open' AND j."expiresAt" > now() AND c."suspendedAt" IS NULL`).andWhere(apart(':me', 'j."clientId"')).setParameter('me', user.id).orderBy('s."createdAt"', 'DESC').limit(50).getRawMany<{ id: string }>();
    const jobs = await this.jobs.find({ where: { id: In(rows.map((r) => r.id)) }, relations: RELATIONS });
    return rows.flatMap((r) => jobs.filter((j) => j.id === r.id)).map((j) => this.view(j, user, user.worker, false, true));
  }
  /** Only a job this person may read can be kept, so an id says nothing about somebody else's job. */
  async saveJob(user: User, id: string): Promise<void> {
    if ((await this.get(id, user)).role === 'client') throw notFound();
    await this.db.getRepository(SavedJob).upsert({ userId: user.id, jobId: id }, ['userId', 'jobId']);
  }
  async unsaveJob(user: User, jobId: string): Promise<void> { await this.db.getRepository(SavedJob).delete({ userId: user.id, jobId }); }

  async mine(user: User): Promise<JobView[]> {
    const rows = await this.jobs.find({ where: [{ clientId: user.id }, { workerId: user.id }], relations: RELATIONS, order: { createdAt: 'DESC' }, take: 50 });
    return rows.map((j) => this.view(j, user, null));
  }

  async offer(user: User, jobId: string, input: CreateOffer): Promise<JobView> {
    needsContact(user);
    if (!user.worker) throw new AppError(409, 'NOT_A_WORKER', 'Set up your worker profile before sending offers.');
    const mayOffer = await this.billing.canOffer(user);
    const { clientId, title } = await this.db.transaction(async (tx) => {
      const job = await this.lock(tx, jobId);
      if (job.clientId === user.id) throw new AppError(409, 'OWN_JOB', 'You cannot send an offer on your own job.');
      if (job.status !== 'open' || job.expiresAt <= new Date() || await this.blocked(user.id, job.clientId)) throw new AppError(409, 'JOB_CLOSED', 'This job is no longer open.');
      if (!user.worker!.skills.includes(job.category)) throw new AppError(409, 'SKILL_MISMATCH', 'Add this skill to your profile before sending an offer.');
      const missing = checkNeeded(job.category, { idVerified: Boolean(user.worker!.idVerifiedAt), licences: user.worker!.licences });
      if (missing === 'licence') throw new AppError(403, 'LICENCE_REQUIRED', 'This kind of job needs a licence that our staff have seen. Bring it to a PointMe onboarding point.');
      if (missing === 'id') throw new AppError(403, 'ID_REQUIRED', 'This kind of job needs a verified ID. Visit a PointMe onboarding point to get verified.');
      // A plan limits new offers only. Changing one that was already sent is always allowed.
      if (!mayOffer && !(await tx.existsBy(Offer, { jobId, workerId: user.id }))) throw this.billing.planRequired();
      await tx.upsert(Offer, { jobId, workerId: user.id, ...input, status: 'pending' }, ['jobId', 'workerId']);
      return { clientId: job.clientId, title: job.title };
    });
    this.live.toUser(clientId, 'offer:new', { jobId });
    await this.alerts.tell([clientId], 'alertNewOffer', { name: user.name, title }, jobId);
    return this.get(jobId, user);
  }

  /** Two taps, two devices or two offers at once: the row lock lets exactly one win. */
  async accept(user: User, jobId: string, offerId: string): Promise<JobView> {
    const { workerId, title } = await this.db.transaction(async (tx) => {
      const job = await this.lock(tx, jobId);
      if (job.clientId !== user.id) throw notFound();
      if (job.expiresAt <= new Date()) throw new AppError(409, 'JOB_CLOSED', 'This job has expired. Post it again to get new offers.');
      this.move(job, 'matched');
      const offer = await tx.findOne(Offer, { where: { id: offerId, jobId, status: 'pending' }, relations: { worker: true } });
      if (!offer || offer.worker.suspendedAt || offer.worker.deletedAt || await this.blocked(user.id, offer.workerId)) throw new AppError(409, 'OFFER_GONE', 'That offer is no longer available.');
      await tx.update(Job, jobId, { status: 'matched', workerId: offer.workerId, agreedPrice: offer.price, matchedAt: new Date() });
      await tx.update(Offer, { jobId, id: Not(offerId), status: 'pending' }, { status: 'declined' });
      await tx.update(Offer, offerId, { status: 'accepted' });
      return { workerId: offer.workerId, title: job.title };
    });
    this.live.toUser(workerId, 'job:update', { jobId });
    await this.alerts.tell([workerId], 'alertAccepted', { title }, jobId);
    return this.get(jobId, user);
  }

  /** Both sides confirm. The job completes, and the worker's count goes up, exactly once. */
  async done(user: User, jobId: string): Promise<JobView> {
    const news = await this.db.transaction(async (tx) => {
      const job = await this.lock(tx, jobId);
      const side = this.side(job, user);
      if (job.status !== 'matched') throw new AppError(409, 'BAD_STATE', 'This job cannot be marked as done right now.');
      if (side === 'client' ? job.clientDoneAt : job.workerDoneAt) return false;
      if (side === 'client') job.clientDoneAt = new Date(); else job.workerDoneAt = new Date();
      if (job.clientDoneAt && job.workerDoneAt) {
        this.move(job, 'completed');
        job.completedAt = new Date();
        await tx.increment(WorkerProfile, { userId: job.workerId! }, 'jobsCompleted', 1);
      }
      await tx.update(Job, jobId, { status: job.status, clientDoneAt: job.clientDoneAt, workerDoneAt: job.workerDoneAt, completedAt: job.completedAt });
      return true;
    });
    if (!news) return this.get(jobId, user);
    const job = await this.changed(jobId, user);
    // The job is finished whatever happens here. The timed work looks again.
    if (job.status === 'completed' && job.worker) await this.invites.settle([job.client.id, job.worker.id]).catch(() => undefined);
    return job;
  }

  async cancel(user: User, jobId: string): Promise<JobView> {
    await this.db.transaction(async (tx) => { const job = await this.lock(tx, jobId); this.side(job, user); if (job.status === 'disputed') throw new AppError(409, 'BAD_STATE', 'Our team is reviewing this job and will close it.'); this.move(job, 'cancelled'); await tx.update(Job, jobId, { status: 'cancelled' }); });
    return this.changed(jobId, user);
  }

  async review(user: User, jobId: string, input: { stars: number; comment: string }): Promise<JobView> {
    await this.db.transaction(async (tx) => {
      const job = await this.lock(tx, jobId);
      const side = this.side(job, user);
      if (job.status !== 'completed') throw new AppError(409, 'BAD_STATE', 'You can review once the job is complete.');
      if (await tx.existsBy(Review, { jobId, authorId: user.id })) throw new AppError(409, 'ALREADY_REVIEWED', 'You already reviewed this job.');
      const subjectId = side === 'client' ? job.workerId! : job.clientId;
      await tx.insert(Review, { jobId, authorId: user.id, subjectId, ...input });
      if (side === 'client') await tx.createQueryBuilder().update(WorkerProfile).set({ ratingSum: () => '"ratingSum" + :stars', ratingCount: () => '"ratingCount" + 1' }).where('"userId" = :subjectId', { subjectId }).setParameter('stars', input.stars).execute();
    });
    return this.get(jobId, user);
  }

  async listMessages(user: User, jobId: string): Promise<MessageView[]> {
    await this.member(user, jobId);
    // Whoever reads the chat has seen what its alerts were about.
    await this.alerts.markJob(user.id, jobId, 'alertMessage');
    return (await this.messages.find({ where: { jobId }, order: { createdAt: 'DESC' }, take: 500 })).toReversed().map(messageView);
  }
  async sendMessage(user: User, jobId: string, body: string): Promise<MessageView> {
    const job = await this.member(user, jobId);
    if (job.status !== 'matched' && job.status !== 'disputed') throw new AppError(409, 'CHAT_CLOSED', 'This chat is closed.');
    const m = messageView(await this.messages.save({ jobId, senderId: user.id, body }));
    this.live.toJob(jobId, 'message', m);
    // The text itself stays out of the alert, because alerts pass through the push provider.
    await this.alerts.tell([job.clientId === user.id ? job.workerId! : job.clientId], 'alertMessage', { name: user.name }, jobId);
    return m;
  }

  async report(user: User, b: { jobId: string; reason: string; details: string }): Promise<{ id: string }> {
    const { id, other, title } = await this.db.transaction(async (tx) => {
      const job = await this.lock(tx, b.jobId);
      const side = this.side(job, user);
      if (!job.workerId) throw new AppError(409, 'BAD_STATE', 'There is no one to report on this job yet.');
      const other = side === 'client' ? job.workerId : job.clientId;
      const open = await tx.findOneBy(Report, { jobId: job.id, reporterId: user.id, resolvedAt: IsNull() });
      if (open) return { id: open.id, other: null, title: job.title }; // Sent twice: keep the first.
      const r = await tx.save(Report, { ...b, reporterId: user.id, subjectId: other });
      const disputed = canTransition(job.status, 'disputed');
      if (disputed) await tx.update(Job, job.id, { status: 'disputed' });
      return { id: r.id, other: disputed ? other : null, title: job.title };
    });
    if (other) { this.live.toUser(other, 'job:update', { jobId: b.jobId }); await this.alerts.tell([other], 'alertDisputed', { title }, b.jobId); }
    return { id };
  }

  private blocked(a: string, b: string): Promise<boolean> { return this.db.getRepository(Block).existsBy([{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }]); }
  private async lock(tx: EntityManager, id: string): Promise<Job> { const j = await tx.findOne(Job, { where: { id }, lock: { mode: 'pessimistic_write' } }); if (!j) throw notFound(); return j; }
  private side(job: Job, u: User): 'client' | 'worker' { if (job.clientId === u.id) return 'client'; if (job.workerId === u.id) return 'worker'; throw notFound(); }
  private move(job: Job, to: JobStatus) { if (!canTransition(job.status, to)) throw new AppError(409, 'BAD_STATE', `A job that is ${job.status} cannot become ${to}.`); job.status = to; }
  private async member(u: User, jobId: string): Promise<Job> { const j = await this.jobs.findOneBy({ id: jobId }); if (!j) throw notFound(); this.side(j, u); return j; }
  private async changed(jobId: string, user: User): Promise<JobView> {
    const v = await this.get(jobId, user);
    const other = v.role === 'client' ? v.worker?.id : v.client.id;
    const key = v.status === 'completed' ? 'alertCompleted' : v.status === 'cancelled' ? 'alertCancelled' : 'alertConfirmed';
    if (other) { this.live.toUser(other, 'job:update', { jobId }); await this.alerts.tell([other], key, { name: user.name, title: v.title }, jobId); }
    return v;
  }
}
const messageView = (m: Message): MessageView => ({ id: m.id, jobId: m.jobId, senderId: m.senderId, body: m.body, createdAt: m.createdAt.toISOString() });

@ApiTags('jobs') @ApiBearerAuth() @Controller()
export class JobsController {
  constructor(private readonly svc: JobsService, private readonly ai: AiService) {}
  /** Only for questions the app could not answer by itself, and only when staff switched AI on. */
  @Post('ai/help') @HttpCode(200) @Throttle({ default: { limit: 10, ttl: 60_000 } }) async help(@ZBody(askHelpSchema) b: { text: string }) { return { topic: await this.ai.helpTopic(b.text) }; }
  @MembersOnly() @Post('ai/draft-job') @HttpCode(200) @Throttle({ default: { limit: 10, ttl: 60_000 } }) async draft(@ZBody(draftSchema) b: { text: string; category?: CategoryId }) { return this.svc.price(await this.ai.draft(b.text, b.category)); }
  @MembersOnly() @Post('jobs') create(@CurrentUser() u: User, @ZBody(createJobSchema) b: CreateJob) { return this.svc.create(u, b); }
  @MembersOnly() @Get('jobs/nearby') nearby(@CurrentUser() u: User, @ZQuery(nearbySchema) q: Nearby) { return this.svc.nearby(u, q); }
  @MembersOnly() @Get('me/saved-jobs') savedJobs(@CurrentUser() u: User) { return this.svc.savedJobs(u); }
  @MembersOnly() @Put('me/saved-jobs/:id') @HttpCode(204) saveJob(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.saveJob(u, id); }
  @MembersOnly() @Delete('me/saved-jobs/:id') @HttpCode(204) unsaveJob(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.unsaveJob(u, id); }
  @Get('jobs/mine') mine(@CurrentUser() u: User) { return this.svc.mine(u); }
  @Get('jobs/:id') get(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.get(id, u); }
  @MembersOnly() @Post('jobs/:id/offers') offer(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(createOfferSchema) b: CreateOffer) { return this.svc.offer(u, id, b); }
  @MembersOnly() @Post('jobs/:id/offers/:offerId/accept') @HttpCode(200) accept(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Param('offerId', ParseUUIDPipe) offerId: string) { return this.svc.accept(u, id, offerId); }
  @Post('jobs/:id/done') @HttpCode(200) done(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.done(u, id); }
  @Post('jobs/:id/cancel') @HttpCode(200) cancel(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.cancel(u, id); }
  @Post('jobs/:id/reviews') review(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(reviewSchema) b: { stars: number; comment: string }) { return this.svc.review(u, id, b); }
  @Get('jobs/:id/messages') messages(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.listMessages(u, id); }
  @Post('jobs/:id/messages') send(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(messageSchema) b: { body: string }) { return this.svc.sendMessage(u, id, b.body); }
  @Post('reports') report(@CurrentUser() u: User, @ZBody(reportSchema) b: { jobId: string; reason: string; details: string }) { return this.svc.report(u, b); }
}
