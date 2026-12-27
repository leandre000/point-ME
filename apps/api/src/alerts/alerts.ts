import { Controller, Get, HttpCode, Injectable, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { t, type AlertType, type AlertView, type MessageKey } from '@pointme/shared';
import type { Request } from 'express';
import { In, IsNull, Not, Repository } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { catalogOf } from '../common/catalog.js';
import { Alert, PushToken, User } from '../db/entities.js';
import { PushService } from '../integrations/integrations.js';
import { RealtimeGateway } from '../realtime/realtime.js';

const TYPE: Partial<Record<MessageKey, AlertType>> = { alertNewJob: 'jobs', alertServiceHere: 'jobs', alertNewOffer: 'offers', alertMessage: 'messages', alertReminder: 'reminders' };
/** Alerts that came after an app version. An app that has no text for an alert would stop on it. */
const tooNew = (version: number): MessageKey[] => [...(version < 2 ? ['alertServiceHere', 'alertLicence'] as const : []), ...(version < 3 ? ['alertReminder'] as const : []), ...(version < 4 ? ['alertSupport'] as const : [])];

/** Stored first, then sent. A phone that misses the push still finds the alert in the app. */
@Injectable()
export class AlertsService {
  constructor(private readonly push: PushService, private readonly live: RealtimeGateway, @InjectRepository(Alert) private readonly alerts: Repository<Alert>, @InjectRepository(PushToken) private readonly tokens: Repository<PushToken>) {}

  async tell(userIds: string[], key: MessageKey, values: Record<string, string>, jobId: string | null): Promise<void> {
    if (!userIds.length) return;
    await this.alerts.insert(userIds.map((userId) => ({ userId, jobId, key, values })));
    for (const id of userIds) this.live.toUser(id, 'alert', { jobId });
    const devices = await this.tokens.find({ where: { userId: In(userIds) }, relations: { user: true } });
    const data: Record<string, string> = jobId ? { jobId } : {};
    // A silenced kind still waits in the app. Only the phone stays quiet.
    const type = TYPE[key];
    void this.push.send(devices.filter((d) => !type || !d.user.mutedAlerts.includes(type)).map((d) => ({ to: d.token, body: t(d.user.locale, key, values), data })));
  }

  async list(userId: string, version: number): Promise<AlertView[]> {
    const rows = await this.alerts.find({ where: { userId, key: Not(In(tooNew(version))) }, order: { createdAt: 'DESC' }, take: 50 });
    return rows.map((a) => ({ id: a.id, key: a.key, values: a.values, jobId: a.jobId, createdAt: a.createdAt.toISOString(), read: Boolean(a.readAt) }));
  }
  unread(userId: string): Promise<number> { return this.alerts.countBy({ userId, readAt: IsNull() }); }
  async markRead(userId: string): Promise<void> { await this.alerts.update({ userId, readAt: IsNull() }, { readAt: new Date() }); }
}

@ApiTags('alerts') @ApiBearerAuth() @Controller('alerts')
export class AlertsController {
  constructor(private readonly svc: AlertsService) {}
  @Get() list(@CurrentUser() u: User, @Req() req: Request) { return this.svc.list(u.id, catalogOf(req)); }
  @Post('read') @HttpCode(204) read(@CurrentUser() u: User) { return this.svc.markRead(u.id); }
}
