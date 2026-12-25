'use client';
import { CATEGORIES, formatRwf, type JobDraft, type JobView } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MapPicker, type Spot } from '@/components/map';
import { Notice, useAction } from '@/components/ui';
import { api } from '@/lib/api';

export default function NewJob() {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [price, setPrice] = useState('');
  const [area, setArea] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [geo, setGeo] = useState('');
  const locate = () => navigator.geolocation.getCurrentPosition((p) => { setSpot({ lat: p.coords.latitude, lng: p.coords.longitude }); setGeo(''); }, () => setGeo('We could not get your location. Tap the map instead.'));

  if (!draft) return (
    <form className="mx-auto grid max-w-xl gap-5" onSubmit={(e) => { e.preventDefault(); void run(async () => { const d = await api<JobDraft>('POST', '/ai/draft-job', { text }); setDraft(d); setPrice(String(Math.round((d.priceMin + d.priceMax) / 1000) * 500)); }); }}>
      <h1 className="text-4xl">What needs fixing?</h1>
      <label className="grid gap-2 font-medium">Describe it in your own words<textarea className="field min-h-36" value={text} onChange={(e) => setText(e.target.value)} minLength={5} maxLength={500} placeholder="The kitchen pipe is leaking since this morning" required /></label>
      {error && <Notice>{error.message}</Notice>}<button className="btn btn-dark" disabled={busy}>{busy ? 'Reading it' : 'Continue'}</button>
    </form>
  );
  return (
    <form className="mx-auto grid max-w-xl gap-5" onSubmit={(e) => { e.preventDefault(); if (!spot) { setGeo('Set the place on the map first.'); return; } void run(async () => { const j = await api<JobView>('POST', '/jobs', { category: draft.category, title: draft.title, description: text, suggestedPrice: Number(price), urgency: draft.urgency, area, ...spot }); router.push(`/app/jobs/${j.id}`); }); }}>
      <h1 className="text-4xl">Check the details</h1>
      {draft.safetyNote && <Notice>{draft.safetyNote}</Notice>}
      <label className="grid gap-2 font-medium">Title<input className="field" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} minLength={5} maxLength={80} required /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">Kind of work<select className="field" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as JobDraft['category'] })}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label.en}</option>)}</select></label>
        <label className="grid gap-2 font-medium">When<select className="field" value={draft.urgency} onChange={(e) => setDraft({ ...draft, urgency: e.target.value as JobDraft['urgency'] })}><option value="now">Right now</option><option value="today">Today</option><option value="flexible">In the next 3 days</option></select></label>
      </div>
      <label className="grid gap-2 font-medium">Your price in RWF<input className="field font-display text-2xl font-bold" type="number" min={1000} step={500} value={price} onChange={(e) => setPrice(e.target.value)} required /><span className="text-sm font-normal text-slate">Starting guide: {formatRwf(draft.priceMin)} to {formatRwf(draft.priceMax)}. Workers can answer with their own price.</span></label>
      <label className="grid gap-2 font-medium">Neighbourhood<input className="field" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Kimironko" minLength={2} maxLength={80} required /></label>
      <fieldset className="grid gap-2"><legend className="mb-2 font-medium">Exact place</legend><MapPicker value={spot} onChange={(s) => { setSpot(s); setGeo(''); }} /><button type="button" className="btn btn-line" onClick={locate}>Use my location</button><p className="text-sm text-slate">Only the worker you choose sees the exact place.</p></fieldset>
      {geo && <Notice>{geo}</Notice>}{error && <Notice>{error.message}</Notice>}
      <button className="btn btn-main" disabled={busy}>{busy ? 'Sending' : 'Send to nearby workers'}</button>
    </form>
  );
}
