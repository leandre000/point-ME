import type { SessionView } from './types.js';

export const FEW_SESSIONS = 5;
/** This device first, then the most recent ones. A long list hides what matters, so the rest waits behind "Show all". */
export function sessionsToShow(list: readonly SessionView[], all: boolean): SessionView[] {
  const sorted = [...list].sort((a, b) => Number(b.current) - Number(a.current) || b.lastUsed.localeCompare(a.lastUsed));
  return all ? sorted : sorted.slice(0, FEW_SESSIONS);
}
