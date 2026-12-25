import type { ApiError, Tokens } from '@pointme/shared';
import * as SecureStore from 'expo-secure-store';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000';
export class RequestError extends Error { constructor(public code: string, message: string, public status: number) { super(message); } }

/** Tokens sit in the Keychain or Android Keystore, never in plain storage. */
let access: string | null = null;
let onSignedOut: () => void = () => undefined;
export const setSignedOutHandler = (fn: () => void) => { onSignedOut = fn; };
export const getAccess = () => access;
export async function saveTokens(t: Tokens) { access = t.accessToken; await SecureStore.setItemAsync('refresh', t.refreshToken); }
export async function clearTokens() { access = null; await SecureStore.deleteItemAsync('refresh'); }

async function raw(method: string, path: string, body?: unknown): Promise<Response> {
  try { return await fetch(`${API_URL}/v1${path}`, { method, headers: { 'content-type': 'application/json', ...(access ? { authorization: `Bearer ${access}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(65_000) }); } // Render's free tier can take a minute to wake.
  catch { throw new RequestError('OFFLINE', 'No connection. Check your internet and try again.', 0); }
}

let refreshing: Promise<boolean> | null = null;
/** Shared by parallel callers: a refresh token is single use, so it must only be sent once. */
export function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const refreshToken = await SecureStore.getItemAsync('refresh');
    if (!refreshToken) return false;
    const res = await raw('POST', '/auth/refresh', { refreshToken });
    if (res.ok) { await saveTokens((await res.json()) as Tokens); return true; }
    if (res.status === 401) await clearTokens();
    return false;
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res = await raw(method, path, body);
  if (res.status === 401 && !path.startsWith('/auth')) { if (await refresh()) res = await raw(method, path, body); else onSignedOut(); }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) { const e = data as ApiError | null; throw new RequestError(e?.code ?? 'UNKNOWN', e?.message ?? 'Something went wrong. Try again.', res.status); }
  return data as T;
}
export async function signOut() {
  const refreshToken = await SecureStore.getItemAsync('refresh');
  if (refreshToken) await raw('POST', '/auth/logout', { refreshToken }).catch(() => undefined);
  await clearTokens(); onSignedOut();
}
