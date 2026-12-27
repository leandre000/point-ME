'use client';
import { getCategory, type AdminMatchView, type AdminWorkerView } from '@pointme/shared';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

export default function Workers() {
  const pending = useApi<AdminWorkerView[]>('/admin/workers/pending');
  const matches = useApi<AdminMatchView[]>('/admin/matches');
  const { busy, error, run } = useAction();
  const refresh = pending.reload;
  return (
    <><div><h1 className="text-4xl">ID and licence checks</h1><p className="mt-2 text-quiet">See the ID or the licence in person. PointMe records that you checked it, never the number.</p></div>
      {pending.data ? <ErrorNote code={error ?? pending.error} /> : <Waiting error={pending.error} retry={pending.reload} />}{pending.data?.length === 0 && <p className="text-quiet">Nobody waiting.</p>}
      <ul className="mt-3 grid gap-3">{pending.data?.map((w) => <li key={w.id} className="card flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{w.name}, <a className="inline-block py-2 underline" href={`tel:${w.phone}`}>{w.phone}</a></p><p className="text-sm text-quiet">{w.headline}. {w.skills.map((s) => getCategory(s).label.en).join(', ')}</p></div><div className="flex flex-wrap gap-2">{!w.idVerified && <button className="btn btn-dark" disabled={busy} onClick={() => { if (confirm(`Did you see ${w.name}'s ID in person?`)) void run(async () => { await api('POST', `/admin/workers/${w.id}/verify`); await refresh(); }); }}>ID checked</button>}{w.licencesToCheck.map((s) => <button key={s} className="btn btn-line" disabled={busy} onClick={() => { if (confirm(`Did you see ${w.name}'s licence for ${getCategory(s).label.en.toLowerCase()}?`)) void run(async () => { await api('POST', `/admin/workers/${w.id}/licences/${s}`); await refresh(); }); }}>{getCategory(s).label.en} licence checked</button>)}</div></li>)}</ul>
      {Boolean(matches.data?.length) && <section><h2 className="text-2xl">Same number as a suspended account</h2><p className="mt-1 text-quiet">People type their contact number and we do not check it, so a match is a reason to look, not proof.</p><ul className="mt-3 grid gap-3">{matches.data!.map((m) => <li key={m.id} className="card"><p><strong>{m.name || 'New member'}</strong> uses {m.phone}, the number of suspended account {m.suspended}.</p></li>)}</ul></section>}</>
  );
}
