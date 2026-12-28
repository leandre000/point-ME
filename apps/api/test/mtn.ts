import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeEach } from 'vitest';

/** Stands in for MTN and speaks as its Collections service does. Each test says what MTN answers. */
export const mtn = { asked: [] as Array<{ id: string; amount: string; currency: string; phone: string }>, says: {} as Record<string, string>, always: 'PENDING', drop: false, noToken: false };
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (x: Buffer) => { body += x.toString(); });
  req.on('end', () => {
    const answer = (status: number, json?: object) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(json ? JSON.stringify(json) : undefined); };
    if (req.url === '/collection/token/') return mtn.noToken ? answer(500) : answer(200, { access_token: 't' });
    if (req.method === 'POST') {
      const b = JSON.parse(body) as { amount: string; currency: string; payer: { partyId: string } };
      mtn.asked.push({ id: String(req.headers['x-reference-id']), amount: b.amount, currency: b.currency, phone: b.payer.partyId });
      return mtn.drop ? req.socket.destroy() : answer(202);
    }
    const id = req.url!.split('/').pop()!;
    if (mtn.drop) return req.socket.destroy();
    return mtn.asked.some((x) => x.id === id) ? answer(200, { status: mtn.says[id] ?? mtn.always }) : answer(404);
  });
});
await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
Object.assign(process.env, { PAYMENT_PROVIDER: 'momo', MOMO_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, MOMO_SUBSCRIPTION_KEY: 'k', MOMO_API_USER: 'u', MOMO_API_KEY: 'p', MOMO_TARGET_ENV: 'sandbox' });

afterAll(() => { server.close(); });
beforeEach(() => { Object.assign(mtn, { asked: [], says: {}, always: 'PENDING', drop: false, noToken: false }); });
