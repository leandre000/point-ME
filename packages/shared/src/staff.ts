import type { TodayKey, TodayView } from './types.js';

/** Staff pages are in English only. */
export const TODAY_NAMES: Record<TodayKey, string> = { reports: 'Open reports', support: 'New support requests', checks: 'ID checks to book', late: 'Meetings to record', endorsements: 'Reported endorsements', invites: 'Invites to decide', payments: 'Failed payments this week', errors: 'Errors in the last 24 hours' };
export const TREND_NAMES = { people: 'New people', posted: 'Jobs posted', answered: 'Jobs answered', finished: 'Jobs finished' } as const;
export type TrendKey = keyof typeof TREND_NAMES;

/** How long something has waited, in the largest unit that fits. */
export function waited(since: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
  const [n, unit] = minutes < 60 ? [minutes, 'minute'] : minutes < 48 * 60 ? [Math.floor(minutes / 60), 'hour'] : [Math.floor(minutes / 1440), 'day'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}
/** The last seven days beside the seven before. */
export function weeks(days: TodayView['days'], key: TrendKey): { now: number; before: number } {
  const sum = (list: TodayView['days']) => list.reduce((n, d) => n + d[key], 0);
  return { now: sum(days.slice(-7)), before: sum(days.slice(-14, -7)) };
}
