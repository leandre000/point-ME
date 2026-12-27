import { failedRequest } from '@pointme/shared';
import Constants from 'expo-constants';
import { API_URL } from '@/lib/api';

let told = false;
/** Tells staff that the app failed, and the kind of error. Nothing about the person. Once for each start of the app. */
export function tellProblem(error: unknown): void {
  if (told) return;
  told = true;
  const body = JSON.stringify({ source: 'app', what: error instanceof Error ? error.name : 'Error', place: 'app', requestId: failedRequest(), version: Constants.expoConfig?.version ?? 'unknown' });
  void fetch(`${API_URL}/v1/problems`, { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => undefined);
}

type Handler = (error: unknown, fatal?: boolean) => void;
interface Errors { getGlobalHandler(): Handler; setGlobalHandler(handler: Handler): void }
/** Errors outside the screens. The phone's own handling comes after ours. */
export function watchProblems(): void {
  const errors = (globalThis as { ErrorUtils?: Errors }).ErrorUtils;
  if (!errors) return;
  const usual = errors.getGlobalHandler();
  errors.setGlobalHandler((error, fatal) => { tellProblem(error); usual(error, fatal); });
}
