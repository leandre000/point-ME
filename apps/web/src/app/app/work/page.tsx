'use client';
import { formatRwf, getCategory, momentText, nearestArea, toCheck, type JobView, type MeView } from '@pointme/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icon';
import { IdNotice } from '@/components/id-notice';
import { ListOrMap, NearMap, type Around } from '@/components/near-map';
import { OfferForm } from '@/components/offer-form';
import { Empty, ErrorNote, Notice, PhotoStrip, useAction, useApi, Waiting } from '@/components/ui';
import { WorkProgress } from '@/components/progress';
import { SaveJob } from '@/components/save-job';
import { VoicePlayer } from '@/components/voice';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import { useWide } from '@/lib/wide';

export default function Work() {
  const router = useRouter();
  const { t, locale, date } = useT();
  const { me, setMe } = useMe();
  const w = me.worker;
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState('');
  const [skipped, setSkipped] = useState<string[]>([]);
  const wide = useWide();
  const [service, setService] = useState('');
  const [km, setKm] = useState('');
  const [when, setWhen] = useState('');
  const [kept, setKept] = useState(false);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [around, setAround] = useState<Around | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [noMap, setNoMap] = useState(false);
  const failMap = useCallback(() => { setNoMap(true); setView('list'); }, []);
  const narrowed = Boolean(service || km || when);
  const clear = () => { setService(''); setKm(''); setWhen(''); };
  const feed = useApi<JobView[]>(!w ? null : kept ? '/me/saved-jobs' : w.isAvailable ? `/jobs/nearby?${new URLSearchParams({ lat: String((around ?? w).lat), lng: String((around ?? w).lng), radiusKm: around ? String(around.km) : km || String(w.radiusKm), ...(service ? { category: service } : {}), ...(when ? { when } : {}) })}` : null, 10_000);
  useEffect(() => { if (!w) router.replace('/app/work/profile'); }, [w, router]);
  const seen = useMemo(() => feed.data?.filter((j) => !skipped.includes(j.id)), [feed.data, skipped]);
  const pins = useMemo(() => (seen ?? []).map((j) => ({ id: j.id, lat: j.lat, lng: j.lng, icon: j.category, label: `${j.title}, ${formatRwf(j.suggestedPrice)}` })), [seen]);
  if (!w) return null;
  const onMap = view === 'map' && !kept;
  // The job behind the chosen pin is the first card under the map.
  const jobs = onMap && chosen ? seen?.toSorted((a, b) => Number(b.id === chosen) - Number(a.id === chosen)) : seen;
  const place = around && nearestArea(around);
  const toggle = () => run(async () => setMe(await api<MeView>('PUT', '/me/worker', { headline: w.headline, skills: w.skills, lat: w.lat, lng: w.lng, radiusKm: w.radiusKm, isAvailable: !w.isAvailable })));
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-4xl">{t('jobsNear')}</h1><div className="flex flex-wrap gap-3"><button role="switch" aria-checked={w.isAvailable} className="btn btn-line" disabled={busy} onClick={() => void toggle()}><span aria-hidden="true" className={`size-3 rounded-full ${w.isAvailable ? 'bg-accent' : 'bg-quiet'}`} />{t(w.isAvailable ? 'available' : 'unavailable')}</button><Link className="btn btn-line" href="/app/work/profile">{t('editWorker')}</Link></div></div>
      <ErrorNote code={error} />
      {!wide && <IdNotice services={toCheck(w)} idSeen={w.idVerified} />}
      {me.needsPlan ? <Notice tone="info">{t('error.PLAN_REQUIRED')} <Link href="/plan" className="inline-block py-2 font-bold underline">{t('planNeeded')}</Link></Notice> : <p className="text-sm text-quiet">{me.plan ? t('planActive', { date: date(me.plan.endsAt) }) : t('freeLeft', { n: me.freeJobsLeft })}</p>}
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
        <Choice label={t('filterService')} value={service} onChange={setService} options={[['', t('allServices')], ...w.skills.map((s) => [s, getCategory(s).label[locale]] as const)]} off={kept} />
        <Choice label={t('filterDistance')} value={km} onChange={setKm} off={kept || Boolean(around)} options={[['', t('anyDistance')], ...[1, 3, 5, 10].filter((n) => n < w.radiusKm).map((n) => [String(n), t('upToKm', { km: n })] as const)]} />
        <Choice label={t('filterTime')} value={when} onChange={setWhen} options={[['', t('anyTime')], ['now', t('now')], ['today', t('today')], ['flexible', t('flexible')]]} off={kept} />
        <button type="button" aria-pressed={kept} className={`btn px-3 ${kept ? 'btn-dark' : 'btn-line'}`} onClick={() => setKept(!kept)}><Icon name={kept ? 'heartFill' : 'heart'} />{t('savedJobs')}</button></div>
      {w.isAvailable && !kept && <div className="flex flex-wrap items-center gap-3"><ListOrMap value={view} onChange={(v) => { setNoMap(false); setView(v); }} />{around && <><p role="status" className="font-medium">{place ? t('aroundPlace', { area: place }) : t('aroundMap')}</p>{!onMap && <button type="button" className="btn btn-line" onClick={() => setAround(null)}>{t('backToMe')}</button>}</>}</div>}
      {noMap && <Notice tone="info">{t('mapFailed')}</Notice>}
      {onMap && w.isAvailable && <NearMap pins={pins} chosen={chosen} onChoose={setChosen} me={w} meLabel={t('yourPlace')} onArea={setAround} onFail={failMap} />}
      {(w.isAvailable || kept) && !jobs && <Waiting error={feed.error} retry={feed.reload} />}
      {jobs && <ErrorNote code={feed.error} />}
      <ul id="jobs" className="grid scroll-mt-28 gap-4">{jobs?.map((j) => { const mine = j.offers[0]; return (
        <li key={j.id} aria-current={onMap && j.id === chosen ? 'true' : undefined} className={`card grid gap-4 ${onMap && j.id === chosen ? 'border-accent ring-2 ring-accent' : ''}`}>
          <div className="flex flex-wrap items-start justify-between gap-3"><div>{j.askedForMe && <p className="tag mb-2 bg-tint text-ink">{t('askedYou')}</p>}<p className="flex items-center gap-2 text-sm text-quiet"><Icon name={j.category} size={20} className="text-accent" />{getCategory(j.category).label[locale]}. {j.area}{j.distanceKm !== null && `, ${t('kmAway', { km: j.distanceKm })}`}</p><h2 className="mt-1 text-2xl"><Link href={`/app/jobs/${j.id}`} className="hover:underline">{j.title}</Link></h2><p className="mt-1 text-sm font-semibold">{j.startsAt ? t('startsOn', { when: momentText(locale, j.startsAt) }) : t(j.urgency === 'now' ? 'neededNow' : j.urgency === 'today' ? 'neededToday' : 'flexible')}</p></div><p className="font-display text-3xl font-bold">{formatRwf(j.suggestedPrice)}</p></div>
          {j.description && j.description !== j.title && <p className="text-quiet">{j.description}</p>}{j.voice && <VoicePlayer key={j.voice.id} from={`/api/jobs/${j.id}/voice`} seconds={j.voice.seconds} />}<PhotoStrip jobId={j.id} photos={j.photos} />
          {mine && <Notice tone="info">{t('offerSent')} {formatRwf(mine.price)}</Notice>}
          {open === j.id ? <OfferForm job={j} onClose={() => setOpen('')} onSent={() => { setOpen(''); void feed.reload(); }} />
            : <div className="flex flex-wrap gap-3">{!(me.needsPlan && !mine) && <button className={`btn grow ${mine ? 'btn-line' : 'btn-dark'}`} onClick={() => setOpen(j.id)}>{mine ? t('updateOffer') : t('sendOffer')}</button>}{!mine && <button className="btn btn-line" onClick={() => setSkipped([...skipped, j.id])}>{t('skip')}</button>}<SaveJob key={`${j.id}${j.saved}`} job={j} onChange={() => void feed.reload()} /></div>}
        </li>); })}</ul>
      {jobs?.length === 0 && (kept ? <p className="text-quiet">{t('noSavedJobs')}</p> : narrowed ? <div className="grid justify-items-start gap-3" role="status"><p>{t('noJobsFilter')}</p><button type="button" className="btn btn-line" onClick={clear}>{t('clearFilters')}</button></div> : <Empty title={t('noJobs')}>{t('noJobsHint')}</Empty>)}
      {!wide && <WorkProgress me={me} turnOn={() => void toggle()} />}
    </div>
  );
}

function Choice({ label, value, options, onChange, off }: { label: string; value: string; options: ReadonlyArray<readonly [string, string]>; onChange: (v: string) => void; off: boolean }) {
  return <label className="grid min-w-0 gap-1 text-sm font-medium">{label}<select className="field min-w-0 text-base" value={value} onChange={(e) => onChange(e.target.value)} disabled={off}>{options.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>;
}
