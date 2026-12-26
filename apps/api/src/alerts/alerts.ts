import { Controller, Get, HttpCode, Injectable, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { t, type AlertView, type MessageKey } from '@pointme/shared';
import type { Request } from 'express';
import { In, IsNull, Not, Repository } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { catalogOf } from '../common/catalog.js';
import { Alert, PushToken, User } from '../db/entities.js';
import { PushService } from '../integrations/integrations.js';
import { RealtimeGateway } from '../realtime/realtime.js';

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
    void this.push.send(devices.map((d) => ({ to: d.token, body: t(d.user.locale, key, values), data })));
  }

  async list(userId: string, version: number): Promise<AlertView[]> {
    // An app that has no text for an alert would stop on it.
    const rows = await this.alerts.find({ where: { userId, ...(version < 2 ? { key: Not(In(['alertServiceHere', 'alertLicence'])) } : {}) }, order: { createdAt: 'DESC' }, take: 50 });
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
