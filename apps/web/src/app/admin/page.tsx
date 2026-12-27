'use client';
import { atLeast } from '@pointme/shared';
import Link from 'next/link';
import { useRole } from '@/components/staff/frame';
import { useApi, Waiting } from '@/components/ui';

/** What waits for someone comes first. Each number opens the page where it is dealt with. */
export default function Overview() {
  const admin = atLeast(useRole(), 'admin');
  const stats = useApi<Record<'users' | 'workers' | 'open' | 'completed', number>>('/admin/stats', 60_000);
  const tickets = useApi<unknown[]>('/admin/support?status=new', 60_000);
  const reports = useApi<unknown[]>(admin ? '/admin/reports' : null, 60_000);
  const checks = useApi<unknown[]>(admin ? '/admin/workers/pending' : null, 60_000);
  const waiting: Array<[string, string, unknown[] | null]> = [['New support requests', '/admin/support', tickets.data], ...(admin ? [['Open reports', '/admin/reports', reports.data], ['People to check', '/admin/workers', checks.data]] as Array<[string, string, unknown[] | null]> : [])];
  if (!stats.data) return <><h1 className="text-4xl">Overview</h1><Waiting error={stats.error} retry={stats.reload} /></>;
  const { users, workers, open, completed } = stats.data;
  return (
    <><h1 className="text-4xl">Overview</h1>
      <section aria-labelledby="waiting"><h2 id="waiting" className="text-2xl">Waiting for you</h2><ul className="mt-4 grid gap-3 sm:grid-cols-3">{waiting.map(([label, href, rows]) => <li key={href}><Link href={href} className="card block hover:border-accent"><span className="font-display text-3xl font-bold">{rows ? (rows.length === 100 ? '100+' : rows.length) : '…'}</span><span className="block">{label}</span></Link></li>)}</ul></section>
      <section aria-labelledby="totals"><h2 id="totals" className="text-2xl">All of PointMe</h2><dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">{([['People', users], ['Workers', workers], ['Open jobs', open], ['Completed jobs', completed]] as const).map(([label, n]) => <div key={label}><dt className="text-quiet">{label}</dt><dd className="font-display text-2xl font-bold">{n}</dd></div>)}</dl></section></>
  );
}
