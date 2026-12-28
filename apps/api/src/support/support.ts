import { Controller, Get, HttpCode, Injectable, Logger, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { findTicketsSchema, STAFF_PAGE, SUPPORT_EMAIL, supportAssignSchema, type FindTickets, supportReplySchema, supportSchema, supportStatusSchema, t, ticketName, type AdminTicketRow, type AdminTicketView, type SupportInput, type SupportStatus, type RequestRow, type SupportView } from '@pointme/shared';
import type { Request } from 'express';
import { DataSource, EntityManager, ILike, In, IsNull, Not } from 'typeorm';
import { AlertsService } from '../alerts/alerts.js';
import { CurrentUser, Needs, Open } from '../common/auth.js';
import { AppError, visitor, ZBody, ZQuery } from '../common/http.js';
import { goldUntil } from '../common/gold.js';
import { like } from '../common/sql.js';
import { roleOf, STAFF } from '../common/roles.js';
import { webUrl } from '../config.js';
import { AuditLog, Job, SupportMessage, SupportTicket, User } from '../db/entities.js';
import { EmailBudget } from '../integrations/email-budget.js';
import { EmailService } from '../integrations/integrations.js';
import { emailText } from './email-text.js';

const byTime = { messages: { createdAt: 'ASC' } } as const;
const cancelled = (x: SupportTicket) => x.status === 'solved' && x.cancelledAt !== null;
const rowView = (x: SupportTicket): RequestRow => ({ id: x.id, number: x.number, topic: x.topic, status: x.status, cancelled: cancelled(x), newAnswer: x.messages.some((m) => m.staffId && !m.private && m.createdAt > (x.seenAt ?? x.createdAt)), createdAt: x.createdAt.toISOString() });
const mineView = (x: SupportTicket): SupportView => ({ ...rowView(x), messages: x.messages.filter((m) => !m.private).map((m) => ({ id: m.id, from: m.staffId ? 'staff' : 'person', body: m.body, createdAt: m.createdAt.toISOString() })) });

@Injectable()
export class SupportService {
  private readonly log = new Logger('Support');
  constructor(private readonly db: DataSource, private readonly budget: EmailBudget, private readonly email: EmailService, private readonly alerts: AlertsService) {}

  /** Saved first. The email comes after, so a mail problem can never lose a request. */
  async create(b: SupportInput, who: User | undefined, from: string): Promise<SupportView> {
    const repeated = await this.db.getRepository(SupportTicket).findOne({ where: { requestKey: b.requestKey }, relations: { messages: true }, order: byTime });
    if (repeated) return mineView(repeated);
    // Only a job of their own. Anything else is answered as if it did not exist.
    if (b.jobId && (!who || !await this.db.getRepository(Job).existsBy([{ id: b.jobId, clientId: who.id }, { id: b.jobId, workerId: who.id }]))) throw new AppError(404, 'NOT_FOUND', 'We could not find that job.');
    if (!this.tester(who)) await this.budget.takeRequest(b.email, from);
    const id = await this.db.transaction(async (tx) => {
      // Two sends in the same moment: the second waits here and finds the first.
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [b.requestKey]);
      const first = await tx.findOneBy(SupportTicket, { requestKey: b.requestKey });
      if (first) return first.id;
      const ticket = await tx.save(SupportTicket, { userId: who?.id ?? null, topic: b.topic, email: b.email, locale: b.locale ?? who?.locale ?? 'rw', jobId: b.jobId ?? null, requestKey: b.requestKey, priority: b.topic === 'safety' ? 2 : who && goldUntil(who) ? 1 : 0 });
      await tx.insert(SupportMessage, { ticketId: ticket.id, body: b.message });
      return ticket.id;
    });
    void this.sendWaiting();
    return mineView(await this.load(id));
  }

  async mine(userId: string): Promise<SupportView[]> {
    return (await this.db.getRepository(SupportTicket).find({ where: { userId }, relations: { messages: true }, order: { createdAt: 'DESC', ...byTime }, take: 50 })).map(mineView);
  }

  /** Without the messages, so a phone left open on the list shows none. */
  async rows(userId: string): Promise<RequestRow[]> {
    return (await this.db.getRepository(SupportTicket).find({ where: { userId }, relations: { messages: true }, order: { createdAt: 'DESC' }, take: 200 })).map(rowView);
  }
  /** Somebody else's number is answered like one that does not exist. */
  async one(userId: string, number: string): Promise<SupportView> {
    const x = /^\d{1,9}$/.test(number) ? await this.db.getRepository(SupportTicket).findOne({ where: { userId, number: Number(number) }, relations: { messages: true }, order: byTime }) : null;
    if (!x) throw new AppError(404, 'NOT_FOUND', 'We could not find that request.');
    return mineView(x);
  }
  async seen(userId: string, id: string): Promise<void> {
    const { affected } = await this.db.getRepository(SupportTicket).update({ id, userId }, { seenAt: () => 'now()', updatedAt: () => '"updatedAt"' });
    if (!affected) throw new AppError(404, 'NOT_FOUND', 'We could not find that request.');
  }
  /** Cancelling twice changes nothing. A solved request has nothing left to cancel. */
  async cancel(userId: string, id: string): Promise<SupportView> {
    await this.db.transaction(async (tx) => {
      const x = await tx.findOne(SupportTicket, { where: { id, userId }, lock: { mode: 'pessimistic_write' } });
      if (!x) throw new AppError(404, 'NOT_FOUND', 'We could not find that request.');
      if (cancelled(x)) return;
      if (x.status === 'solved') throw new AppError(409, 'REQUEST_CLOSED', 'This request is already solved.');
      const now = new Date();
      await tx.update(SupportTicket, id, { status: 'solved', solvedAt: now, cancelledAt: now });
      await tx.insert(AuditLog, { actorId: userId, action: 'support.cancelled', targetId: id, data: { note: ticketName(x.number) } });
    });
    return mineView(await this.load(id));
  }

  /** Writing again opens a solved or cancelled request, and staff hear about it. */
  async add(who: User, id: string, body: string, from: string): Promise<SupportView> {
    const own = await this.db.getRepository(SupportTicket).findOneBy({ id, userId: who.id });
    if (!own) throw new AppError(404, 'NOT_FOUND', 'We could not find that request.');
    if (!this.tester(who)) await this.budget.takeRequest(own.email, from);
    await this.db.transaction(async (tx) => {
      const ticket = await tx.findOneOrFail(SupportTicket, { where: { id }, lock: { mode: 'pessimistic_write' } });
      await tx.insert(SupportMessage, { ticketId: id, body });
      await tx.update(SupportTicket, id, { status: ticket.status === 'solved' ? 'open' : ticket.status, solvedAt: null, cancelledAt: null, mailedAt: null, mailTries: 0, mailAfter: new Date() });
    });
    void this.sendWaiting();
    return mineView(await this.load(id));
  }

  /** Signed in as a listed test account, which needs the shared code. Only typing its address is not enough. */
  private tester(who?: User): boolean { return Boolean(who?.loginEmail && this.email.isTest(who.loginEmail)); }

  private async load(id: string): Promise<SupportTicket> {
    const ticket = await this.db.getRepository(SupportTicket).findOne({ where: { id }, relations: { messages: true }, order: byTime });
    if (!ticket) throw new AppError(404, 'NOT_FOUND', 'We could not find that request.');
    return ticket;
  }

  // Staff

  async inbox({ status: show, q, page }: FindTickets): Promise<AdminTicketRow[]> {
    const status: SupportStatus = show === 'cancelled' ? 'solved' : show;
    const kind = { status, ...(status === 'solved' ? { cancelledAt: show === 'cancelled' ? Not(IsNull()) : IsNull() } : {}) };
    const number = /^(?:pm-?)?(\d{1,9})$/i.exec(q)?.[1];
    const where = q ? [{ ...kind, email: ILike(like(q)) }, { ...kind, user: { name: ILike(like(q)) } }, ...(number ? [{ ...kind, number: Number(number) }] : [])] : kind;
    const rows = await this.db.getRepository(SupportTicket).find({ where, relations: { messages: true, user: true, assignee: true }, order: { ...(status === 'solved' ? {} : { priority: 'DESC' as const }), updatedAt: status === 'solved' ? 'DESC' : 'ASC', ...byTime }, take: STAFF_PAGE, skip: (page - 1) * STAFF_PAGE });
    return rows.map((x) => this.row(x));
  }
  private row(x: SupportTicket): AdminTicketRow {
    const said = x.messages.filter((m) => !m.staffId).at(-1);
    return { id: x.id, number: x.number, topic: x.topic, status: x.status, cancelled: cancelled(x), name: x.user?.name ?? '', email: x.email, createdAt: x.createdAt.toISOString(), gold: Boolean(x.user && goldUntil(x.user)), assignee: x.assignee ? { id: x.assignee.id, name: x.assignee.name } : null, preview: (said?.body ?? '').slice(0, 140) };
  }
  async open(id: string): Promise<AdminTicketView> {
    const x = await this.db.getRepository(SupportTicket).findOne({ where: { id }, relations: { messages: true, user: true, assignee: true, job: true }, order: byTime });
    if (!x) throw new AppError(404, 'NOT_FOUND', 'Request not found.');
    const staff = new Map((await this.db.getRepository(User).findBy({ id: In(x.messages.flatMap((m) => m.staffId ?? [])) })).map((u) => [u.id, u.name]));
    return { ...this.row(x), locale: x.locale, job: x.job ? { id: x.job.id, title: x.job.title, status: x.job.status } : null, messages: x.messages.map((m) => ({ id: m.id, from: m.staffId ? 'staff' : 'person', name: m.staffId ? staff.get(m.staffId) ?? '' : x.user?.name ?? '', private: m.private, body: m.body, createdAt: m.createdAt.toISOString(), emailed: Boolean(m.mailedAt) })) };
  }

  async staff(): Promise<Array<{ id: string; name: string }>> { return this.db.getRepository(User).find({ where: STAFF, select: { id: true, name: true }, order: { name: 'ASC' } }); }

  /** Every staff change locks the request and writes its audit row in the same transaction. The text itself stays out of the record. */
  private change(staff: User, id: string, action: 'support.replied' | 'support.note' | 'support.assigned' | 'support.status', work: (tx: EntityManager, ticket: SupportTicket) => Promise<Partial<SupportTicket>>, note = ''): Promise<SupportTicket> {
    return this.db.transaction(async (tx) => {
      const ticket = await tx.findOne(SupportTicket, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!ticket) throw new AppError(404, 'NOT_FOUND', 'Request not found.');
      // The person ended it. Only they can open it again, by writing. A private note is still fine.
      if (cancelled(ticket) && action !== 'support.note') throw new AppError(409, 'REQUEST_CLOSED', 'The person cancelled this request.');
      await tx.update(SupportTicket, id, { ...await work(tx, ticket), updatedAt: new Date() });
      await tx.insert(AuditLog, { actorId: staff.id, action, targetId: id, data: { note: `${ticketName(ticket.number)}${note ? ` ${note}` : ''}` } });
      return ticket;
    });
  }
  async reply(staff: User, id: string, body: string): Promise<void> {
    const ticket = await this.change(staff, id, 'support.replied', async (tx, x) => {
      await tx.insert(SupportMessage, { ticketId: id, staffId: staff.id, body, mailAfter: new Date() });
      return { status: x.status === 'new' ? 'open' : x.status, assigneeId: x.assigneeId ?? staff.id };
    });
    if (ticket.userId) await this.alerts.tell([ticket.userId], 'alertSupport', { n: ticketName(ticket.number) }, null);
    void this.sendWaiting();
  }
  async note(staff: User, id: string, body: string): Promise<void> { await this.change(staff, id, 'support.note', async (tx) => { await tx.insert(SupportMessage, { ticketId: id, staffId: staff.id, private: true, body }); return {}; }); }
  async assign(staff: User, id: string, to: string | null, reason: string): Promise<void> {
    const person = to ? await this.db.getRepository(User).findOneBy({ id: to }) : null;
    if (to && (!person || roleOf(person) === 'member' || person.deletedAt || person.suspendedAt)) throw new AppError(422, 'VALIDATION', 'This person is not staff.');
    await this.change(staff, id, 'support.assigned', async (_, x) => ({ assigneeId: to, status: to && x.status === 'new' ? 'open' : x.status }), `${person ? `to ${person.name}` : 'to nobody'}: ${reason}`);
  }
  async status(staff: User, id: string, status: SupportStatus, reason: string): Promise<void> { await this.change(staff, id, 'support.status', async () => ({ status, solvedAt: status === 'solved' ? new Date() : null }), `${status}: ${reason}`); }

  // Email

  /** One claim is one statement, so two servers never send the same letter. A failed one waits longer each time, up to six hours. */
  private async claim(table: 'support_tickets' | 'support_messages', only: string): Promise<string[]> {
    const [rows] = await this.db.query(`UPDATE ${table} SET "mailTries" = "mailTries" + 1, "mailAfter" = now() + least(interval '6 hours', interval '5 minutes' * power(2, "mailTries")) WHERE id IN (SELECT id FROM ${table} WHERE "mailedAt" IS NULL AND "mailAfter" <= now() AND "mailTries" < 40 AND ${only} ORDER BY "createdAt" LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING id`) as [Array<{ id: string }>, number];
    return rows.map((r) => r.id);
  }
  /** Runs after each request and every ten minutes. Never throws: the requests are safe in the database. */
  async sendWaiting(): Promise<number> {
    let sent = 0;
    try {
      const deliver = async (to: string, mail: { subject: string; text: string }) => {
        if (this.email.isTest(to)) return true; // A listed test address gets nothing, so there is nothing to wait for.
        return await this.budget.roomForSupport() && await this.email.send(to, mail.subject, mail.text);
      };
      for (const id of await this.claim('support_tickets', 'true')) {
        const x = await this.load(id);
        const last = x.messages.filter((m) => !m.staffId).at(-1);
        const text = `${ticketName(x.number)}\nTopic: ${x.topic}\nLanguage: ${x.locale}\n\n${emailText(last?.body ?? '')}\n\nAnswer here, not by email:\n${webUrl()}/admin/support?id=${x.id}\n\nNumbers and places are left out of this email. The full text is on the staff page.`;
        if (await deliver(SUPPORT_EMAIL, { subject: `PointMe ${ticketName(x.number)}: ${x.topic}`, text })) { await this.db.getRepository(SupportTicket).update(id, { mailedAt: new Date() }); sent++; }
      }
      for (const id of await this.claim('support_messages', '"staffId" IS NOT NULL AND NOT "private"')) {
        const m = await this.db.getRepository(SupportMessage).findOneOrFail({ where: { id }, relations: { ticket: true } });
        const x = m.ticket;
        const n = ticketName(x.number);
        const text = `${t(x.locale, 'mailSupportIntro', { n })}\n\n${emailText(m.body)}\n\n${t(x.locale, 'mailSupportAgain')}\n${webUrl()}/${x.userId ? `app/account/requests/${x.number}` : 'contact'}\n\nPointMe`;
        if (await deliver(x.email, { subject: t(x.locale, 'mailSupportSubject', { n }), text })) { await this.db.getRepository(SupportMessage).update(id, { mailedAt: new Date() }); sent++; }
      }
    } catch (e) { this.log.error(`sending failed: ${e instanceof Error ? e.name : 'error'}`); }
    return sent;
  }

  /** Solved requests go after half a year. */
  async forgetOld(days: number): Promise<number> {
    const [, n] = await this.db.query(`DELETE FROM support_tickets WHERE status = 'solved' AND "solvedAt" < now() - make_interval(days => $1)`, [days]) as [unknown, number];
    return n;
  }
}

@ApiTags('support') @Controller('support')
export class SupportController {
  constructor(private readonly svc: SupportService) {}
  /** Open to everyone, also to someone who cannot sign in. */
  @Open() @Post() create(@CurrentUser() who: User | undefined, @Req() req: Request, @ZBody(supportSchema) b: SupportInput) { return this.svc.create(b, who, visitor(req)); }
  @ApiBearerAuth() @Get('mine') mine(@CurrentUser() u: User) { return this.svc.mine(u.id); }
  @ApiBearerAuth() @Get('requests') rows(@CurrentUser() u: User) { return this.svc.rows(u.id); }
  @ApiBearerAuth() @Get('requests/:number') one(@CurrentUser() u: User, @Param('number') number: string) { return this.svc.one(u.id, number); }
  @ApiBearerAuth() @Post(':id/seen') @HttpCode(204) seen(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.seen(u.id, id); }
  @ApiBearerAuth() @Post(':id/cancel') @HttpCode(200) cancel(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.cancel(u.id, id); }
  @ApiBearerAuth() @Post(':id/messages') add(@CurrentUser() u: User, @Req() req: Request, @Param('id', ParseUUIDPipe) id: string, @ZBody(supportReplySchema) b: { body: string }) { return this.svc.add(u, id, b.body, visitor(req)); }
}

@ApiTags('admin') @ApiBearerAuth() @Needs('support') @Controller('admin/support')
export class SupportInboxController {
  constructor(private readonly svc: SupportService) {}
  @Get() list(@ZQuery(findTicketsSchema) f: FindTickets) { return this.svc.inbox(f); }
  @Get('staff') staff() { return this.svc.staff(); }
  @Get(':id') open(@Param('id', ParseUUIDPipe) id: string) { return this.svc.open(id); }
  @Post(':id/reply') @HttpCode(204) reply(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(supportReplySchema) b: { body: string }) { return this.svc.reply(u, id, b.body); }
  @Post(':id/note') @HttpCode(204) note(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(supportReplySchema) b: { body: string }) { return this.svc.note(u, id, b.body); }
  @Post(':id/assign') @HttpCode(204) assign(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(supportAssignSchema) b: { to: string | null; reason: string }) { return this.svc.assign(u, id, b.to, b.reason); }
  @Post(':id/status') @HttpCode(204) status(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @ZBody(supportStatusSchema) b: { status: SupportStatus; reason: string }) { return this.svc.status(u, id, b.status, b.reason); }
}
