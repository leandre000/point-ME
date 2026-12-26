import { Controller, Delete, Get, Header, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Req, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { canTransition, MAX_VOICE_BYTES, MAX_VOICE_SECONDS, VOICE_TYPES, WAV_RATE, wavHeader, type JobView, type VoiceType } from '@pointme/shared';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../common/auth.js';
import { AppError } from '../common/http.js';
import { Job, JobVoice, User } from '../db/entities.js';
import { StorageService } from '../integrations/integrations.js';
import { JobsService } from './jobs.js';

const invalid = () => new AppError(422, 'VOICE_INVALID', 'Record a voice note of 1 to 60 seconds.');
const noVoice = () => new AppError(404, 'NOT_FOUND', 'Voice note not found.');
export interface CleanVoice { type: VoiceType; seconds: number; bytes: Buffer }

/** A recorder stops a moment late, so a little over the limit is fine. */
function length(seconds: number): number {
  if (!(seconds >= 0.5 && seconds <= MAX_VOICE_SECONDS + 2)) throw invalid();
  return Math.min(MAX_VOICE_SECONDS, Math.max(1, Math.round(seconds)));
}

/** Keeps the sound and writes a new header, so nothing else that was in the file survives. */
function cleanWav(input: Buffer): CleanVoice {
  let known = false;
  let at = 12;
  while (at + 8 <= input.length) {
    const name = input.toString('latin1', at, at + 4);
    const size = input.readUInt32LE(at + 4);
    const body = input.subarray(at + 8, at + 8 + size);
    if (body.length < size) throw invalid();
    if (name === 'fmt ') known = size >= 16 && body.readUInt16LE(0) === 7 && body.readUInt16LE(2) === 1 && body.readUInt32LE(4) === WAV_RATE && body.readUInt16LE(14) === 8;
    if (name === 'data') {
      if (!known) throw invalid();
      return { type: 'wav', seconds: length(size / WAV_RATE), bytes: Buffer.concat([wavHeader(size), body]) };
    }
    at += 8 + size + (size % 2);
  }
  throw invalid();
}

const INSIDE = new Set(['moov', 'trak', 'mdia']);
/** Where phones may write a place, a device name or a title. Same size afterwards, because the file points to the sound by position. */
const HIDDEN = new Set(['udta', 'meta', 'uuid', 'free', 'skip', 'wide']);
function cleanM4a(input: Buffer): CleanVoice {
  const bytes = Buffer.from(input);
  const seen: string[] = [];
  let seconds = 0;
  const walk = (from: number, to: number, depth: number) => {
    let at = from;
    while (at < to) {
      if (at + 8 > to) throw invalid();
      const name = bytes.toString('latin1', at + 4, at + 8);
      let head = 8;
      let size = bytes.readUInt32BE(at);
      if (size === 1) { if (at + 16 > to || bytes.readUInt32BE(at + 8) !== 0) throw invalid(); size = bytes.readUInt32BE(at + 12); head = 16; }
      if (size < head || at + size > to) throw invalid();
      const body = bytes.subarray(at + head, at + size);
      seen.push(name);
      if (HIDDEN.has(name)) { bytes.write('free', at + 4, 'latin1'); body.fill(0); }
      else if (name === 'mvhd') {
        const long = body[0] === 1;
        if (body.length < (long ? 32 : 20)) throw invalid();
        const scale = body.readUInt32BE(long ? 20 : 12);
        seconds = (long ? Number(body.readBigUInt64BE(24)) : body.readUInt32BE(16)) / scale;
      } else if (name === 'hdlr') { if (body.toString('latin1', 8, 12) !== 'soun') throw invalid(); }
      else if (INSIDE.has(name)) walk(at + head, at + size, depth + 1);
      else if (depth === 0 && name !== 'ftyp' && name !== 'mdat') throw invalid();
      at += size;
    }
  };
  walk(0, bytes.length, 0);
  const count = (name: string) => seen.filter((s) => s === name).length;
  if (seen[0] !== 'ftyp' || count('moov') !== 1 || count('mvhd') !== 1 || count('trak') !== 1 || count('hdlr') !== 1 || count('mdat') !== 1) throw invalid();
  return { type: 'm4a', seconds: length(seconds), bytes };
}

/** Accepts the two formats our own apps send, sound only, and drops everything that is not sound. */
export function cleanVoice(input: Buffer): CleanVoice {
  if (input.length < 44 || input.length > MAX_VOICE_BYTES) throw invalid();
  if (input.toString('latin1', 0, 4) === 'RIFF' && input.toString('latin1', 8, 12) === 'WAVE') return cleanWav(input);
  return cleanM4a(input);
}

@Injectable()
export class VoiceService {
  constructor(private readonly db: DataSource, private readonly jobs: JobsService, private readonly storage: StorageService) {}

  /** A new recording takes the place of the old one. */
  async put(user: User, jobId: string, body: unknown): Promise<JobView> {
    if (Array.isArray(body) || !Buffer.isBuffer(body)) throw invalid(); // Any other content type arrives as parsed JSON.
    const { type, seconds, bytes } = cleanVoice(body);
    const id = randomUUID();
    const kind = this.storage.kind;
    if (kind === 's3') { if (!(await this.db.getRepository(Job).existsBy({ id: jobId, clientId: user.id }))) throw noVoice(); await this.storage.put(id, bytes, 'voices', VOICE_TYPES[type]); }
    let old: JobVoice | null;
    try {
      old = await this.db.transaction(async (tx) => {
        const job = await tx.findOne(Job, { where: { id: jobId, clientId: user.id }, lock: { mode: 'pessimistic_write' } });
        if (!job) throw new AppError(404, 'NOT_FOUND', 'Job not found.');
        if (!canTransition(job.status, 'cancelled')) throw new AppError(409, 'BAD_STATE', 'A voice note can only be added while the job is active.');
        const before = await tx.findOneBy(JobVoice, { jobId });
        if (before) await tx.delete(JobVoice, before.id);
        await tx.insert(JobVoice, { id, jobId, type, seconds, storage: kind, data: kind === 'db' ? bytes : null });
        return before;
      });
    } catch (e) { if (kind === 's3') await this.storage.remove([id], 'voices').catch(() => undefined); throw e; }
    if (old?.storage === 's3') await this.storage.remove([old.id], 'voices');
    return this.jobs.get(jobId, user);
  }

  /** The job says who may hear it: see `mayHear` in jobs.ts. */
  async read(user: User, jobId: string): Promise<{ type: string; bytes: Buffer }> {
    const { voice } = await this.jobs.get(jobId, user);
    const v = voice && await this.db.getRepository(JobVoice).findOne({ where: { id: voice.id, jobId }, select: { id: true, type: true, storage: true, data: true } });
    if (!v) throw noVoice();
    return { type: VOICE_TYPES[v.type], bytes: v.storage === 's3' ? await this.storage.get(v.id, 'voices') : v.data! };
  }

  async remove(user: User, jobId: string): Promise<JobView> {
    const v = await this.db.getRepository(JobVoice).findOneBy({ jobId, job: { clientId: user.id } });
    if (!v) throw noVoice();
    if (v.storage === 's3') await this.storage.remove([v.id], 'voices');
    await this.db.getRepository(JobVoice).delete(v.id);
    return this.jobs.get(jobId, user);
  }
}

@ApiTags('voice') @ApiBearerAuth() @Controller('jobs/:id/voice')
export class VoiceController {
  constructor(private readonly svc: VoiceService) {}
  /** The body is the recording itself, not a form. */
  @Post() @ApiConsumes('audio/wav', 'audio/mp4') @Throttle({ default: { limit: 20, ttl: 60_000 } })
  put(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string, @Req() req: Request) { return this.svc.put(u, id, req.body); }
  /** Never kept by the browser, so someone who may no longer hear it cannot play an old copy. */
  @Get() @Header('cache-control', 'no-store')
  async read(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { const v = await this.svc.read(u, id); return new StreamableFile(v.bytes, { type: v.type, length: v.bytes.length }); }
  @Delete() @HttpCode(200) remove(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.remove(u, id); }
}
