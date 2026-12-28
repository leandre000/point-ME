import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { askUntilAnswered, isSlow, noticeSlow, SLOW_AFTER_MS, watchSlow } from './slow.js';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const after = <T>(ms: number, value: T, fail = false) => new Promise<T>((ok, no) => { setTimeout(() => (fail ? no(new Error('down')) : ok(value)), ms); });

it('asks a sleeping server again until it answers, then stops', async () => {
  const ask = vi.fn().mockRejectedValueOnce(new Error('asleep')).mockRejectedValueOnce(new Error('asleep')).mockResolvedValue('awake'); const done = vi.fn();
  askUntilAnswered(ask, done); await vi.advanceTimersByTimeAsync(60_000);
  expect(ask).toHaveBeenCalledTimes(3); expect(done).toHaveBeenCalledExactlyOnceWith('awake');
});
it('gives up in the end, and stops at once when the page is gone', async () => {
  const never = vi.fn().mockRejectedValue(new Error('down')); askUntilAnswered(never, vi.fn(), 1000, 3); await vi.advanceTimersByTimeAsync(60_000); expect(never).toHaveBeenCalledTimes(3);
  const left = vi.fn().mockRejectedValue(new Error('down')); const stop = askUntilAnswered(left, vi.fn()); await vi.advanceTimersByTimeAsync(1); stop(); await vi.advanceTimersByTimeAsync(60_000); expect(left).toHaveBeenCalledTimes(1);
});
it('stays quiet for a normal answer', async () => {
  const tell = vi.fn(); const stop = watchSlow(tell);
  const work = noticeSlow(after(SLOW_AFTER_MS - 1, 'ok')); await vi.advanceTimersByTimeAsync(SLOW_AFTER_MS);
  expect(await work).toBe('ok'); expect(tell).not.toHaveBeenCalled(); stop();
});
it('speaks up while any request is slow, and stops when the last one ends, also when it fails', async () => {
  const one = noticeSlow(after(10_000, 1)); const two = noticeSlow(after(20_000, 2, true)).catch(() => 'failed');
  await vi.advanceTimersByTimeAsync(SLOW_AFTER_MS); expect(isSlow()).toBe(true);
  await vi.advanceTimersByTimeAsync(7_000); expect(await one).toBe(1); expect(isSlow()).toBe(true);
  await vi.advanceTimersByTimeAsync(20_000); expect(await two).toBe('failed'); expect(isSlow()).toBe(false);
});
