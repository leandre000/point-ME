import { CATALOG_HEADER, CATALOG_VERSION, noteFailedRequest, noticeSlow, type ApiError, type Tokens } from '@pointme/shared';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000';
export class RequestError extends Error { constructor(public code: string, public status: number) { super(code); } }

/**
 * Tokens sit in the Keychain or Android Keystore, never in plain storage.
 * That storage can refuse to open, for example on a phone restored from a backup. The person then signs in again.
 */
const readRefresh = () => SecureStore.getItemAsync('refresh').catch(() => null);
let access: string | null = null;
let onSignedOut: () => void = () => undefined;
export const setSignedOutHandler = (fn: () => void) => { onSignedOut = fn; };
export const getAccess = () => access;
export async function saveTokens(t: Tokens) { access = t.accessToken; await SecureStore.setItemAsync('refresh', t.refreshToken).catch(() => undefined); }
export async function clearTokens() { access = null; await SecureStore.deleteItemAsync('refresh').catch(() => undefined); }

async function raw(method: string, path: string, body?: unknown, type = 'image/jpeg'): Promise<Response> {
  const file = body instanceof Blob;
  try { const sent = fetch(`${API_URL}/v1${path}`, { method, headers: { 'content-type': file ? type : 'application/json', [CATALOG_HEADER]: String(CATALOG_VERSION), 'x-pm-app': Platform.OS, ...(access ? { authorization: `Bearer ${access}` } : {}) }, body: body === undefined ? undefined : file ? body : JSON.stringify(body), signal: AbortSignal.timeout(65_000) }); return await (file ? sent : noticeSlow(sent)); } // Render's free tier can take a minute to wake.
  catch { throw new RequestError('NETWORK', 0); }
}

let refreshing: Promise<boolean> | null = null;
/** Shared by parallel callers: a refresh token is single use, so it must only be sent once. */
export function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const refreshToken = await readRefresh();
    if (!refreshToken) return false;
    const res = await raw('POST', '/auth/refresh', { refreshToken });
    if (res.ok) { await saveTokens((await res.json()) as Tokens); return true; }
    if (res.status === 401) { await clearTokens(); return false; }
    throw new RequestError('API_DOWN', res.status); // The session may still be good, so keep it.
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown, /** What a file in `body` is. */ type?: string): Promise<T> {
  let res = await raw(method, path, body, type);
  if (res.status === 401 && !path.startsWith('/auth')) { if (await refresh()) res = await raw(method, path, body, type); else onSignedOut(); }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status >= 500) noteFailedRequest((data as ApiError | null)?.requestId);
  if (!res.ok) { throw new RequestError((data as ApiError | null)?.code ?? 'UNKNOWN', res.status); }
  return data as T;
}
let pushToken: string | null = null;
export async function savePushToken(token: string) { await api('POST', '/me/push-tokens', { token }); pushToken = token; }
export const photoSource = (jobId: string, id: string) => ({ uri: `${API_URL}/v1/jobs/${jobId}/photos/${id}`, headers: { authorization: `Bearer ${access ?? ''}` } });
export const faceSource = (id: string, photo: string) => ({ uri: `${API_URL}/v1/people/${id}/photo/${photo}`, headers: { authorization: `Bearer ${access ?? ''}` } });
export const voiceSource = (jobId: string) => ({ url: `${API_URL}/v1/jobs/${jobId}/voice`, headers: { authorization: `Bearer ${access ?? ''}` } });
export async function signOut() {
  // Otherwise the next person on this phone would get these alerts.
  if (pushToken) await api('DELETE', '/me/push-tokens', { token: pushToken }).catch(() => undefined);
  pushToken = null;
  const refreshToken = await readRefresh();
  if (refreshToken) await raw('POST', '/auth/logout', { refreshToken }).catch(() => undefined);
  await clearTokens(); onSignedOut();
}
