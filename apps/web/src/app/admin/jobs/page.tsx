'use client';
import { formatRwf, getCategory, type JobStatus, type StaffJobRow } from '@pointme/shared';
import { useState } from 'react';
import { when } from '@/components/staff/frame';
import { ErrorNote, useApi, Waiting } from '@/components/ui';

const STATUS: Record<JobStatus, string> = { open: 'Open', matched: 'Agreed', disputed: 'Reported', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired' };

/** To look at only. A reported job is closed on the Reports page. */
export default function Jobs() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<JobStatus | ''>('');
  const { data, error, reload } = useApi<StaffJobRow[]>(`/admin/jobs?${new URLSearchParams({ q, ...(status ? { status } : {}) })}`);
  return (
    <><div><h1 className="text-4xl">Jobs</h1><p className="mt-2 max-w-2xl text-quiet">You see the neighbourhood, never the exact place or the chat.</p></div>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQ(text); }}>
        <label className="grid min-w-0 grow gap-2 font-medium">Title, person or neighbourhood<input className="field" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} /></label>
        <label className="grid gap-2 font-medium">State<select className="field" value={status} onChange={(e) => setStatus(e.target.value as JobStatus | '')}><option value="">All</option>{(Object.keys(STATUS) as JobStatus[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}</select></label><button className="btn btn-dark">Search</button>
      </form>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}{data?.length === 0 && <p className="text-quiet">No jobs found.</p>}
      <ul className="grid gap-3">{data?.map((j) => <li key={j.id} className="card grid gap-1"><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold break-words">{j.title}</p><p className="text-sm font-semibold">{STATUS[j.status]}</p></div><p className="text-sm break-words text-quiet">{getCategory(j.category).label.en}, {j.area}. {formatRwf(j.price)}. {j.client}{j.worker && ` and ${j.worker}`}. {when(j.createdAt)}</p></li>)}</ul>
      {data?.length === 50 && <p className="text-quiet">The newest 50. Search to find others.</p>}</>
  );
}
