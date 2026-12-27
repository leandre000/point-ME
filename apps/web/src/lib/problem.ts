import { failedRequest } from '@pointme/shared';

let told = false;
/** Tells staff that a page failed: where, and the kind of error. Nothing about the person. Once for each page load. */
export function tellProblem(error: unknown): void {
  if (told) return;
  told = true;
  const body = JSON.stringify({ source: 'web', what: error instanceof Error ? error.name : 'Error', place: location.pathname, requestId: failedRequest(), version: process.env.PUBLIC_VERSION ?? 'local' });
  void fetch('/api/problems', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => undefined);
}
