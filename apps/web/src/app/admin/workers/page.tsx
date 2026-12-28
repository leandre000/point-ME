'use client';
import { getCategory, type AdminMatchView, type AdminWorkerView, type PlaceView, type StaffCheckView } from '@pointme/shared';
import { Bookings, Places } from '@/components/staff/checks';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

export default function Workers() {
  const pending = useApi<AdminWorkerView[]>('/admin/workers/pending');
  const bookings = useApi<StaffCheckView[]>('/admin/checks', 60_000);
  const places = useApi<PlaceView[]>('/admin/places');
  const matches = useApi<AdminMatchView[]>('/admin/matches');
  const { busy, error, run } = useAction();
  const record = (question: string, path: string) => { if (confirm(question)) void run(async () => { await api('POST', path); await Promise.all([pending.reload(), bookings.reload()]); }); };
  const buttons = (w: AdminWorkerView) => <>{!w.idVerified && <button className="btn btn-dark" disabled={busy} onClick={() => record(`Did you see ${w.name}'s ID in person?`, `/admin/workers/${w.id}/verify`)}>ID checked</button>}{w.licencesToCheck.map((s) => <button key={s} className="btn btn-line" disabled={busy} onClick={() => record(`Did you see ${w.name}'s licence for ${getCategory(s).label.en.toLowerCase()}?`, `/admin/workers/${w.id}/licences/${s}`)}>{getCategory(s).label.en} licence checked</button>)}</>;
  const asked = new Set(bookings.data?.map((b) => b.person.id));
  const rest = pending.data?.filter((w) => !asked.has(w.id));
  return (
    <><div><h1 className="text-4xl">ID and licence checks</h1><p className="mt-2 text-quiet">See the ID or the licence in person. PointMe records that you checked it, never the number, a copy or a photo.</p></div>
      <ErrorNote code={error} />
      <section><h2 className="text-2xl">Meetings</h2><Bookings list={bookings} places={places.data ?? []} seen={(id) => { const w = pending.data?.find((x) => x.id === id); return w ? buttons(w) : null; }} /></section>
      <section><h2 className="text-2xl">Not checked, no meeting asked</h2>{pending.data ? <ErrorNote code={pending.error} /> : <Waiting error={pending.error} retry={pending.reload} />}{rest?.length === 0 && <p className="text-quiet">Nobody waiting.</p>}
        <ul className="mt-3 grid gap-3">{rest?.map((w) => <li key={w.id} className="card flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{w.name}, <a className="inline-block py-2 underline" href={`tel:${w.phone}`}>{w.phone}</a></p><p className="text-sm text-quiet">{w.headline}. {w.skills.map((s) => getCategory(s).label.en).join(', ')}</p></div><div className="flex flex-wrap gap-2">{buttons(w)}</div></li>)}</ul></section>
      <Places list={places} />
      {Boolean(matches.data?.length) && <section><h2 className="text-2xl">Same number as a suspended account</h2><p className="mt-1 text-quiet">People type their contact number and we do not check it, so a match is a reason to look, not proof.</p><ul className="mt-3 grid gap-3">{matches.data!.map((m) => <li key={m.id} className="card"><p><strong>{m.name || 'New member'}</strong> uses {m.phone}, the number of suspended account {m.suspended}.</p></li>)}</ul></section>}</>
  );
}
