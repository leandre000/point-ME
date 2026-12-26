import { NextResponse, type NextRequest } from 'next/server';

/** `?lang=rw` opens a page in that language and remembers it, so a shared link and a search result keep their language. */
export function proxy(req: NextRequest) {
  const lang = req.nextUrl.searchParams.get('lang') ?? '';
  if (!/^(rw|en|fr)$/.test(lang)) return NextResponse.next();
  const headers = new Headers(req.headers);
  headers.set('x-pm-lang', lang);
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set('pm_lang', lang, { path: '/', maxAge: 31_536_000, sameSite: 'lax' });
  return res;
}
export const config = { matcher: [{ source: '/((?!api|_next).*)', has: [{ type: 'query', key: 'lang' }] }] };
