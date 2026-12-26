import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * A bucket for the tests. In CI it is SeaweedFS (S3_TEST_ENDPOINT, scripts/test-bucket.sh). Without that, a few lines that answer the four requests we use, so the tests run on any computer.
 * Only the bucket `pointme-files` exists, so a test can act out a failure by asking for another one.
 */
export async function bucket() {
  const files = new Map<string, Buffer>();
  const server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (d: Buffer) => parts.push(d));
    req.on('end', () => {
      const [path, query] = req.url!.split('?');
      const name = path!.split('/')[1];
      const key = decodeURIComponent(path!.split('/').slice(2).join('/')); const body = Buffer.concat(parts);
      const answer = (status: number, out: Buffer | string = '') => { res.writeHead(status, { 'content-type': typeof out === 'string' ? 'application/xml' : 'application/octet-stream' }); res.end(out); };
      if (!req.headers.authorization?.startsWith('AWS4-HMAC-SHA256 Credential=pointme/')) return answer(403, '<Error><Code>AccessDenied</Code></Error>');
      if (name !== 'pointme-files') return answer(404, '<Error><Code>NoSuchBucket</Code></Error>');
      if (req.method === 'PUT') { if (key) files.set(key, body); return answer(200); }
      if (req.method === 'GET') { const f = files.get(key); return f ? answer(200, f) : answer(404, '<Error><Code>NoSuchKey</Code></Error>'); }
      if (req.method === 'POST' && query?.startsWith('delete')) { for (const [, k] of body.toString().matchAll(/<Key>([^<]+)<\/Key>/g)) files.delete(k!); return answer(200, '<DeleteResult/>'); }
      return answer(501);
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return { endpoint: process.env['S3_TEST_ENDPOINT'] ?? `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}
