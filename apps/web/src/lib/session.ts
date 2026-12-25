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
export async function clearSession() {
  const jar = await cookies();
  jar.delete('pm_access');
  jar.delete('pm_refresh');
}
