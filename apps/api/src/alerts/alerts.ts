import { Controller, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { getCategory, nearestArea, t, withoutContact, type AlertType, type AlertView, type Locale, type MessageKey } from '@pointme/shared';
import type { Request } from 'express';
import { In, IsNull, Not, Repository } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { catalogOf } from '../common/catalog.js';
import { AppError } from '../common/http.js';
import { Alert, Job, PushToken, User } from '../db/entities.js';
import { PushService } from '../integrations/integrations.js';
import { RealtimeGateway } from '../realtime/realtime.js';

const TYPE: Partial<Record<MessageKey, AlertType>> = { alertNewJob: 'jobs', alertServiceHere: 'jobs', alertNewOffer: 'offers', alertMessage: 'messages', alertReminder: 'reminders' };
/** Alerts that came after an app version. An app that has no text for an alert would stop on it. */
const tooNew = (version: number): MessageKey[] => [...(version < 2 ? ['alertServiceHere', 'alertLicence'] as const : []), ...(version < 3 ? ['alertReminder'] as const : []), ...(version < 4 ? ['alertSupport'] as const : []), ...(version < 5 ? ['alertCheckAsked', 'alertCheckBooked', 'alertCheckCancelled', 'alertCheckDropped', 'alertCheckSoon', 'alertCheckSoonStaff'] as const : []), ...(version < 6 ? ['alertEndorsed', 'alertEndorseReport'] as const : []), ...(version < 7 ? ['alertInviteDone', 'alertInviteOver', 'alertInviteRefused', 'alertDaysGift'] as const : [])];

/**
 * What a locked phone may show. Anyone holding the phone can read it, and people type addresses and numbers into titles and names.
 * So the service stands in for the title, and a known neighbourhood for the area that was typed.
 */
export function lockText(locale: Locale, key: MessageKey, values: Record<string, string>, job: { category: string; lat: number; lng: number } | null): string {
  const safe = { ...values };
  if ('title' in safe) safe['title'] = job ? getCategory(job.category).label[locale] : 'PointMe';
  if ('area' in safe) safe['area'] = (job && nearestArea(job)) ?? 'Kigali';
  if (safe['name']) safe['name'] = withoutContact(safe['name']);
  return t(locale, key, safe);
}

/** Stored first, then sent. A phone that misses the push still finds the alert in the app. */
@Injectable()
export class AlertsService {
  constructor(private readonly push: PushService, private readonly live: RealtimeGateway, @InjectRepository(Alert) private readonly alerts: Repository<Alert>, @InjectRepository(PushToken) private readonly tokens: Repository<PushToken>, @InjectRepository(Job) private readonly jobs: Repository<Job>) {}

  async tell(userIds: string[], key: MessageKey, values: Record<string, string>, jobId: string | null): Promise<void> {
    if (!userIds.length) return;
    const { identifiers } = await this.alerts.insert(userIds.map((userId) => ({ userId, jobId, key, values })));
    const alertOf = new Map(userIds.map((id, i) => [id, String(identifiers[i]?.['id'] ?? '')]));
    for (const id of userIds) this.live.toUser(id, 'alert', { jobId });
    const devices = await this.tokens.find({ where: { userId: In(userIds) }, relations: { user: true } });
    // Enough to open the right page and mark this alert as read. Older apps only look at the job.
    const data: Record<string, string> = { key, ...(jobId ? { jobId } : {}), ...(values['kind'] ? { kind: values['kind'] } : {}) };
    // A silenced kind still waits in the app. Only the phone stays quiet.
    const type = TYPE[key];
    const loud = devices.filter((d) => !type || !d.user.mutedAlerts.includes(type));
    if (!loud.length) return;
    const job = jobId ? await this.jobs.findOne({ where: { id: jobId }, select: { id: true, category: true, lat: true, lng: true } }) : null;
    void this.push.send(loud.map((d) => ({ to: d.token, body: lockText(d.user.locale, key, values, job), data: { ...data, alertId: alertOf.get(d.userId) ?? '' } })))
      .then((gone) => (gone.length ? this.tokens.delete({ token: In(gone) }) : undefined)).catch(() => undefined);
  }

  async list(userId: string, version: number): Promise<AlertView[]> {
    const rows = await this.alerts.find({ where: { userId, key: Not(In(tooNew(version))) }, order: { createdAt: 'DESC' }, take: 50 });
    return rows.map((a) => ({ id: a.id, key: a.key, values: a.values, jobId: a.jobId, createdAt: a.createdAt.toISOString(), read: Boolean(a.readAt) }));
  }
  unread(userId: string): Promise<number> { return this.alerts.countBy({ userId, readAt: IsNull() }); }
  async markRead(userId: string): Promise<void> { await this.alerts.update({ userId, readAt: IsNull() }, { readAt: new Date() }); }
  /** Ten messages in one chat are one thing to open, so alerts of the same kind about the same job are read together. */
  async markOne(userId: string, id: string): Promise<void> {
    const alert = await this.alerts.findOneBy({ id, userId });
    if (!alert) throw new AppError(404, 'NOT_FOUND', 'Alert not found.');
    if (alert.jobId) await this.markJob(userId, alert.jobId, alert.key); else await this.alerts.update({ id, readAt: IsNull() }, { readAt: new Date() });
  }
  async markJob(userId: string, jobId: string, key: MessageKey): Promise<void> { await this.alerts.update({ userId, jobId, key, readAt: IsNull() }, { readAt: new Date() }); }
}

@ApiTags('alerts') @ApiBearerAuth() @Controller('alerts')
export class AlertsController {
  constructor(private readonly svc: AlertsService) {}
  @Get() list(@CurrentUser() u: User, @Req() req: Request) { return this.svc.list(u.id, catalogOf(req)); }
  /** All of them. */
  @Post('read') @HttpCode(204) read(@CurrentUser() u: User) { return this.svc.markRead(u.id); }
  @Post(':id/read') @HttpCode(204) readOne(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.markOne(u.id, id); }
}
