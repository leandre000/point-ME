import { CATALOG_HEADER, CATALOG_VERSION, VOICE_TYPES, type Tokens } from '@pointme/shared';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { API_URL, clearSession, GOOGLE_COOKIE, post as send, saveSession, STAFF_COOKIE, staffCookie, visitor as from } from '@/lib/session';

/** Same-origin gateway: the browser talks to us, we add the token and talk to the API. */
const json = (status: number, code: string, message: string) => NextResponse.json({ code, message }, { status });
const visitor = (req: NextRequest) => from(req.headers);
const post = (path: string, body: unknown, req: NextRequest) => send(path, body, req.headers);

/** These answer with a new session. The page only hears that it worked. */
const SIGN_IN = ['/auth/verify', '/auth/password', '/auth/password/set'];
const FILES: string[] = ['image/jpeg', ...Object.values(VOICE_TYPES)];

async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = `/${(await params).path.map(encodeURIComponent).join('/')}`;
  const write = req.method !== 'GET';
  // Cross-site request check, on top of SameSite cookies.
  const origin = req.headers.get('origin');
  if (write && origin !== null && (!URL.canParse(origin) || new URL(origin).host !== req.headers.get('host'))) return json(403, 'BAD_ORIGIN', 'Request blocked.');
  const jar = await cookies();
  const voice = /^\/jobs\/[^/]+\/voice$/.test(path);
  const photo = /^\/(jobs|people)\/[^/]+\/photos?\//.test(path);
  let body = write ? await req.arrayBuffer() : undefined;
  const sent = req.headers.get('content-type') ?? '';
  const type = FILES.includes(sent) ? sent : 'application/json';
  try {
    if (SIGN_IN.includes(path)) {
      const res = await post(path, JSON.parse(new TextDecoder().decode(body) || '{}'), req);
      const data = await res.json();
      if (!res.ok) return NextResponse.json(data, { status: res.status });
      await saveSession(data as Tokens);
      return NextResponse.json({ ok: true });
    }
    if (path === '/auth/logout') {
      const refreshToken = jar.get('pm_refresh')?.value;
      if (refreshToken) await post(path, { refreshToken }, req);
      await clearSession();
      return NextResponse.json({ ok: true });
    }
    // The page never sees the verifier. It stays in a cookie that scripts cannot read.
    if (path === '/me/google') {
      const verifier = jar.get(GOOGLE_COOKIE)?.value.split('|')[0];
      body = new TextEncoder().encode(JSON.stringify({ ...JSON.parse(new TextDecoder().decode(body) || '{}'), verifier })).buffer;
      jar.delete(GOOGLE_COOKIE);
    }
    const door = write && path === '/me/staff-door';
    if (door) body = new TextEncoder().encode(JSON.stringify({ ...JSON.parse(new TextDecoder().decode(body) || '{}'), device: jar.get(STAFF_COOKIE)?.value })).buffer;
    if (path === '/auth/google' || path === '/auth/refresh') return json(404, 'NOT_FOUND', 'Not found.');

    let access = jar.get('pm_access')?.value;
    const refreshToken = jar.get('pm_refresh')?.value;
    // Images and sound load side by side, and two renewals at once would end the session. The page itself renews it.
    if (!access && refreshToken && !((photo || voice) && !write)) {
      const res = await post('/auth/refresh', { refreshToken }, req);
      if (res.ok) { const t = (await res.json()) as Tokens; await saveSession(t); access = t.accessToken; } else if (res.status === 401) await clearSession();
    }
    const res = await fetch(`${API_URL}/v1${path}${req.nextUrl.search}`, { method: req.method, headers: { 'content-type': type, [CATALOG_HEADER]: String(CATALOG_VERSION), ...visitor(req), ...(access ? { authorization: `Bearer ${access}` } : {}) }, body: body?.byteLength ? body : undefined, cache: 'no-store' });
    if (door && res.ok) { const { device, ...rest } = await res.json(); if (device) jar.set(STAFF_COOKIE, device, staffCookie); return NextResponse.json(rest); }
    return new NextResponse(res.status === 204 ? null : await res.arrayBuffer(), { status: res.status, headers: { 'content-type': res.headers.get('content-type') ?? 'application/json', 'cache-control': photo && !write && res.ok ? 'private, max-age=86400' : 'no-store' } });
  } catch { return json(502, 'API_DOWN', 'PointMe is waking up. Try again in a moment.'); }
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
