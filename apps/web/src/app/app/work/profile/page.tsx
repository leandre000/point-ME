'use client';
import { CATEGORIES, type CategoryId, type MeView } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MapPicker, type Spot } from '@/components/map';
import { NeedsContact } from '@/components/sign-in';
import { ErrorNote, Notice, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Page() { return <NeedsContact><WorkerProfile /></NeedsContact>; }

function WorkerProfile() {
  const router = useRouter();
  const { t, locale } = useT();
  const { me, setMe } = useMe();
  const w = me.worker;
  const { busy, error, run } = useAction();
  const [headline, setHeadline] = useState(w?.headline ?? '');
  const [skills, setSkills] = useState<CategoryId[]>(w?.skills ?? []);
  const [spot, setSpot] = useState<Spot | null>(w ? { lat: w.lat, lng: w.lng } : null);
  const [radiusKm, setRadius] = useState(w?.radiusKm ?? 5);
  const [note, setNote] = useState('');
  const save = () => {
    if (!skills.length) { setNote(t('skills')); return; }
    if (!spot) { setNote(t('setPlace')); return; }
    void run(async () => { setMe(await api<MeView>('PUT', '/me/worker', { headline, skills, radiusKm, isAvailable: w?.isAvailable ?? true, ...spot })); router.push('/app/work'); });
  };
  return (
    <form className="mx-auto grid max-w-xl gap-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div><h1 className="text-4xl">{t(w ? 'editWorker' : 'offerSkills')}</h1>{!w && <p className="mt-2 text-slate">{t('offerSkillsHint')}</p>}</div>
      <label className="grid gap-2 font-medium">{t('headline')}<input className="field" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={t('headlineHint')} minLength={3} maxLength={80} required /></label>
      <fieldset><legend className="mb-3 font-medium">{t('skills')}</legend><div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => { const on = skills.includes(c.id); return <button key={c.id} type="button" aria-pressed={on} disabled={!on && skills.length >= 5} onClick={() => { setNote(''); setSkills(on ? skills.filter((s) => s !== c.id) : [...skills, c.id]); }} className={`min-h-12 cursor-pointer rounded-full border px-5 font-medium disabled:opacity-50 ${on ? 'border-pine bg-pine text-white' : 'border-slate/50 bg-white'}`}>{on && '✓ '}{c.label[locale]}</button>; })}</div></fieldset>
      <fieldset className="grid gap-3"><legend className="mb-2 font-medium">{t('base')}</legend><MapPicker label={t('base')} value={spot} onChange={(s) => { setSpot(s); setNote(''); }} /><button type="button" className="btn btn-line" onClick={() => navigator.geolocation.getCurrentPosition((p) => { setSpot({ lat: p.coords.latitude, lng: p.coords.longitude }); setNote(''); }, () => setNote(t('noLocation')), { timeout: 15_000 })}>{t('useMyLocation')}</button><p className="text-sm text-slate">{t('baseHint')}</p></fieldset>
      <label className="grid gap-2 font-medium">{t('travel')}<span className="flex items-center gap-4"><input type="range" min={1} max={20} value={radiusKm} onChange={(e) => setRadius(Number(e.target.value))} className="h-11 grow accent-pine" /><output className="w-16 font-display text-xl font-bold">{radiusKm} km</output></span></label>
      {note && <Notice>{note}</Notice>}<ErrorNote code={error} />
      <button className="btn btn-main" disabled={busy}>{t('save')}</button>
    </form>
  );
}
