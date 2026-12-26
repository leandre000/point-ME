import { Controller, Delete, Get, Header, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Req, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { canTransition, MAX_PHOTOS, type JobView } from '@pointme/shared';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { AppError } from '../common/http.js';
import { sentJpeg } from '../common/jpeg.js';
import { Job, JobPhoto, User } from '../db/entities.js';
import { StorageService } from '../integrations/storage.js';
import { JobsService } from './jobs.js';

@Injectable()
export class PhotosService {
  constructor(private readonly db: DataSource, private readonly jobs: JobsService, private readonly storage: StorageService) {}

  async add(user: User, jobId: string, body: unknown): Promise<JobView> {
    const bytes = sentJpeg(body);
    const id = randomUUID();
    const kind = this.storage.kind;
    if (kind === 's3') { await this.owned(user, jobId); await this.storage.put(id, bytes, 'photos'); }
    await this.db.transaction(async (tx) => {
      const job = await tx.findOne(Job, { where: { id: jobId, clientId: user.id }, lock: { mode: 'pessimistic_write' } });
      if (!job) throw new AppError(404, 'NOT_FOUND', 'Job not found.');
      if (!canTransition(job.status, 'cancelled')) throw new AppError(409, 'BAD_STATE', 'Photos can only be added while the job is active.');
      if ((await tx.countBy(JobPhoto, { jobId })) >= MAX_PHOTOS) throw new AppError(409, 'TOO_MANY_PHOTOS', 'A job can have up to 3 photos.');
      await tx.insert(JobPhoto, { id, jobId, storage: kind, data: kind === 'db' ? bytes : null });
      if (kind === 's3') await this.storage.keep(tx, id, 'photos');
    });
    return this.jobs.get(jobId, user);
  }

  /** Anyone who may see the job may see its photos: workers need them to name a fair price. */
  async read(user: User, jobId: string, id: string): Promise<Buffer> {
    await this.jobs.get(jobId, user);
    const photo = await this.db.getRepository(JobPhoto).findOne({ where: { id, jobId }, select: { id: true, storage: true, data: true } });
    if (!photo) throw new AppError(404, 'NOT_FOUND', 'Photo not found.');
    return this.storage.read(photo, 'photos');
  }

  async remove(user: User, jobId: string, id: string): Promise<JobView> {
    await this.owned(user, jobId);
    const photo = await this.db.getRepository(JobPhoto).findOneBy({ id, jobId });
    if (!photo) throw new AppError(404, 'NOT_FOUND', 'Photo not found.');
    await this.db.transaction(async (tx) => { await tx.delete(JobPhoto, id); await this.storage.remove(tx, [photo], 'photos'); });
    this.storage.sweepSoon();
    return this.jobs.get(jobId, user);
  }

  private async owned(user: User, jobId: string) { if (!(await this.db.getRepository(Job).existsBy({ id: jobId, clientId: user.id }))) throw new AppError(404, 'NOT_FOUND', 'Job not found.'); }
}

@ApiTags('photos') @ApiBearerAuth() @Controller('jobs/:id/photos')
export class PhotosController {
  constructor(private readonly svc: PhotosService) {}
  /** The body is the JPEG itself, not a form. */
  @Post() @ApiConsumes('image/jpeg') @Throttle({ default: { limit: 20, ttl: 60_000 } })
  add(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Req() req: Request) { return this.svc.add(u, id, req.body); }
  @Get(':photoId') @Header('cache-control', 'private, max-age=86400')
  async read(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Param('photoId', ParseUUIDPipe) photoId: string) { return new StreamableFile(await this.svc.read(u, id, photoId), { type: 'image/jpeg' }); }
  @Delete(':photoId') @HttpCode(200) remove(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Param('photoId', ParseUUIDPipe) photoId: string) { return this.svc.remove(u, id, photoId); }
}
