import { Controller, Delete, Get, Header, HttpCode, Injectable, Param, ParseUUIDPipe, Put, Req, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { AppError } from '../common/http.js';
import { sentJpeg } from '../common/jpeg.js';
import { User, UserPhoto } from '../db/entities.js';
import { StorageService } from '../integrations/storage.js';

/** The photo on a profile. One for each person, and only people who are signed in can open it. */
@Injectable()
export class FaceService {
  constructor(private readonly db: DataSource, private readonly storage: StorageService) {}

  async set(userId: string, body: unknown): Promise<{ photo: string }> {
    const bytes = sentJpeg(body);
    const id = randomUUID();
    const kind = this.storage.kind;
    if (kind === 's3') await this.storage.put(id, bytes, 'faces');
    await this.replace(userId, async (tx) => {
      await tx.insert(UserPhoto, { id, userId, storage: kind, data: kind === 'db' ? bytes : null });
      if (kind === 's3') await this.storage.keep(tx, id, 'faces');
      return id;
    });
    return { photo: id };
  }
  async remove(userId: string): Promise<void> { await this.replace(userId, async () => null); }

  private async replace(userId: string, next: (tx: DataSource['manager']) => Promise<string | null>): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Two uploads at once wait for each other here, so only the last one stays.
      await tx.findOneOrFail(User, { where: { id: userId }, lock: { mode: 'pessimistic_write' } });
      const old = await tx.findBy(UserPhoto, { userId });
      if (old.length) await tx.delete(UserPhoto, old.map((p) => p.id));
      await this.storage.remove(tx, old, 'faces');
      await tx.update(User, userId, { photoId: await next(tx) });
    });
    this.storage.sweepSoon();
  }

  async read(userId: string, id: string): Promise<Buffer> {
    const photo = await this.db.getRepository(UserPhoto).findOne({ where: { id, userId }, select: { id: true, storage: true, data: true } });
    if (!photo) throw new AppError(404, 'NOT_FOUND', 'Photo not found.');
    return this.storage.read(photo, 'faces');
  }
}

@ApiTags('people') @ApiBearerAuth() @Controller()
export class FaceController {
  constructor(private readonly svc: FaceService) {}
  /** The body is the JPEG itself, not a form. */
  @Put('me/photo') @ApiConsumes('image/jpeg') @Throttle({ default: { limit: 10, ttl: 60_000 } }) set(@CurrentUser() u: User, @Req() req: Request) { return this.svc.set(u.id, req.body); }
  @Delete('me/photo') @HttpCode(204) remove(@CurrentUser() u: User) { return this.svc.remove(u.id); }
  @Get('people/:id/photo/:photoId') @Header('cache-control', 'private, max-age=86400')
  async read(@Param('id', ParseUUIDPipe) id: string, @Param('photoId', ParseUUIDPipe) photoId: string) { return new StreamableFile(await this.svc.read(id, photoId), { type: 'image/jpeg' }); }
}
