import { Controller, Delete, Get, HttpCode, Injectable, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { BlockedView } from '@pointme/shared';
import { DataSource, In } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { AppError } from '../common/http.js';
import { Block, Job, Offer, SavedWorker, User } from '../db/entities.js';

/** True in SQL when neither of two people blocked the other. */
export const apart = (a: string, b: string) => `NOT EXISTS (SELECT 1 FROM blocks b WHERE (b."blockerId" = ${a} AND b."blockedId" = ${b}) OR (b."blockerId" = ${b} AND b."blockedId" = ${a}))`;

const MAX_BLOCKED = 200;

/**
 * Two people who blocked each other's sight: no new jobs, offers or requests between them, whoever pressed the button.
 * A job they already agreed goes on, so nobody is left standing at a door. The blocked person is not told.
 */
@Injectable()
export class BlocksService {
  constructor(private readonly db: DataSource) {}

  async list(blockerId: string): Promise<BlockedView[]> {
    const rows = await this.db.getRepository(Block).find({ where: { blockerId }, relations: { blocked: true }, order: { createdAt: 'DESC' } });
    return rows.map((r) => ({ id: r.blockedId, name: r.blocked.name || 'New member' }));
  }

  async add(blockerId: string, blockedId: string): Promise<void> {
    if (blockerId === blockedId || !await this.db.getRepository(User).existsBy({ id: blockedId })) throw new AppError(404, 'NOT_FOUND', 'Profile not found.');
    await this.db.transaction(async (tx) => {
      if ((await tx.countBy(Block, { blockerId })) >= MAX_BLOCKED) throw new AppError(409, 'TOO_MANY_BLOCKED', 'Your list is full. Remove someone first.');
      await tx.upsert(Block, { blockerId, blockedId }, ['blockerId', 'blockedId']);
      await tx.delete(SavedWorker, [{ clientId: blockerId, workerId: blockedId }, { clientId: blockedId, workerId: blockerId }]);
      for (const [clientId, workerId] of [[blockerId, blockedId], [blockedId, blockerId]] as const) {
        const open = await tx.find(Job, { where: { clientId, status: 'open' }, select: { id: true } });
        if (open.length) await tx.update(Offer, { jobId: In(open.map((j) => j.id)), workerId, status: 'pending' }, { status: 'declined' });
      }
    });
  }
  async remove(blockerId: string, blockedId: string): Promise<void> { await this.db.getRepository(Block).delete({ blockerId, blockedId }); }
}

@ApiTags('people') @ApiBearerAuth() @Controller('me/blocked')
export class BlocksController {
  constructor(private readonly svc: BlocksService) {}
  @Get() list(@CurrentUser() u: User) { return this.svc.list(u.id); }
  @Put(':id') @HttpCode(204) add(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.add(u.id, id); }
  @Delete(':id') @HttpCode(204) remove(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.remove(u.id, id); }
}
