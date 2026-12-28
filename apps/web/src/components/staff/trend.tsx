'use client';
import { TREND_NAMES, weeks, type TodayView, type TrendKey } from '@pointme/shared';
import { useState, type PointerEvent } from 'react';

const dayName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

/** One number for the week, the week before beside it, and a bar for each day. */
export function Trend({ days, of }: { days: TodayView['days']; of: TrendKey }) {
  const [at, setAt] = useState<number | null>(null);
  const { now, before } = weeks(days, of);
  const most = Math.max(...days.map((d) => d[of]), 1);
  const pick = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * days.length)))); };
  return (
    <div className="card grid gap-2"><h3 className="font-sans text-base font-medium text-quiet">{TREND_NAMES[of]}</h3>
      <p><span className="font-display text-3xl font-bold">{now}</span> <span className="text-sm text-quiet">in 7 days, {before} in the 7 before</span></p>
      <div role="img" aria-label={`${TREND_NAMES[of]} for each day: ${days.map((d) => `${dayName(d.day)} ${d[of]}`).join(', ')}`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} className="flex h-16 touch-pan-y items-end gap-0.5 border-b border-edge">
        {days.map((d, i) => <span key={d.day} className="flex h-full flex-1 items-end justify-center"><span style={{ height: d[of] ? `${Math.max(6, (d[of] / most) * 100)}%` : 0 }} className={`w-full max-w-6 rounded-t ${at === null || at === i ? 'bg-accent' : 'bg-accent/50'}`} /></span>)}
      </div>
      <p aria-hidden="true" className="flex justify-between text-sm text-quiet">{at === null ? <><span>{dayName(days[0]!.day)}</span><span>{dayName(days.at(-1)!.day)}</span></> : <span className="text-ink">{dayName(days[at]!.day)}: {days[at]![of]}</span>}</p>
    </div>
  );
}
