'use client';
import type { StaffCertificateView, StaffEndorsementView } from '@pointme/shared';
import { skillName } from '@/components/profile';
import { Confirm } from '@/components/staff/confirm';
import { when } from '@/components/staff/frame';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

export default function Endorsements() {
  const reported = useApi<StaffEndorsementView[]>('/admin/endorsements', 60_000);
  const papers = useApi<StaffCertificateView[]>('/admin/certificates', 60_000);
  const { busy, error, run } = useAction();
  const decide = (e: StaffEndorsementView, what: 'remove' | 'keep') => (reason: string) => api('POST', `/admin/endorsements/${e.id}/${what}`, { reason });
  return (
    <><div><h1 className="text-4xl">Endorsements and certificates</h1><p className="mt-2 text-quiet">Endorsements are private until the worker shows them. You see one here only after somebody reported it.</p></div>
      <section><h2 className="text-2xl">Reported endorsements</h2>{reported.data ? <ErrorNote code={reported.error} /> : <Waiting error={reported.error} retry={reported.reload} />}{reported.data?.length === 0 && <p className="text-quiet">None reported.</p>}
        <ul className="mt-3 grid gap-3">{reported.data?.map((e) => <li key={e.id} className="card grid gap-3"><div><p className="font-semibold break-words">{e.author.name} about {e.worker.name}</p><p className="text-sm text-quiet">Says: {e.relation === 'boss' ? 'former boss' : 'client'}. {e.skills.map((s) => skillName(s, 'en')).join(', ')}. Now: {e.status}.</p><p className="mt-2 break-words">“{e.note}”</p></div>
          <ul className="grid gap-1 text-sm">{e.reports.map((r) => <li key={r.name + r.createdAt} className="break-words"><strong>{r.name}</strong>, {when(r.createdAt)}: {r.details}</li>)}</ul>
          <div className="flex flex-wrap gap-2"><Confirm label="Remove it" title={`Remove what ${e.author.name} wrote?`} effect="It leaves the profile for good. The worker cannot bring it back." action={decide(e, 'remove')} onDone={reported.reload} /><Confirm label="Keep it" title="Keep this endorsement?" effect="The reports are closed and nothing else changes." action={decide(e, 'keep')} onDone={reported.reload} /></div></li>)}</ul></section>
      <section><h2 className="text-2xl">Certificates not seen yet</h2><p className="mt-1 text-quiet">Workers bring the paper to their ID check. Look at it and give it back. Keep no photo or copy.</p>{papers.data ? <ErrorNote code={papers.error ?? error} /> : <Waiting error={papers.error} retry={papers.reload} />}{papers.data?.length === 0 && <p className="text-quiet">None waiting.</p>}
        <ul className="mt-3 grid gap-3">{papers.data?.map((c) => <li key={c.id} className="card flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="font-semibold break-words">{c.person.name}</p><p className="text-sm break-words text-quiet">{c.name}, {c.school}, {c.year}</p></div><button className="btn btn-dark" disabled={busy} onClick={() => { if (confirm(`Did you see this paper of ${c.person.name} yourself?`)) void run(async () => { await api('POST', `/admin/certificates/${c.id}/check`); await papers.reload(); }); }}>I saw it</button></li>)}</ul></section></>
  );
}
