import { createHash, randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { API_URL, GOOGLE_COOKIE, googleCookie } from '@/lib/session';

/** Off to Google. `add` connects Google to the account that is already signed in. */
export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const next = q.get('next') ?? '';
  const verifier = randomBytes(32).toString('base64url');
  const res = NextResponse.redirect(`${API_URL}/v1/auth/google/start?${new URLSearchParams({ to: 'web', challenge: createHash('sha256').update(verifier).digest('base64url') })}`);
  res.cookies.set(GOOGLE_COOKIE, [verifier, q.has('add') ? 'add' : 'in', /^\/[a-z]/i.test(next) ? next : '/app'].join('|'), googleCookie);
  res.headers.set('cache-control', 'no-store');
  return res;
}
