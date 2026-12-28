'use client';
import { dayName, MAX_SKILLS, toCheck, type CategoryId, type HoursView, type MeView } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AccountTitle } from '@/components/back';
import { IdNotice } from '@/components/id-notice';
import { MapPicker, type Spot } from '@/components/map';
import { ServicePicker } from '@/components/service-picker';
import { NeedsContact } from '@/components/sign-in';
import { ErrorNote, Notice, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Page() { return <NeedsContact><WorkerProfile /></NeedsContact>; }

function WorkerProfile() {
  const router = useRouter();
  const { t } = useT();
  const { me, setMe } = useMe();
  const w = me.worker;
  const { busy, error, run } = useAction();
  const [headline, setHeadline] = useState(w?.headline ?? '');
  const [skills, setSkills] = useState<CategoryId[]>(w?.skills ?? []);
  const [spot, setSpot] = useState<Spot | null>(w ? { lat: w.lat, lng: w.lng } : null);
  const [radiusKm, setRadius] = useState(w?.radiusKm ?? 5);
  const [hours, setHours] = useState<HoursView | null>(w?.hours ?? null);
  const [note, setNote] = useState('');
  const save = () => {
    if (!skills.length) { setNote(t('skills', { n: MAX_SKILLS })); return; }
    if (!spot) { setNote(t('setPlace')); return; }
    void run(async () => { setMe(await api<MeView>('PUT', '/me/worker', { headline, skills, radiusKm, isAvailable: w?.isAvailable ?? true, hours, ...spot })); router.push('/app/work'); });
  };
  return (
    <form method="post" className="mx-auto grid max-w-xl gap-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div><AccountTitle title={w ? 'editWorker' : 'offerSkills'} />{!w && <p className="mt-2 text-quiet">{t('offerSkillsHint')}</p>}</div>
      <label className="grid gap-2 font-medium">{t('headline')}<input className="field" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={t('headlineHint')} minLength={3} maxLength={80} required /></label>
      <fieldset><legend className="mb-3 font-medium">{t('skills', { n: MAX_SKILLS })}</legend><ServicePicker needs max={MAX_SKILLS} chosen={skills} onPick={(id) => { setNote(''); setSkills(skills.includes(id) ? skills.filter((x) => x !== id) : [...skills, id]); }} /><div className="mt-3"><IdNotice newTab idSeen={w?.idVerified ?? false} services={toCheck({ skills, idVerified: w?.idVerified ?? false, licences: w?.licences ?? [] })} /></div></fieldset>
      <fieldset className="grid gap-3"><legend className="mb-2 font-medium">{t('base')}</legend><MapPicker label={t('base')} value={spot} onChange={(s) => { setSpot(s); setNote(''); }} /><button type="button" className="btn btn-line" onClick={() => navigator.geolocation.getCurrentPosition((p) => { setSpot({ lat: p.coords.latitude, lng: p.coords.longitude }); setNote(''); }, () => setNote(t('noLocation')), { timeout: 15_000 })}>{t('useMyLocation')}</button><p className="text-sm text-quiet">{t('baseHint')}</p></fieldset>
      <label className="grid gap-2 font-medium">{t('travel')}<span className="flex items-center gap-4"><input type="range" min={1} max={20} value={radiusKm} onChange={(e) => setRadius(Number(e.target.value))} className="h-11 grow accent-accent" /><output className="w-16 font-display text-xl font-bold">{radiusKm} km</output></span></label>
      <WorkingHours value={hours} onChange={setHours} />
      {note && <Notice>{note}</Notice>}<ErrorNote code={error} />
      <button className="btn btn-main" disabled={busy}>{t('save')}</button>
    </form>
  );
}

const USUAL: HoursView = { days: [1, 2, 3, 4, 5, 6], opensAt: '08:00', closesAt: '18:00' };
function WorkingHours({ value: h, onChange }: { value: HoursView | null; onChange: (h: HoursView | null) => void }) {
  const { t, locale } = useT();
  const day = (d: number) => { const days = h!.days.includes(d) ? h!.days.filter((x) => x !== d) : [...h!.days, d]; if (days.length) onChange({ ...h!, days: days.toSorted((a, b) => a - b) }); };
  return (
    <fieldset className="grid gap-3"><legend className="mb-2 font-medium">{t('workingHours')} <span className="font-normal text-quiet">({t('optional')})</span></legend>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-accent" checked={Boolean(h)} onChange={(e) => onChange(e.target.checked ? USUAL : null)} />{t('showHours')}</label>
      {h && <><div className="flex flex-wrap gap-2">{[1, 2, 3, 4, 5, 6, 7].map((d) => <button key={d} type="button" aria-pressed={h.days.includes(d)} onClick={() => day(d)} className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold ${h.days.includes(d) ? 'border-action bg-action text-on-action' : 'border-edge bg-surface'}`}>{dayName(locale, d)}</button>)}</div>
        <div className="grid grid-cols-2 gap-3"><label className="grid gap-2 font-medium">{t('opensAt')}<input className="field" type="time" required value={h.opensAt} onChange={(e) => onChange({ ...h, opensAt: e.target.value })} /></label><label className="grid gap-2 font-medium">{t('closesAt')}<input className="field" type="time" required value={h.closesAt} onChange={(e) => onChange({ ...h, closesAt: e.target.value })} /></label></div></>}
      <p className="text-sm text-quiet">{t('hoursHint')}</p></fieldset>
  );
}
