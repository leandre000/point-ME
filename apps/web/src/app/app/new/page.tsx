'use client';
import { CATEGORIES, formatRwf, fromKigali, KIGALI, MAX_DAYS_AHEAD, MAX_PHOTOS, toKigali, getCategory, type CategoryId, type JobDraft, type JobView, type ProfileView, type WorkerNearView } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { use, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { MapPicker, type Spot } from '@/components/map';
import { NeedsContact } from '@/components/sign-in';
import { ErrorNote, Notice, PriceStepper, useAction, useApi } from '@/components/ui';
import { VoicePlayer, VoiceRecorder, blobSeconds } from '@/components/voice';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { shrinkPhoto } from '@/lib/photo';

type Props = { searchParams: Promise<{ ask?: string; kind?: string }> };
export default function Page(p: Props) { return <NeedsContact><NewJob {...p} /></NeedsContact>; }

function NewJob({ searchParams }: Props) {
  const { ask, kind } = use(searchParams);
  const chosen = CATEGORIES.find((c) => c.id === kind);
  const router = useRouter();
  const { t, locale } = useT();
  const { busy, error, setError, run } = useAction();
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<Blob | null>(null);
  /** Chosen by the person when they speak instead of writing, because we do not listen to the recording. */
  const [spoken, setSpoken] = useState<CategoryId | ''>(chosen?.id ?? '');
  const onlyVoice = Boolean(voice) && !text.trim();
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [price, setPrice] = useState(0);
  /** Empty unless the client picks a day. Kept as typed, in Kigali time. */
  const [day, setDay] = useState('');
  const [dated, setDated] = useState(false);
  const asked = useApi<ProfileView>(ask ? `/people/${ask}` : null).data;
  const [area, setArea] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [placeNote, setPlaceNote] = useState('');
  const [photos, setPhotos] = useState<Array<{ blob: Blob; url: string }>>([]);
  // Stays the same when "Send" is pressed again after a dropped connection, so the job is made once.
  const requestKey = useRef('');
  const near = useApi<WorkerNearView[]>(draft ? `/workers/nearby?lat=${spot?.lat ?? KIGALI.lat}&lng=${spot?.lng ?? KIGALI.lng}&radiusKm=${spot ? 5 : 15}&category=${draft.category}` : null);

  const locate = () => navigator.geolocation.getCurrentPosition((p) => { setSpot({ lat: p.coords.latitude, lng: p.coords.longitude }); setPlaceNote(''); }, () => setPlaceNote(t('noLocation')), { timeout: 15_000 });
  const voiceTitle = (c: CategoryId) => `${getCategory(c).label[locale]}: ${t('voiceNote').toLowerCase()}`;
  const read = () => run(async () => {
    const heard = await api<JobDraft>('POST', '/ai/draft-job', onlyVoice ? { category: spoken } : { text });
    if (onlyVoice) heard.title = voiceTitle(heard.category);
    const d = chosen && heard.category === 'other' ? { ...heard, category: chosen.id } : heard; // The words win over the link they came from.
    setDraft(d); setPrice(Math.round((d.priceMin + d.priceMax) / 1000) * 500); requestKey.current = crypto.randomUUID(); window.scrollTo(0, 0);
  });
  const addPhoto = (file: File | undefined) => { if (file) void shrinkPhoto(file).then((blob) => { if (blob) { setError(null); setPhotos((all) => [...all, { blob, url: URL.createObjectURL(blob) }]); } else setError('PHOTO_INVALID'); }); };
  const post = () => {
    if (!draft) return;
    if (!spot) { setPlaceNote(t('setPlace')); return; }
    void run(async () => {
      const j = await api<JobView>('POST', '/jobs', { category: draft.category, title: draft.title, description: text, suggestedPrice: price, urgency: dated ? 'flexible' : draft.urgency, ...(dated ? { startsAt: fromKigali(day) } : {}), ...(asked ? { askedWorkerId: asked.id } : {}), area, requestKey: requestKey.current, ...spot });
      let failed = false;
      for (const p of photos.slice(j.photos.length)) await api('POST', `/jobs/${j.id}/photos`, p.blob).catch(() => { failed = true; });
      let unheard = false;
      if (voice && !j.voice) await api('POST', `/jobs/${j.id}/voice`, voice).catch(() => { unheard = true; });
      router.push(`/app/jobs/${j.id}${failed || unheard ? `?${new URLSearchParams({ ...(failed ? { photo: 'failed' } : {}), ...(unheard ? { voice: 'failed' } : {}) })}` : ''}`);
    });
  };

  if (!draft) return (
    <form className="mx-auto grid max-w-xl gap-5" onSubmit={(e) => { e.preventDefault(); void read(); }}>
      <h1 className="text-4xl">{t('describe')}</h1>
      {asked && <Notice tone="info">{t('askingFor', { name: asked.name })}</Notice>}
      <label className="grid gap-2 font-medium">{t('ownWords')}<textarea className="field min-h-36" value={text} onChange={(e) => setText(e.target.value)} minLength={5} maxLength={500} placeholder={t('describeHint')} required={!voice} /></label>
      <section className="grid gap-3" aria-labelledby="say"><p id="say" className="font-medium">{t('orSayIt')}</p><VoiceRecorder value={voice} onChange={setVoice} /></section>
      {onlyVoice && <label className="grid gap-2 font-medium">{t('chooseKind')}<select className="field" value={spoken} onChange={(e) => setSpoken(e.target.value as CategoryId)} required><option value="" disabled>{t('kindOfWork')}</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label[locale]}</option>)}</select></label>}
      <ErrorNote code={error} /><button className="btn btn-main" disabled={busy}>{busy ? t('loading') : t('continue')}</button>
    </form>
  );
  return (
    <form className="mx-auto grid max-w-xl gap-6" onSubmit={(e) => { e.preventDefault(); post(); }}>
      <div><h1 className="text-4xl">{t(onlyVoice ? 'checkRequest' : 'understood')}</h1><p className="mt-2 text-slate">{t('canChange')}</p></div>
      {asked && <Notice tone="info">{t('askingFor', { name: asked.name })}</Notice>}
      {draft.safetyNote && <Notice>{t('safetyWarning')} <a href="tel:112" className="inline-block py-2 font-bold underline">{t('call112')}</a></Notice>}
      <label className="grid gap-2 font-medium">{t('title')}<input className="field" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} minLength={5} maxLength={80} required /></label>
      <label className="grid gap-2 font-medium">{t('ownWords')}<textarea className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} /></label>
      {voice && <VoicePlayer from={voice} seconds={blobSeconds(voice)} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">{t('kindOfWork')}<select className="field" value={draft.category} onChange={(e) => { const next = e.target.value as CategoryId; setDraft({ ...draft, category: next, title: draft.title === voiceTitle(draft.category) ? voiceTitle(next) : draft.title }); }}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label[locale]}</option>)}</select></label>
        <label className="grid gap-2 font-medium">{t('when')}<select className="field" value={dated ? 'day' : draft.urgency} onChange={(e) => { const v = e.target.value; setDated(v === 'day'); if (v !== 'day') setDraft({ ...draft, urgency: v as JobDraft['urgency'] }); }}>{(['now', 'today', 'flexible'] as const).map((u) => <option key={u} value={u}>{t(u)}</option>)}<option value="day">{t('chooseDay')}</option></select></label>
        {dated && <label className="grid gap-2 font-medium sm:col-start-2">{t('startTime')}<input className="field" type="datetime-local" value={day} min={toKigali(new Date(Date.now() + 2 * 3_600_000))} max={toKigali(new Date(Date.now() + (MAX_DAYS_AHEAD * 24 - 1) * 3_600_000))} onChange={(e) => setDay(e.target.value)} required /></label>}
      </div>
      <div className="grid gap-2"><p className="font-medium">{t('wouldPay')}</p><PriceStepper label={t('wouldPay')} value={price} onChange={setPrice} /><p className="text-sm text-slate">{t(draft.priceSource === 'finished_jobs' ? 'guideReal' : 'guide', { min: formatRwf(draft.priceMin), max: formatRwf(draft.priceMax) })}. {t('guideHint')}</p></div>
      <label className="grid gap-2 font-medium">{t('area')}<input className="field" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Kimironko" minLength={2} maxLength={80} required /></label>
      <fieldset className="grid gap-3"><legend className="mb-2 font-medium">{t('exactPlace')}</legend><MapPicker label={t('placeHint')} value={spot} onChange={(s) => { setSpot(s); setPlaceNote(''); }} /><button type="button" className="btn btn-line" onClick={locate}><Icon name="crosshair" />{t('useMyLocation')}</button><p className="text-sm text-slate">{t('placeHint')}</p>{near.data && <p className="text-sm font-medium">{near.data.length ? t('peopleNear', { n: near.data.length }) : t('noPeopleNear')}</p>}</fieldset>
      <fieldset className="grid gap-3"><legend className="mb-2 font-medium">{t('photos')} <span className="font-normal text-slate">({t('optional')})</span></legend>
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
        {photos.length > 0 && <ul className="flex flex-wrap gap-3">{photos.map((p, i) => <li key={p.url} className="grid gap-1"><img src={p.url} alt={`${t('photos')} ${i + 1}`} className="h-24 w-32 rounded-xl object-cover" /><button type="button" className="min-h-11 text-sm font-medium text-signal-ink" onClick={() => { URL.revokeObjectURL(p.url); setPhotos(photos.filter((x) => x !== p)); }}>{t('remove')}</button></li>)}</ul>}
        {photos.length < MAX_PHOTOS && <label className="btn btn-line focus-within:outline-3 focus-within:outline-moss"><Icon name="camera" />{t('addPhoto')}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ''; }} /></label>}
        <p className="text-sm text-slate">{t('photoHint')}</p></fieldset>
      {placeNote && <Notice>{placeNote}</Notice>}<ErrorNote code={error} />
      <button className="btn btn-main" disabled={busy}>{busy ? t('loading') : t('post')}</button>
    </form>
  );
}
