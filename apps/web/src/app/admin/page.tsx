'use client';
import { getCategory, type AdminMatchView, type AdminReportView, type AdminWorkerView, type AuditView } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { ErrorNote, Logo, Notice, SandboxBar, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

function ReportCard({ r, onDone }: { r: AdminReportView; onDone: () => Promise<unknown> }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState<'cancelled' | 'completed'>('cancelled');
  const [suspend, setSuspend] = useState('');
  const person = [r.subject, r.reporter].find((p) => p.id === suspend);
  return (
    <li className="card"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (person && !confirm(`Suspend ${person.name}? They are signed out at once.`)) return; void run(async () => { await api('POST', `/admin/reports/${r.id}/resolve`, { note, outcome, ...(suspend ? { suspendUserId: suspend } : {}) }); await onDone(); }); }}>
      <div><p className="text-sm text-quiet">{new Date(r.createdAt).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })}</p><h3 className="text-xl">{r.reason.replace('_', ' ')}: {r.jobTitle}</h3>{r.details && <p className="mt-1 break-words">{r.details}</p>}</div>
      <dl className="grid gap-3 sm:grid-cols-2">{([['Reported by', r.reporter], ['About', r.subject]] as const).map(([k, p]) => <div key={k}><dt className="text-sm text-quiet">{k}</dt><dd className="font-semibold">{p.name} <a className="inline-block py-2 underline" href={`tel:${p.phone}`}>{p.phone}</a></dd></div>)}</dl>
      <label className="grid gap-2 font-medium">What did you find and do?<textarea className="field" value={note} onChange={(e) => setNote(e.target.value)} minLength={3} maxLength={500} required /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">Close the job as<select className="field" value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)}><option value="cancelled">Cancelled</option><option value="completed">Completed</option></select></label>
        <label className="grid gap-2 font-medium">Suspend<select className="field" value={suspend} onChange={(e) => setSuspend(e.target.value)}><option value="">Nobody</option>{[r.subject, r.reporter].map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      <ErrorNote code={error} /><button className="btn btn-dark justify-self-start" disabled={busy}>{person ? 'Resolve and suspend' : 'Resolve'}</button>
    </form></li>
  );
}

/** Staff only, English only. The server checks the role on every request; this page only hides what would be refused. */
export default function Admin() {
  const stats = useApi<Record<'users' | 'workers' | 'open' | 'completed', number>>('/admin/stats', 60_000);
  const pending = useApi<AdminWorkerView[]>(stats.data ? '/admin/workers/pending' : null);
  const reports = useApi<AdminReportView[]>(stats.data ? '/admin/reports' : null, 60_000);
  const matches = useApi<AdminMatchView[]>(stats.data ? '/admin/matches' : null);
  const audit = useApi<AuditView[]>(stats.data ? '/admin/audit' : null);
  const { busy, error, run } = useAction();
  const refresh = () => Promise.all([stats.reload(), pending.reload(), reports.reload(), matches.reload(), audit.reload()]);
  return (
    <div lang="en"><SandboxBar /><main className="mx-auto grid max-w-5xl gap-10 px-5 py-8"><div><Link href="/app" aria-label="Home"><Logo /></Link><div className="mt-8 flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">Operations</h1><Link href="/admin/support" className="btn btn-dark">Support inbox</Link></div></div>
      {!stats.data ? <Waiting error={stats.error} retry={stats.reload} /> : <>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{([['People', 'users'], ['Workers', 'workers'], ['Open jobs', 'open'], ['Completed jobs', 'completed']] as const).map(([label, k]) => <div key={k} className="card"><dt className="text-quiet">{label}</dt><dd className="font-display text-3xl font-bold">{stats.data![k]}</dd></div>)}</dl>
        <section><h2 className="text-2xl">Reports to resolve</h2>{reports.data ? <ErrorNote code={reports.error} /> : <Waiting error={reports.error} retry={reports.reload} />}{reports.data?.length === 0 && <p className="mt-2 text-quiet">None open.</p>}<ul className="mt-3 grid gap-3">{reports.data?.map((r) => <ReportCard key={r.id} r={r} onDone={refresh} />)}</ul></section>
        <section><h2 className="text-2xl">Workers waiting for a check</h2><p className="mt-1 text-quiet">See the ID or the licence in person. PointMe records that you checked it, never the number.</p><ErrorNote code={error ?? pending.error} />{pending.data?.length === 0 && <p className="mt-2 text-quiet">Nobody waiting.</p>}<ul className="mt-3 grid gap-3">{pending.data?.map((w) => <li key={w.id} className="card flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{w.name}, <a className="inline-block py-2 underline" href={`tel:${w.phone}`}>{w.phone}</a></p><p className="text-sm text-quiet">{w.headline}. {w.skills.map((s) => getCategory(s).label.en).join(', ')}</p></div><div className="flex flex-wrap gap-2">{!w.idVerified && <button className="btn btn-dark" disabled={busy} onClick={() => { if (confirm(`Did you see ${w.name}'s ID in person?`)) void run(async () => { await api('POST', `/admin/workers/${w.id}/verify`); await refresh(); }); }}>ID checked</button>}{w.licencesToCheck.map((s) => <button key={s} className="btn btn-line" disabled={busy} onClick={() => { if (confirm(`Did you see ${w.name}'s licence for ${getCategory(s).label.en.toLowerCase()}?`)) void run(async () => { await api('POST', `/admin/workers/${w.id}/licences/${s}`); await refresh(); }); }}>{getCategory(s).label.en} licence checked</button>)}</div></li>)}</ul></section>
        {Boolean(matches.data?.length) && <section><h2 className="text-2xl">Same number as a suspended account</h2><p className="mt-1 text-quiet">People type their contact number and we do not check it, so a match is a reason to look, not proof.</p><ul className="mt-3 grid gap-3">{matches.data!.map((m) => <li key={m.id} className="card"><p><strong>{m.name || 'New member'}</strong> uses {m.phone}, the number of suspended account {m.suspended}.</p></li>)}</ul></section>}
        <section><h2 className="text-2xl">Staff record</h2><p className="mt-1 text-quiet">Permanent. Rows cannot be changed or deleted.</p>{audit.error && <Notice>The record did not load.</Notice>}<ul className="mt-3 divide-y divide-line">{audit.data?.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span><strong>{a.action}</strong> {a.actorName}{a.note && `: ${a.note}`}</span><time className="text-quiet" dateTime={a.createdAt}>{new Date(a.createdAt).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })}</time></li>)}</ul></section></>}
    </main></div>
  );
}
