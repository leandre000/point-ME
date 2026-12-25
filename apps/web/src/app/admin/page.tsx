'use client';
import type { JobView } from '@pointme/shared';
import { useState } from 'react';
import { Logo, Notice, useAction, useApi } from '@/components/ui';
import { api } from '@/lib/api';

type Pending = { id: string; name: string; phone: string; headline: string; skills: string[] };
type Report = { id: string; reason: string; details: string; subjectId: string; createdAt: string; job: Pick<JobView, 'title'> };
export default function Admin() {
  const stats = useApi<Record<string, number>>('/admin/stats');
  const pending = useApi<Pending[]>('/admin/workers/pending');
  const reports = useApi<Report[]>('/admin/reports');
  const { busy, error, run } = useAction();
  const [outcome, setOutcome] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Record<string, string>>({});
  if (stats.error) return <main className="mx-auto max-w-xl p-8"><Notice>{stats.error}</Notice></main>;
  return (
    <main className="mx-auto max-w-5xl px-5 py-8"><Logo /><h1 className="mt-8 text-4xl">Operations</h1>
      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{Object.entries(stats.data ?? {}).map(([k, v]) => <div key={k} className="card"><dt className="text-slate capitalize">{k}</dt><dd className="font-display text-3xl font-bold">{v}</dd></div>)}</dl>{error && <div className="mt-4"><Notice>{error.message}</Notice></div>}
      <h2 className="mt-10 text-2xl">Reports to resolve</h2>{reports.data?.length === 0 && <p className="mt-2 text-slate">None open.</p>}<ul className="mt-3 grid gap-3">{reports.data?.map((r) => <li key={r.id} className="card grid gap-3"><p><strong className="uppercase">{r.reason}</strong>: {r.job.title}</p><p className="text-slate">{r.details}</p><input className="field" aria-label="Resolution note" placeholder="What did you do?" value={note[r.id] ?? ''} onChange={(e) => setNote({ ...note, [r.id]: e.target.value })} /><label className="grid gap-2 font-medium">Close the job as<select className="field" value={outcome[r.id] ?? 'cancelled'} onChange={(e) => setOutcome({ ...outcome, [r.id]: e.target.value })}><option value="cancelled">Cancelled</option><option value="completed">Completed</option></select></label><div className="flex flex-wrap gap-2"><button className="btn btn-line" disabled={busy || !note[r.id]} onClick={() => void run(async () => { await api('POST', `/admin/reports/${r.id}/resolve`, { note: note[r.id], outcome: outcome[r.id] }); await reports.reload(); })}>Resolve</button><button className="btn btn-dark" disabled={busy || !note[r.id]} onClick={() => { if (confirm('Suspend this account?')) void run(async () => { await api('POST', `/admin/reports/${r.id}/resolve`, { note: note[r.id], outcome: outcome[r.id], suspendUserId: r.subjectId }); await reports.reload(); }); }}>Resolve and suspend</button></div></li>)}</ul>
      <h2 className="mt-10 text-2xl">Workers waiting for an ID check</h2><ul className="mt-3 grid gap-3">{pending.data?.map((w) => <li key={w.id} className="card flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{w.name}, {w.phone}</p><p className="text-sm text-slate">{w.headline}. {w.skills.join(', ')}</p></div><button className="btn btn-main" disabled={busy} onClick={() => { if (confirm(`Did you see ${w.name}'s ID in person?`)) void run(async () => { await api('POST', `/admin/workers/${w.id}/verify`); await pending.reload(); }); }}>ID checked</button></li>)}</ul>
    </main>
  );
}
