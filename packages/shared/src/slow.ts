/**
 * Free hosting sleeps when nobody uses it, and needs up to a minute to wake. Any request that takes longer than
 * this shows one friendly note, wherever the person is. What they typed stays, and the request goes on by itself.
 */
export const SLOW_AFTER_MS = 4000;

let slow = 0;
const watchers = new Set<() => void>();
const change = (by: number) => { slow += by; for (const tell of watchers) tell(); };

export async function noticeSlow<T>(work: Promise<T>): Promise<T> {
  let counted = false;
  const timer = setTimeout(() => { counted = true; change(1); }, SLOW_AFTER_MS);
  try { return await work; } finally { clearTimeout(timer); if (counted) change(-1); }
}
export const isSlow = (): boolean => slow > 0;
export const watchSlow = (tell: () => void): (() => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };

/** Asks again until there is an answer: the free server needs up to a minute to wake up. Returns a way to stop. */
export function askUntilAnswered<T>(ask: () => Promise<T>, done: (answer: T) => void, waitMs = 4000, tries = 15): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const go = (left: number) => { void ask().then((x) => { if (!stopped) done(x); }, () => { if (!stopped && left > 1) timer = setTimeout(() => go(left - 1), waitMs); }); };
  go(tries);
  return () => { stopped = true; clearTimeout(timer); };
}
