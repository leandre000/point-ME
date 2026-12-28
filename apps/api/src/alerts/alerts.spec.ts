import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lockText } from '@pointme/shared';
import { PushService, pushMessage } from '../integrations/integrations.js';

const job = { category: 'plumbing', lat: -1.9426, lng: 30.12 };
describe('what a locked phone shows', () => {
  it('names the service and the neighbourhood, not what was typed', () => {
    const text = lockText('en', 'alertNewJob', { area: 'KG 11 Ave 7, blue gate', title: 'Call me on 0788 123 456' }, job);
    expect(text).toMatch(/^New job near [A-Z][a-z]+: Plumbing$/);
    expect(lockText('en', 'alertNewJob', { area: 'KG 11', title: 'x' }, { ...job, lat: -2.5 })).toContain('near Kigali');
  });
  it('cuts a number out of a name, and never fails without the job', () => {
    expect(lockText('en', 'alertMessage', { name: 'Jean 0788123456' }, null)).not.toContain('0788');
    expect(lockText('fr', 'alertExpired', { title: 'My house at KG 5' }, null)).not.toContain('KG 5');
  });
});
describe('sending', () => {
  beforeEach(() => { for (const [k, v] of Object.entries({ NODE_ENV: 'test', DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(32), OTP_PEPPER: 'x'.repeat(16) })) vi.stubEnv(k, v); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const row = (to: string) => ({ to, body: 'b', data: { key: 'alertMessage', jobId: 'j1' } });
  it('keeps one line for each chat, for one day', () => {
    expect(pushMessage(row('a'))).toMatchObject({ tag: 'alertMessage-j1', collapseId: 'alertMessage-j1', ttl: 86_400, channelId: 'default' });
    expect(pushMessage({ to: 'a', body: 'b', data: { key: 'alertVerified' } })).not.toHaveProperty('tag');
  });
  it('names the phones where the app is gone, and survives no answer', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ data: [{ status: 'ok', id: '1' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }, { status: 'error', details: { error: 'InvalidCredentials' } }] })));
    expect(await new PushService().send([row('a'), row('b'), row('c')])).toEqual(['b']);
    vi.stubGlobal('fetch', async () => { throw new Error('no network'); });
    expect(await new PushService().send([row('a')])).toEqual([]);
  });
});
