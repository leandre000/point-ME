import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const says = (body: unknown) => vi.fn(async (_url: string, _init: { body: string }) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] })));
const service = async (env: Record<string, string>) => {
  vi.resetModules();
  for (const [k, v] of Object.entries({ ...BASE, ...env })) vi.stubEnv(k, v);
  return new (await import('./integrations.js')).AiService();
};
const BASE = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'x'.repeat(40), OTP_PEPPER: 'y'.repeat(20) };
const ON = { AI_PROVIDER: 'gemini', AI_API_KEY: 'test-key', AI_MODEL: 'test-model' };

describe('AI for help questions', () => {
  // The first load of this module takes seconds on a busy machine. It must not eat the time of the first test.
  beforeAll(async () => { await service({ AI_PROVIDER: 'rules' }); vi.unstubAllEnvs(); }, 30_000);
  beforeEach(() => { vi.stubEnv('NODE_ENV', 'test'); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it('sends nothing while it is off', async () => {
    const call = says({ topic: 'price' }); vi.stubGlobal('fetch', call);
    expect(await (await service({ AI_PROVIDER: 'rules' })).helpTopic('what now')).toBeNull();
    expect(call).not.toHaveBeenCalled();
  });
  it('picks one of our answers and never sees a number or an address', async () => {
    const call = says({ topic: 'price' }); vi.stubGlobal('fetch', call);
    expect(await (await service(ON)).helpTopic('call +250 788 123 456 or me@example.com about money')).toBe('price');
    expect(call.mock.calls[0]![1].body).not.toMatch(/788|example\.com/);
  });
  it('refuses an answer that is not ours', async () => {
    const ai = await service(ON);
    for (const body of [{ topic: 'We pay you back 50,000' }, { topic: 'none' }, { text: 'hello' }]) { vi.stubGlobal('fetch', says(body)); expect(await ai.helpTopic('refund me')).toBeNull(); }
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 }))); expect(await ai.helpTopic('refund me')).toBeNull();
  });
});
