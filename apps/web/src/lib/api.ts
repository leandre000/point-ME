import { noteFailedRequest, noticeSlow, type ApiError } from '@pointme/shared';

export class RequestError extends Error { constructor(public code: string, public status: number) { super(code); } }

const LOCK = 'pointme-api';
let queue: Promise<unknown> = Promise.resolve();
/**
 * One request at a time, across every tab. A refresh token works once, so two requests renewing the session
 * together would look like a stolen token and sign the person out.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(LOCK, work) as Promise<T>;
  const next = queue.then(work);
  queue = next.catch(() => undefined);
  return next;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
async function run<T>(method: Method, path: string, body: unknown, quiet: boolean): Promise<T> {
  const file = body instanceof Blob;
  let res: Response;
  try {
    // Free hosting can take most of a minute to wake up.
    res = await fetch(`/api${path}`, { method, headers: file ? { 'content-type': body.type } : body ? { 'content-type': 'application/json' } : {}, body: file ? body : body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(75_000) });
  } catch { throw new RequestError('NETWORK', 0); }
  const data: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status >= 500) noteFailedRequest((data as ApiError | null)?.requestId);
    if (res.status === 401 && !quiet && !path.startsWith('/auth')) location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    throw new RequestError((data as ApiError | null)?.code ?? 'UNKNOWN', res.status);
  }
  return data as T;
}
/** quiet: a signed-out visitor stays on the page instead of going to sign in. */
export function api<T>(method: Method, path: string, body?: unknown, { quiet = false } = {}): Promise<T> { const work = inTurn(() => run<T>(method, path, body, quiet)); return quiet || body instanceof Blob ? work : noticeSlow(work); }
