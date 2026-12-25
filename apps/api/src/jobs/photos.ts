import { Controller, Delete, Get, Header, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Req, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { canTransition, MAX_PHOTO_BYTES, MAX_PHOTOS, type JobView } from '@pointme/shared';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { AppError } from '../common/http.js';
import { Job, JobPhoto, User } from '../db/entities.js';
import { StorageService } from '../integrations/integrations.js';
import { JobsService } from './jobs.js';

const invalid = () => new AppError(422, 'PHOTO_INVALID', 'Use a JPEG photo under 600 KB.');

/**
 * Checks that the bytes are a JPEG and drops its metadata blocks.
 * Phones write the GPS position there, which would give away the exact place we promise to hide.
 */
export function cleanJpeg(input: Buffer): Buffer {
  if (input.length < 4 || input.length > MAX_PHOTO_BYTES || input.readUInt16BE(0) !== 0xffd8) throw invalid();
  const kept: Buffer[] = [input.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= input.length) {
    if (input[at] !== 0xff) throw invalid();
    const marker = input[at + 1]!;
    if (marker === 0xff) { at += 1; continue; }
    if (marker === 0xda) {
      // Picture data runs to the first end marker. Anything after it, such as an embedded second image, is dropped.
      const end = input.indexOf(Buffer.from([0xff, 0xd9]), at);
      if (end < 0) throw invalid();
      kept.push(input.subarray(at, end + 2));
      return Buffer.concat(kept);
    }
    const next = at + 2 + input.readUInt16BE(at + 2);
    if (next > input.length || next < at + 4) throw invalid();
    // APP1 to APP15 and comments hold metadata. APP0 (JFIF), APP2 (colour profile) and APP14 (Adobe colour) affect how it looks.
    const metadata = marker === 0xfe || (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee);
    if (!metadata) kept.push(input.subarray(at, next));
    at = next;
  }
  throw invalid();
}

@Injectable()
export class PhotosService {
  constructor(private readonly db: DataSource, private readonly jobs: JobsService, private readonly storage: StorageService) {}

  async add(user: User, jobId: string, body: unknown): Promise<JobView> {
    if (Array.isArray(body) || !Buffer.isBuffer(body)) throw invalid(); // Any other content type arrives as parsed JSON.
    const bytes = cleanJpeg(body);
    const id = randomUUID();
    const kind = this.storage.kind;
    if (kind === 's3') { await this.owned(user, jobId); await this.storage.put(id, bytes); }
    try {
      await this.db.transaction(async (tx) => {
        const job = await tx.findOne(Job, { where: { id: jobId, clientId: user.id }, lock: { mode: 'pessimistic_write' } });
        if (!job) throw new AppError(404, 'NOT_FOUND', 'Job not found.');
        if (!canTransition(job.status, 'cancelled')) throw new AppError(409, 'BAD_STATE', 'Photos can only be added while the job is active.');
        if ((await tx.countBy(JobPhoto, { jobId })) >= MAX_PHOTOS) throw new AppError(409, 'TOO_MANY_PHOTOS', 'A job can have up to 3 photos.');
        await tx.insert(JobPhoto, { id, jobId, storage: kind, data: kind === 'db' ? bytes : null });
      });
    } catch (e) { if (kind === 's3') await this.storage.remove([id]).catch(() => undefined); throw e; }
    return this.jobs.get(jobId, user);
  }

  /** Anyone who may see the job may see its photos: workers need them to name a fair price. */
  async read(user: User, jobId: string, id: string): Promise<Buffer> {
    await this.jobs.get(jobId, user);
    const photo = await this.db.getRepository(JobPhoto).findOne({ where: { id, jobId }, select: { id: true, storage: true, data: true } });
    if (!photo) throw new AppError(404, 'NOT_FOUND', 'Photo not found.');
    return photo.storage === 's3' ? this.storage.get(id) : photo.data!;
  }

  async remove(user: User, jobId: string, id: string): Promise<JobView> {
    await this.owned(user, jobId);
    const photo = await this.db.getRepository(JobPhoto).findOneBy({ id, jobId });
    if (!photo) throw new AppError(404, 'NOT_FOUND', 'Photo not found.');
    if (photo.storage === 's3') await this.storage.remove([id]);
    await this.db.getRepository(JobPhoto).delete(id);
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
