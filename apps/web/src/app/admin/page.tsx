'use client';
import { getCategory, TODAY_NAMES, TREND_NAMES, waited, type TodayKey, type TodayView, type TrendKey } from '@pointme/shared';
import Link from 'next/link';
import { Trend } from '@/components/staff/trend';
import { Icon } from '@/components/icon';
import { ErrorNote, useApi, Waiting } from '@/components/ui';

const PAGE: Record<TodayKey, string> = { reports: '/admin/reports', support: '/admin/support', checks: '/admin/workers', late: '/admin/workers', endorsements: '/admin/endorsements', invites: '/admin/invites?state=checking', payments: '/admin/payments?status=failed', errors: '/admin/system' };

/** What waits for someone comes first. Each number opens the page where it is dealt with. */
export default function Today() {
  const { data, error, reload } = useApi<TodayView>('/admin/today', 60_000);
  const totals = useApi<Record<'users' | 'workers' | 'open' | 'completed', number>>('/admin/stats', 60_000);
  const waiting = data?.waiting.filter((w) => w.count > 0) ?? [];
  const clear = data?.waiting.filter((w) => w.count === 0).map((w) => TODAY_NAMES[w.key].replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())) ?? [];
  if (!data) return <><h1 className="text-4xl">Today</h1><Waiting error={error} retry={reload} /></>;
  return (
    <><h1 className="text-4xl">Today</h1><ErrorNote code={error} />
      <section aria-labelledby="waiting" className="grid gap-4"><h2 id="waiting" className="text-2xl">Needs action</h2>
        {waiting.length === 0 ? <p className="card flex items-center gap-3 text-lg"><Icon name="check" className="text-accent" />Nothing is waiting. Well done.</p>
          : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{waiting.map((w) => <li key={w.key}><Link href={PAGE[w.key]} className="card block h-full hover:border-accent"><span className="font-display text-3xl font-bold">{w.count}</span><span className="block font-medium">{TODAY_NAMES[w.key]}</span>{w.since && <span className="block text-sm text-quiet">The oldest: {waited(w.since)} ago</span>}</Link></li>)}</ul>}
        {waiting.length > 0 && clear.length > 0 && <p className="text-sm text-quiet">Nothing for: {clear.join(', ')}.</p>}</section>
      <section aria-labelledby="trends"><h2 id="trends" className="text-2xl">The last two weeks</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{(Object.keys(TREND_NAMES) as TrendKey[]).map((k) => <Trend key={k} days={data.days} of={k} />)}</div></section>
      <section aria-labelledby="quiet"><h2 id="quiet" className="text-2xl">Services with no worker nearby</h2>
        {data.quiet.length === 0 ? <p className="mt-2 text-quiet">Every open job has a worker near it.</p> : <ul className="mt-2 divide-y divide-line">{data.quiet.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-3 py-3"><Icon name={s.id} className="text-accent" /><span className="grow font-semibold">{getCategory(s.id).label.en}</span><span className="text-sm text-quiet">Open jobs: {s.jobs}. People waiting: {s.waiting}</span></li>)}</ul>}</section>
      {totals.data && <section aria-labelledby="totals"><h2 id="totals" className="text-2xl">All of PointMe</h2><dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">{([['People', totals.data.users], ['Workers', totals.data.workers], ['Open jobs', totals.data.open], ['Completed jobs', totals.data.completed]] as const).map(([label, n]) => <div key={label}><dt className="text-quiet">{label}</dt><dd className="font-display text-2xl font-bold">{n}</dd></div>)}</dl></section>}</>
  );
}
