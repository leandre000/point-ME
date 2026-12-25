'use client';
import { formatRwf, type JobView } from '@pointme/shared';
import Link from 'next/link';
import { Notice, useApi } from '@/components/ui';

const label: Record<JobView['status'], string> = { open: 'Waiting for offers', matched: 'In progress', completed: 'Done', cancelled: 'Cancelled', expired: 'Expired', disputed: 'Under review' };
export default function Jobs() {
  const { data, error } = useApi<JobView[]>('/jobs/mine', 10_000);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">Your jobs</h1><Link href="/app/new" className="btn btn-main">Get help</Link></div>
      {error && <div className="mt-6"><Notice>{error}</Notice></div>}
      <ul className="mt-6 grid gap-3">{data?.map((j) => <li key={j.id}><Link href={`/app/jobs/${j.id}`} className="card flex items-center justify-between gap-4 transition hover:border-moss"><div className="min-w-0"><p className="truncate text-lg font-semibold">{j.title}</p><p className="text-sm text-slate">{j.area}. {label[j.status]}{j.status === 'open' && j.offerCount > 0 && `, ${j.offerCount} ${j.offerCount === 1 ? 'offer' : 'offers'}`}</p></div><p className="shrink-0 font-display text-lg font-bold">{formatRwf(j.agreedPrice ?? j.suggestedPrice)}</p></Link></li>)}</ul>
      {data?.length === 0 && <div className="card mt-2 text-center"><p className="font-display text-2xl font-bold">Nothing broken yet</p><p className="mt-2 text-slate">When something is, describe it and nearby workers will answer.</p></div>}
    </>
  );
}
