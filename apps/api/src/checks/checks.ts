import { Controller, Delete, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { bookCheckSchema, checkNeeded, checkRequestSchema, KEEP_TICKET_DAYS, momentShort, placeSchema, reasonSchema, type BookCheckInput, type CheckRequestInput, type PlaceInput, type PlaceView, type StaffCheckView, type VerificationView } from '@pointme/shared';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { callable, CurrentUser, Needs, MembersOnly } from '../common/auth.js';
import { AppError, ZBody } from '../common/http.js';
import { ADMINS } from '../common/roles.js';
import { AuditLog, IdCheck, MeetingPlace, User, WorkerProfile } from '../db/entities.js';

const OPEN = In(['requested', 'booked']);
const placeView = (p: MeetingPlace): PlaceView => ({ id: p.id, name: p.name, area: p.area, directions: p.directions, days: p.days, opensAt: p.opensAt, closesAt: p.closesAt, active: p.active });
const where = (p: MeetingPlace) => [p.name, p.area, p.directions].filter(Boolean).join(', ');
const gone = () => new AppError(404, 'NOT_FOUND', 'We could not find that request.');

/** Staff saw a document. The meeting has happened, or nothing is left to meet for. */
export async function closeCheck(tx: EntityManager, userId: string): Promise<void> {
  const w = await tx.findOneByOrFail(WorkerProfile, { userId });
  const left = w.skills.some((s) => checkNeeded(s, { idVerified: Boolean(w.idVerifiedAt), licences: w.licences }));
  await tx.update(IdCheck, { userId, status: left ? 'booked' : OPEN }, { status: 'checked' });
}

/** From asking for an ID check to meeting staff. Only the meeting is kept: never a photo, a copy or a number of an ID. */
@Injectable()
export class ChecksService {
  constructor(private readonly db: DataSource, private readonly alerts: AlertsService) {}

  async mine(u: User): Promise<VerificationView> {
    const [check, places] = await Promise.all([this.db.getRepository(IdCheck).findOneBy({ userId: u.id, status: OPEN }), this.db.getRepository(MeetingPlace).find({ where: { active: true }, order: { name: 'ASC' } })]);
    const w = u.worker;
    const waiting = w?.skills.some((s) => checkNeeded(s, { idVerified: Boolean(w.idVerifiedAt), licences: w.licences })) ?? false;
    return {
      status: check ? (check.status === 'booked' ? 'booked' : 'requested') : w?.idVerifiedAt && !waiting ? 'checked' : 'none',
      idChecked: Boolean(w?.idVerifiedAt), places: places.map(placeView),
      request: check ? { id: check.id, wantedAt: check.wantedAt.toISOString(), wish: check.wish, placeId: check.placeId, meetAt: check.meetAt?.toISOString() ?? null, place: check.place } : null,
    };
  }

  /** Asking again changes the open request. A time staff already confirmed has to be agreed again. */
  async ask(u: User, b: CheckRequestInput): Promise<VerificationView> {
    if (!u.worker) throw new AppError(409, 'WORKER_ONLY', 'Make a worker profile first.');
    if ((await this.mine(u)).status === 'checked') throw new AppError(409, 'ALREADY_CHECKED', 'Everything is already checked.');
    const place = b.placeId ? await this.db.getRepository(MeetingPlace).findOneBy({ id: b.placeId, active: true }) : null;
    if (b.placeId && !place) throw new AppError(404, 'NOT_FOUND', 'We could not find that place.');
    await this.db.transaction(async (tx) => {
      await tx.findOneOrFail(User, { where: { id: u.id }, lock: { mode: 'pessimistic_write' } }); // Two taps wait for each other.
      const next = { status: 'requested' as const, wantedAt: new Date(b.wantedAt), wish: b.wish, placeId: place?.id ?? null, place: '', meetAt: null, bookedAt: null, remindedAt: null };
      const open = await tx.findOneBy(IdCheck, { userId: u.id, status: OPEN });
      await tx.save(IdCheck, open ? { ...open, ...next } : { userId: u.id, ...next });
    });
    const staff = await this.db.getRepository(User).find({ where: ADMINS, select: { id: true } });
    await this.alerts.tell(staff.map((s) => s.id).filter((id) => id !== u.id), 'alertCheckAsked', { name: u.name }, null);
    return this.mine(u);
  }

  async cancelMine(u: User): Promise<VerificationView> {
    const check = await this.db.getRepository(IdCheck).findOneBy({ userId: u.id, status: OPEN });
    if (!check) throw gone();
    const r = await this.db.getRepository(IdCheck).update({ id: check.id, status: OPEN }, { status: 'cancelled' });
    if (r.affected && check.staffId && check.meetAt) await this.alerts.tell([check.staffId], 'alertCheckDropped', { name: u.name, when: momentShort(check.meetAt) }, null);
    return this.mine(u);
  }

  // Staff

  async open(): Promise<StaffCheckView[]> {
    const rows = await this.db.getRepository(IdCheck).find({ where: { status: OPEN, user: { suspendedAt: IsNull() } }, relations: { user: { worker: true }, wanted: true, staff: true }, order: { wantedAt: 'ASC' }, take: 200 });
    return rows.map((c) => ({ id: c.id, status: c.status === 'booked' ? 'booked' : 'requested', person: { id: c.userId, name: c.user.name, phone: callable(c.user) }, skills: c.user.worker?.skills ?? [], wantedAt: c.wantedAt.toISOString(), wish: c.wish, wantedPlace: c.wanted ? placeView(c.wanted) : null, meetAt: c.meetAt?.toISOString() ?? null, place: c.place, staff: c.staff?.name ?? null, createdAt: c.createdAt.toISOString() }));
  }

  /** Locks the request and writes its audit row in the same transaction. */
  private change(staff: User, id: string, action: string, note: string, work: (tx: EntityManager, check: IdCheck) => Promise<Partial<IdCheck>>): Promise<IdCheck> {
    return this.db.transaction(async (tx) => {
      const check = await tx.findOne(IdCheck, { where: { id, status: OPEN }, lock: { mode: 'pessimistic_write' } });
      if (!check) throw gone();
      const next = { ...check, ...await work(tx, check) };
      await tx.save(IdCheck, next);
      await tx.insert(AuditLog, { actorId: staff.id, action, targetId: check.userId, data: { note } });
      return next;
    });
  }

  /** Confirms a time and a place, or moves a confirmed one. The person who confirms is the one who meets the worker. */
  async book(staff: User, id: string, b: BookCheckInput): Promise<void> {
    const meetAt = new Date(b.meetAt);
    const check = await this.change(staff, id, 'check.booked', `${momentShort(meetAt)}: ${b.reason}`, async (tx) => {
      const place = b.placeId ? await tx.findOneBy(MeetingPlace, { id: b.placeId, active: true }) : null;
      if (b.placeId && !place) throw new AppError(404, 'NOT_FOUND', 'We could not find that place.');
      return { status: 'booked', meetAt, bookedAt: new Date(), remindedAt: null, staffId: staff.id, placeId: place?.id ?? null, place: place ? where(place) : b.place };
    });
    // The place is on the page, not in the alert: an alert can be read on a locked phone.
    await this.alerts.tell([check.userId], 'alertCheckBooked', { when: momentShort(meetAt) }, null);
  }
  async cancel(staff: User, id: string, reason: string): Promise<void> {
    const check = await this.change(staff, id, 'check.cancelled', reason, async () => ({ status: 'cancelled' }));
    await this.alerts.tell([check.userId], 'alertCheckCancelled', {}, null);
  }

  /** The day before, or two hours before when it was agreed late. Both the worker and the staff member hear it, once. */
  async remind(): Promise<number> {
    const [rows] = await this.db.query(`UPDATE id_checks c SET "remindedAt" = now() FROM users u WHERE u.id = c."userId" AND c.status = 'booked' AND c."remindedAt" IS NULL AND c."meetAt" > now() AND c."meetAt" - c."bookedAt" > interval '3 hours'
      AND c."meetAt" <= now() + CASE WHEN c."meetAt" - c."bookedAt" > interval '24 hours' THEN interval '20 hours' ELSE interval '2 hours' END RETURNING c."userId", c."staffId", c."meetAt", u.name`) as [Array<{ userId: string; staffId: string | null; meetAt: Date; name: string }>, number];
    for (const c of rows) {
      await this.alerts.tell([c.userId], 'alertCheckSoon', { when: momentShort(c.meetAt) }, null);
      if (c.staffId) await this.alerts.tell([c.staffId], 'alertCheckSoonStaff', { when: momentShort(c.meetAt), name: c.name }, null);
    }
    return rows.length;
  }

  /** Where and when someone met staff is not needed for long. That the ID was checked stays on their profile. */
  async forgetOld(): Promise<number> {
    const [, n] = await this.db.query(`DELETE FROM id_checks WHERE status IN ('checked', 'cancelled') AND "updatedAt" < now() - interval '${KEEP_TICKET_DAYS} days'`) as [unknown, number];
    return n;
  }

  // Meeting places

  async places(): Promise<PlaceView[]> { return (await this.db.getRepository(MeetingPlace).find({ order: { active: 'DESC', name: 'ASC' } })).map(placeView); }
  /** A place that is no longer used is switched off, not deleted, so agreed meetings keep it. */
  async savePlace(staff: User, id: string | null, { reason, ...b }: PlaceInput): Promise<PlaceView> {
    return this.db.transaction(async (tx) => {
      if (id && !await tx.existsBy(MeetingPlace, { id })) throw new AppError(404, 'NOT_FOUND', 'We could not find that place.');
      const saved = await tx.save(MeetingPlace, { ...(id ? { id } : {}), ...b });
      await tx.insert(AuditLog, { actorId: staff.id, action: 'place.saved', targetId: saved.id, data: { note: `${b.name}${b.active ? '' : ', switched off'}: ${reason}` } });
      return placeView(await tx.findOneByOrFail(MeetingPlace, { id: saved.id }));
    });
  }
}

@MembersOnly() @ApiTags('verification') @ApiBearerAuth() @Controller('me/verification')
export class ChecksController {
  constructor(private readonly svc: ChecksService) {}
  @Get() mine(@CurrentUser() u: User) { return this.svc.mine(u); }
  @Post() @HttpCode(200) ask(@CurrentUser() u: User, @ZBody(checkRequestSchema) b: CheckRequestInput) { return this.svc.ask(u, b); }
  @Delete() cancel(@CurrentUser() u: User) { return this.svc.cancelMine(u); }
}

@ApiTags('admin') @ApiBearerAuth() @Needs('admin') @Controller('admin')
export class StaffChecksController {
  constructor(private readonly svc: ChecksService) {}
  @Get('checks') open() { return this.svc.open(); }
  @Post('checks/:id/book') @HttpCode(204) book(@CurrentUser() staff: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(bookCheckSchema) b: BookCheckInput) { return this.svc.book(staff, id, b); }
  @Post('checks/:id/cancel') @HttpCode(204) cancel(@CurrentUser() staff: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(reasonSchema) b: { reason: string }) { return this.svc.cancel(staff, id, b.reason); }
  @Get('places') places() { return this.svc.places(); }
  @Needs('super') @Post('places') @HttpCode(200) addPlace(@CurrentUser() staff: User, @ZBody(placeSchema) b: PlaceInput) { return this.svc.savePlace(staff, null, b); }
  @Needs('super') @Post('places/:id') @HttpCode(200) changePlace(@CurrentUser() staff: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(placeSchema) b: PlaceInput) { return this.svc.savePlace(staff, id, b); }
}
