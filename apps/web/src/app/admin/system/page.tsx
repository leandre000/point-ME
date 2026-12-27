'use client';
import type { StaffHealthView } from '@pointme/shared';
import { when } from '@/components/staff/frame';
import { ErrorNote, useApi, Waiting } from '@/components/ui';

const SOURCE = { server: 'Server', web: 'Website', app: 'App' };
export default function System() {
  const { data: h, error, reload } = useApi<StaffHealthView>('/admin/health', 60_000);
  const facts: Array<[string, string]> = h ? [['Emails today', `${h.emails.sent} of ${h.emails.limit}`], ['Support emails waiting', String(h.mailWaiting)], ['Files waiting to be deleted', String(h.filesToRemove)], ['Release', h.version], ['Released', h.releasedAt ? when(h.releasedAt) : 'Not known'], ['Running since', when(h.startedAt)], ['Last backup', h.backupAt ? when(h.backupAt) : 'None seen yet'], ['Database', `${h.databaseMb} MB`], ['Photos and voice notes', String(h.files)], ['Last warning email', h.warnedAt ? when(h.warnedAt) : 'None']] : [];
  return (
    <><h1 className="text-4xl">System</h1>{h ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-quiet">{k}</dt><dd className="text-lg font-semibold">{v}</dd></div>)}</dl>
      {h && <section><h2 className="text-2xl">Errors: {h.problemsToday} in the last 24 hours</h2><p className="mt-2 max-w-2xl text-quiet">Search the server log for the request ID to see the rest. They are kept for 30 days.</p>
        {h.problems.length === 0 ? <p className="mt-4">None.</p> : <ul className="mt-4 divide-y divide-line">{h.problems.map((p) => <li key={p.id} className="grid gap-1 py-3 text-sm"><span className="break-words"><strong>{SOURCE[p.source]}</strong> {p.what}, {p.place}</span><span className="break-all text-quiet">{when(p.createdAt)}, release {p.version}{p.requestId && `, request ${p.requestId}`}</span></li>)}</ul>}</section>}</>
  );
}
