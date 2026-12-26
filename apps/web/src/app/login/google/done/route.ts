import type { ApiError, Tokens } from '@pointme/shared';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { GOOGLE_COOKIE, post, saveSession } from '@/lib/session';

/** Back from Google with a one-time code. It opens a session only together with the verifier in this browser's cookie. */
export async function GET(req: NextRequest) {
  const jar = await cookies();
  const [verifier = '', mode, next = '/app'] = (jar.get(GOOGLE_COOKIE)?.value ?? '').split('|');
  const go = (path: string) => NextResponse.redirect(new URL(path, req.nextUrl.origin), { headers: { 'cache-control': 'no-store' } });
  const code = req.nextUrl.searchParams.get('code');
  // The settings page finishes this one, because it can renew the session safely.
  if (mode === 'add') return go(code ? `/app/account/settings?${new URLSearchParams({ google: code })}` : '/app/account/settings?error=GOOGLE_FAILED');
  jar.delete(GOOGLE_COOKIE);
  if (!code || !verifier) return go('/login?error=GOOGLE_FAILED');
  try {
    const res = await post('/auth/google', { code, verifier }, req.headers);
    if (!res.ok) return go(`/login?${new URLSearchParams({ error: ((await res.json()) as ApiError).code })}`);
    await saveSession((await res.json()) as Tokens);
    return go(next);
  } catch { return go('/login?error=API_DOWN'); }
}
