'use client';
import { dayName, fromKigali, getCategory, hoursText, MAX_CHECK_DAYS, toKigali, type PlaceView, type StaffCheckView } from '@pointme/shared';
import { useState, type ReactNode } from 'react';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { Confirm } from './confirm';
import { useRole, when } from './frame';

/** Meetings to agree, and meetings agreed. `seen` draws the buttons that record what staff saw. */
export function Bookings({ list, places, seen }: { list: ReturnType<typeof useApi<StaffCheckView[]>>; places: PlaceView[]; seen: (id: string) => ReactNode }) {
  if (!list.data) return <Waiting error={list.error} retry={list.reload} />;
  return <><ErrorNote code={list.error} />{list.data.length ? <ul className="mt-3 grid gap-3">{list.data.map((c) => <Booking key={c.id + c.status + c.wantedAt} c={c} places={places.filter((p) => p.active)} reload={list.reload} seen={seen(c.person.id)} />)}</ul> : <p className="text-quiet">Nobody has asked for a time.</p>}</>;
}

function Booking({ c, places, reload, seen }: { c: StaffCheckView; places: PlaceView[]; reload: () => Promise<void>; seen: ReactNode }) {
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(toKigali(new Date(c.meetAt ?? c.wantedAt)));
  const [placeId, setPlaceId] = useState(c.wantedPlace?.active ? c.wantedPlace.id : '');
  const [place, setPlace] = useState(c.place || c.wish);
  const [reason, setReason] = useState('');
  const book = () => run(async () => { await api('POST', `/admin/checks/${c.id}/book`, { reason, meetAt: fromKigali(at), ...(placeId ? { placeId } : { place }) }); setOpen(false); await reload(); });
  return (
    <li className="card grid gap-3"><div><p className="font-semibold">{c.person.name}{c.person.phone && <>, <a className="inline-block py-2 underline" href={`tel:${c.person.phone}`}>{c.person.phone}</a></>}</p>
      <p className="text-sm text-quiet">{c.skills.map((s) => getCategory(s).label.en).join(', ')}</p>
      {c.status === 'booked' ? <p><strong>Booked: {when(c.meetAt!)}</strong>, {c.place}{c.staff && `, with ${c.staff}`}</p> : <p>Asks for <strong>{when(c.wantedAt)}</strong>{c.wantedPlace ? `, ${c.wantedPlace.name}` : ''}{c.wish && `, "${c.wish}"`}. Waiting since {when(c.createdAt)}.</p>}</div>
      {open ? <form method="post" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void book(); }}>
        <label className="grid gap-2 font-medium">Time in Kigali<input className="field" type="datetime-local" required value={at} onChange={(e) => setAt(e.target.value)} min={toKigali(new Date())} max={toKigali(new Date(Date.now() + MAX_CHECK_DAYS * 86_400_000))} /></label>
        {places.length > 0 && <label className="grid gap-2 font-medium">Place<select className="field" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>{places.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.area}</option>)}<option value="">Another place</option></select></label>}
        {!placeId && <label className="grid gap-2 font-medium">The place you agreed<input className="field" required minLength={3} maxLength={160} value={place} onChange={(e) => setPlace(e.target.value)} /></label>}
        <label className="grid gap-2 font-medium">Reason, for the permanent record<input className="field" value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required /></label>
        <ErrorNote code={error} /><div className="flex flex-wrap gap-3"><button className="btn btn-dark" disabled={busy}>Confirm and tell the worker</button><button type="button" className="btn btn-line" onClick={() => setOpen(false)}>Go back</button></div>
      </form> : <div className="flex flex-wrap gap-2"><button className={`btn ${c.status === 'booked' ? 'btn-line' : 'btn-dark'}`} onClick={() => setOpen(true)}>{c.status === 'booked' ? 'Change the time' : 'Confirm a time'}</button>{seen}
        <Confirm label="Cancel" title={`Cancel the check of ${c.person.name}?`} effect="The worker is told, and can ask for another time." action={(reason) => api('POST', `/admin/checks/${c.id}/cancel`, { reason })} onDone={reload} /></div>}
    </li>
  );
}

type Draft = Omit<PlaceView, 'id'>;
const EMPTY: Draft = { name: '', area: '', directions: '', days: [1, 2, 3, 4, 5], opensAt: '09:00', closesAt: '17:00', active: true };

export function Places({ list }: { list: ReturnType<typeof useApi<PlaceView[]>> }) {
  const boss = useRole() === 'super';
  const [open, setOpen] = useState<string | null>(null);
  const saved = async () => { setOpen(null); await list.reload(); };
  return (
    <section className="grid gap-3"><div><h2 className="text-2xl">Meeting places</h2><p className="mt-1 text-quiet">Workers see these on their Get verified page. {boss ? 'With none, they read that we will contact them.' : 'Only the super admin changes them.'}</p></div>
      {!list.data ? <Waiting error={list.error} retry={list.reload} /> : <ul className="grid gap-3">{list.data.map((p) => <li key={p.id} className="card">{open === p.id ? <PlaceForm id={p.id} from={p} onDone={saved} onClose={() => setOpen(null)} /> : <div className="flex flex-wrap items-center justify-between gap-3"><p><strong>{p.name}</strong>, {p.area}{!p.active && ' (switched off)'}<span className="block text-sm text-quiet">{p.directions && `${p.directions}. `}{hoursText('en', p)}</span></p>{boss && <button className="btn btn-line" onClick={() => setOpen(p.id)}>Change</button>}</div>}</li>)}</ul>}
      {list.data?.length === 0 && <p className="text-quiet">No meeting place yet.</p>}
      {boss && list.data && (open === 'new' ? <div className="card"><PlaceForm id={null} from={EMPTY} onDone={saved} onClose={() => setOpen(null)} /></div> : <button className="btn btn-line justify-self-start" onClick={() => setOpen('new')}>Add a place</button>)}
    </section>
  );
}

function PlaceForm({ id, from, onDone, onClose }: { id: string | null; from: Draft; onDone: () => Promise<void>; onClose: () => void }) {
  const [p, setP] = useState<Draft>({ name: from.name, area: from.area, directions: from.directions, days: from.days, opensAt: from.opensAt, closesAt: from.closesAt, active: from.active });
  const { busy, error, run } = useAction();
  const [reason, setReason] = useState('');
  const set = (more: Partial<Draft>) => setP({ ...p, ...more });
  const box = (label: string, key: 'name' | 'area' | 'directions', max: number) => <label className="grid gap-2 font-medium">{label}<input className="field" value={p[key]} onChange={(e) => set({ [key]: e.target.value })} maxLength={max} required={key !== 'directions'} /></label>;
  return (
    <form method="post" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', id ? `/admin/places/${id}` : '/admin/places', { ...p, reason }); await onDone(); }); }}>
      {box('Name of the place', 'name', 80)}{box('Neighbourhood', 'area', 80)}{box('How to find it (optional)', 'directions', 200)}
      <fieldset className="flex flex-wrap gap-x-4"><legend className="mb-1 font-medium">Days</legend>{[1, 2, 3, 4, 5, 6, 7].map((d) => <label key={d} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-accent" checked={p.days.includes(d)} onChange={() => set({ days: p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d] })} />{dayName('en', d)}</label>)}</fieldset>
      <div className="grid grid-cols-2 gap-3"><label className="grid gap-2 font-medium">Opens<input className="field" type="time" required value={p.opensAt} onChange={(e) => set({ opensAt: e.target.value })} /></label><label className="grid gap-2 font-medium">Closes<input className="field" type="time" required value={p.closesAt} onChange={(e) => set({ closesAt: e.target.value })} /></label></div>
      {id && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-accent" checked={p.active} onChange={(e) => set({ active: e.target.checked })} />Workers can choose this place</label>}
      <label className="grid gap-2 font-medium">Reason, for the permanent record<input className="field" value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required /></label>
      <ErrorNote code={error} /><div className="flex flex-wrap gap-3"><button className="btn btn-dark" disabled={busy || !p.days.length || p.opensAt >= p.closesAt}>Save</button><button type="button" className="btn btn-line" onClick={onClose}>Go back</button></div>
    </form>
  );
}
