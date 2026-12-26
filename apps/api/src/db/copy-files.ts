/**
 * Moves photos and voice notes from the database to the bucket. Needs DATABASE_URL and the S3_ settings, and can run again at any time.
 *   node dist/db/copy-files.js            copies and compares, keeps the database copies
 *   node dist/db/copy-files.js --drop     removes the database copies that match. Only after the owner's approval.
 * The live server does the first part by itself: see maintenance.ts.
 */
import dataSource from './data-source.js';
import { StorageService } from '../integrations/storage.js';

const drop = process.argv.includes('--drop');
await dataSource.initialize();
const storage = new StorageService(dataSource);
if (storage.kind !== 's3') throw new Error('Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY first.');
let copied = 0;
for (let n; (n = await storage.copyFromDatabase()) > 0;) copied += n;
console.log(`Copied and compared: ${copied}`);
if (drop) { const total = { dropped: 0, kept: 0 }; for (;;) { const r = await storage.dropDatabaseCopies(); total.dropped += r.dropped; total.kept = r.kept; if (!r.dropped) break; } console.log(`Database copies removed: ${total.dropped}. Kept because they differ: ${total.kept}`); }
await dataSource.destroy();
