'use client';
import type { AdminReportView } from '@pointme/shared';
import { useState } from 'react';
import { SignInAgain } from '@/components/staff/confirm';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

function ReportCard({ r, onDone }: { r: AdminReportView; onDone: () => Promise<unknown> }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState<'cancelled' | 'completed'>('cancelled');
  const [suspend, setSuspend] = useState('');
  const person = [r.subject, r.reporter].find((p) => p.id === suspend);
  return (
    <li className="card"><form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!confirm(`Close this job as ${outcome}?${person ? ` ${person.name} is suspended and signed out at once.` : ''} This cannot be changed later.`)) return; void run(async () => { await api('POST', `/admin/reports/${r.id}/resolve`, { note, outcome, ...(suspend ? { suspendUserId: suspend } : {}) }); await onDone(); }); }}>
      <div><p className="text-sm text-quiet">{new Date(r.createdAt).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })}</p><h3 className="text-xl">{r.reason.replace('_', ' ')}: {r.jobTitle}</h3>{r.details && <p className="mt-1 break-words">{r.details}</p>}</div>
      <dl className="grid gap-3 sm:grid-cols-2">{([['Reported by', r.reporter], ['About', r.subject]] as const).map(([k, p]) => <div key={k}><dt className="text-sm text-quiet">{k}</dt><dd className="font-semibold">{p.name} <a className="inline-block py-2 underline" href={`tel:${p.phone}`}>{p.phone}</a></dd></div>)}</dl>
      <label className="grid gap-2 font-medium">What did you find and do?<textarea className="field" value={note} onChange={(e) => setNote(e.target.value)} minLength={3} maxLength={500} required /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">Close the job as<select className="field" value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)}><option value="cancelled">Cancelled</option><option value="completed">Completed</option></select></label>
        <label className="grid gap-2 font-medium">Suspend<select className="field" value={suspend} onChange={(e) => setSuspend(e.target.value)}><option value="">Nobody</option>{[r.subject, r.reporter].map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      <ErrorNote code={error} />{error === 'SIGN_IN_AGAIN' && <SignInAgain />}<button className="btn btn-dark justify-self-start" disabled={busy}>{person ? 'Resolve and suspend' : 'Resolve'}</button>
    </form></li>
  );
}


export default function Reports() {
  const { data, error, reload } = useApi<AdminReportView[]>('/admin/reports', 60_000);
  return (
    <><div><h1 className="text-4xl">Reports</h1><p className="mt-2 text-quiet">Call both people before you decide. You close the job here, and nobody else can.</p></div>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}{data?.length === 0 && <p className="text-quiet">None open.</p>}
      <ul className="grid gap-3">{data?.map((r) => <ReportCard key={r.id} r={r} onDone={reload} />)}</ul></>
  );
}
