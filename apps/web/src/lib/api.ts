import type { ApiError } from '@pointme/shared';

export class RequestError extends Error { constructor(public code: string, message: string, public status: number) { super(message); } }

/** One refresh at a time per tab: parallel calls wait, so a rotating token is never used twice. */
let queue: Promise<unknown> = Promise.resolve();
async function run<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data ?? { code: 'UNKNOWN', message: 'Something went wrong.' }) as ApiError;
    if (res.status === 401 && !path.startsWith('/auth') && !location.pathname.startsWith('/login')) location.assign(`/login?next=${encodeURIComponent(location.pathname)}`);
    throw new RequestError(e.code, e.message, res.status);
  }
  return data as T;
}
export function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const next = queue.then(() => run<T>(method, path, body));
  queue = next.catch(() => undefined);
  return next;
}
