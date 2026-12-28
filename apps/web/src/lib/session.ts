import 'server-only';
import type { Tokens } from '@pointme/shared';
import { cookies } from 'next/headers';

export const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const base = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' } as const;

/** Tokens live in httpOnly cookies, so page scripts can never read them. */
export async function saveSession(t: Tokens) {
  const jar = await cookies();
  jar.set('pm_access', t.accessToken, { ...base, maxAge: 14 * 60 });
  jar.set('pm_refresh', t.refreshToken, { ...base, maxAge: 30 * 24 * 3600 });
}
/** Calls the API for a visitor, and passes on their address so limits count them and not our server, and their browser's name for the list of signed-in devices. */
export const visitor = (h: Headers) => ({ 'user-agent': h.get('user-agent') ?? '', 'x-pm-client-ip': h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '', 'x-pm-proxy': process.env.WEB_PROXY_SECRET ?? '' });
export const post = (path: string, body: unknown, h: Headers) => fetch(`${API_URL}/v1${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...visitor(h) }, body: JSON.stringify(body), cache: 'no-store' });

/** What the server knows a super admin's browser by. It stays after signing out, and opens nothing without the password. */
export const STAFF_COOKIE = 'pm_staff';
export const staffCookie = { ...base, sameSite: 'strict', path: '/api', maxAge: 180 * 24 * 3600 } as const;

/** Lives while someone is on Google's page. Only the browser that started can finish. */
export const GOOGLE_COOKIE = 'pm_google';
export const googleCookie = { ...base, maxAge: 600 };

export async function clearSession() {
  const jar = await cookies();
  jar.delete('pm_access');
  jar.delete('pm_refresh');
}
