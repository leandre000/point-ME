import { Injectable, Logger } from '@nestjs/common';
import type { S3Client } from '@aws-sdk/client-s3';
import { DataSource, type EntityManager } from 'typeorm';
import { config } from '../config.js';

export type Folder = 'photos' | 'voices' | 'faces';
const TABLES = { photos: 'job_photos', voices: 'job_voices', faces: 'user_photos' } as const;
const FOLDERS = Object.keys(TABLES) as Folder[];
const TYPES: Record<string, string> = { m4a: 'audio/mp4', webm: 'audio/webm', wav: 'audio/wav' };
const BATCH = 1000; // The most one delete request may name.

/**
 * Photos and voice notes in a private S3-compatible bucket: Neon on the live site, SeaweedFS on your own computer.
 * Without the S3_ settings they stay in the database.
 *
 * A file and its row cannot change in one transaction. So a removal is first written to `file_removals`, together with the change to the row,
 * and `sweep` deletes the file afterwards, again and again until it worked. A bucket that is down never leaves a file behind.
 */
@Injectable()
export class StorageService {
  private readonly log = new Logger('Storage');
  private s3?: S3Client;
  constructor(private readonly db: DataSource) {}

  get kind(): 'db' | 's3' { const c = config(); return c.S3_ENDPOINT && c.S3_BUCKET && c.S3_ACCESS_KEY_ID && c.S3_SECRET_ACCESS_KEY ? 's3' : 'db'; }

  private async client() {
    const c = config();
    const sdk = await import('@aws-sdk/client-s3');
    this.s3 ??= new sdk.S3Client({
      endpoint: c.S3_ENDPOINT!, region: c.S3_REGION, forcePathStyle: true, // Neon and SeaweedFS have no address per bucket.
      credentials: { accessKeyId: c.S3_ACCESS_KEY_ID!, secretAccessKey: c.S3_SECRET_ACCESS_KEY! },
      requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
      requestHandler: { connectionTimeout: 5_000, requestTimeout: 15_000 },
    });
    return { sdk, bucket: c.S3_BUCKET!, s3: this.s3 };
  }

  /** Stores the file, set to be removed in an hour unless `keep` runs in the transaction that saves its row. */
  async put(id: string, bytes: Buffer, folder: Folder, type = 'image/jpeg'): Promise<void> {
    await this.db.query(`INSERT INTO file_removals (key, "after") VALUES ($1, now() + interval '1 hour') ON CONFLICT (key) DO UPDATE SET "after" = excluded."after"`, [`${folder}/${id}`]);
    const { sdk, s3, bucket } = await this.client();
    await s3.send(new sdk.PutObjectCommand({ Bucket: bucket, Key: `${folder}/${id}`, Body: bytes, ContentType: type }));
  }
  async keep(tx: EntityManager, id: string, folder: Folder): Promise<void> { await tx.query('DELETE FROM file_removals WHERE key = $1', [`${folder}/${id}`]); }

  private async get(id: string, folder: Folder): Promise<Buffer> {
    const { sdk, s3, bucket } = await this.client();
    const r = await s3.send(new sdk.GetObjectCommand({ Bucket: bucket, Key: `${folder}/${id}` }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }
  /** The database copy is only there until the owner approves removing it. While it is, a bucket that is down is not a problem. */
  async read(file: { id: string; storage: string; data: Buffer | null }, folder: Folder): Promise<Buffer> {
    if (file.storage !== 's3') return file.data!;
    try { return await this.get(file.id, folder); } catch (e) {
      this.log.error(`read failed: ${e instanceof Error ? e.name : 'error'}`);
      if (file.data) return file.data;
      throw e;
    }
  }

  /** Call it in the transaction that deletes the rows, and `sweep` after it. */
  async remove(tx: EntityManager, files: ReadonlyArray<{ id: string; storage: string }>, folder: Folder): Promise<void> {
    const keys = files.filter((f) => f.storage === 's3').map((f) => `${folder}/${f.id}`);
    if (keys.length) await tx.query('INSERT INTO file_removals (key) SELECT unnest($1::text[]) ON CONFLICT (key) DO UPDATE SET "after" = now()', [keys]);
  }
  /** Deletes the files that are due. Whatever fails stays on the list. */
  async sweep(): Promise<number> {
    if (this.kind !== 's3') return 0;
    const due = (await this.db.query(`SELECT key FROM file_removals WHERE "after" <= now() ORDER BY "after" LIMIT ${BATCH}`) as Array<{ key: string }>).map((r) => r.key);
    if (!due.length) return 0;
    const { sdk, s3, bucket } = await this.client();
    const answer = await s3.send(new sdk.DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: due.map((Key) => ({ Key })), Quiet: true } }));
    const failed = new Set((answer.Errors ?? []).map((e) => e.Key));
    if (failed.size) this.log.error(`${failed.size} files could not be deleted, trying again later`);
    const gone = due.filter((k) => !failed.has(k));
    await this.db.query('DELETE FROM file_removals WHERE key = ANY($1)', [gone]);
    return gone.length;
  }
  /** After a request. The person does not wait for it, and maintenance tries again. */
  sweepSoon(): void { void this.sweep().catch((e: unknown) => this.log.error(`sweep failed: ${e instanceof Error ? e.name : 'error'}`)); }

  /**
   * Copies files from the database to the bucket, reads each one back and compares it. The database copy stays.
   * Safe to stop and to run again: a file counts as moved only after the comparison.
   */
  async copyFromDatabase(limit = 50): Promise<number> {
    if (this.kind !== 's3') return 0;
    let copied = 0;
    for (const folder of FOLDERS) {
      const table = TABLES[folder];
      const ids = await this.db.query(`SELECT id FROM ${table} WHERE storage = 'db' ORDER BY "createdAt" LIMIT $1`, [limit]) as Array<{ id: string }>;
      for (const { id } of ids) {
        const [row] = await this.db.query(`SELECT * FROM ${table} WHERE id = $1`, [id]) as Array<{ data: Buffer; type?: string }>;
        if (!row) continue; // Deleted since we made the list.
        await this.put(id, row.data, folder, row.type ? TYPES[row.type] : undefined);
        if (!row.data.equals(await this.get(id, folder))) throw new Error(`${folder}/${id} is not the same in the bucket`);
        await this.db.transaction(async (tx) => {
          const [, changed] = await tx.query(`UPDATE ${table} SET storage = 's3' WHERE id = $1 AND storage = 'db'`, [id]) as [unknown, number];
          if (changed) { await this.keep(tx, id, folder); copied++; }
        });
      }
    }
    return copied;
  }
  /** Only after the owner's approval. Each file is compared once more, and one that is missing or different keeps its database copy. */
  async dropDatabaseCopies(limit = 50): Promise<{ dropped: number; kept: number }> {
    const count = { dropped: 0, kept: 0 };
    if (this.kind !== 's3') return count;
    for (const folder of FOLDERS) {
      const rows = await this.db.query(`SELECT id, data FROM ${TABLES[folder]} WHERE storage = 's3' AND data IS NOT NULL LIMIT $1`, [limit]) as Array<{ id: string; data: Buffer }>;
      for (const { id, data } of rows) {
        const same = await this.get(id, folder).then((b) => b.equals(data), () => false);
        if (same) { await this.db.query(`UPDATE ${TABLES[folder]} SET data = NULL WHERE id = $1`, [id]); count.dropped++; } else { count.kept++; this.log.error(`${folder}/${id} is missing or different in the bucket, its database copy stays`); }
      }
    }
    return count;
  }
}
