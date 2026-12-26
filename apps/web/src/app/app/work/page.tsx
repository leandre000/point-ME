'use client';
import { formatRwf, getCategory, mayOffer, momentText, nextLevel, type JobView, type MeView } from '@pointme/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icon';
import { OfferForm } from '@/components/offer-form';
import { Empty, ErrorNote, levelKey, Notice, PhotoStrip, useAction, useApi, Waiting } from '@/components/ui';
import { VoicePlayer } from '@/components/voice';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

function Progress({ me }: { me: MeView & { worker: NonNullable<MeView['worker']> } }) {
  const { t } = useT();
  const next = nextLevel(me.worker.trustLevel);
  const name = next && t(levelKey(next.level));
  return (
    <section className="card grid gap-4 sm:grid-cols-2">
      <div><p className="text-sm text-slate">{t('thisWeek')}</p><p className="font-display text-3xl font-bold">{formatRwf(me.week.earned)}</p><p className="text-sm text-slate">{t('jobsDone', { n: me.week.jobs })}</p></div>
      <div className="grid content-start gap-2"><p className="font-semibold">{t(levelKey(me.worker.trustLevel))}</p>
        {next && <><p className="text-sm text-slate">{t('nextLevel', { level: name! })}. {t('levelProgress', { n: me.worker.jobsCompleted, goal: next.jobs })}. {t('levelNeeds', { rating: next.rating })}</p><progress className="h-2 w-full accent-moss" value={me.worker.jobsCompleted} max={next.jobs} aria-label={t('nextLevel', { level: name! })} /></>}
        <p className="text-sm text-slate">{t('daysOff')}</p></div>
    </section>
  );
}

export default function Work() {
  const router = useRouter();
  const { t, locale, date } = useT();
  const { me, setMe } = useMe();
  const w = me.worker;
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState('');
  const [skipped, setSkipped] = useState<string[]>([]);
  const feed = useApi<JobView[]>(w?.isAvailable ? `/jobs/nearby?lat=${w.lat}&lng=${w.lng}&radiusKm=${w.radiusKm}` : null, 10_000);
  useEffect(() => { if (!w) router.replace('/app/work/profile'); }, [w, router]);
  if (!w) return null;
  const jobs = feed.data?.filter((j) => !skipped.includes(j.id));
  const toggle = () => run(async () => setMe(await api<MeView>('PUT', '/me/worker', { headline: w.headline, skills: w.skills, lat: w.lat, lng: w.lng, radiusKm: w.radiusKm, isAvailable: !w.isAvailable })));
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-4xl">{t('jobsNear')}</h1><div className="flex flex-wrap gap-3"><button role="switch" aria-checked={w.isAvailable} className="btn btn-line" disabled={busy} onClick={() => void toggle()}><span aria-hidden="true" className={`size-3 rounded-full ${w.isAvailable ? 'bg-moss' : 'bg-slate'}`} />{t(w.isAvailable ? 'available' : 'unavailable')}</button><Link className="btn btn-line" href="/app/work/profile">{t('editWorker')}</Link></div></div>
      <ErrorNote code={error} />
      {w.skills.some((s) => !mayOffer(s, w)) && <Notice tone="info">{t('idNeeded')} {w.skills.filter((s) => !mayOffer(s, w)).map((s) => getCategory(s).label[locale]).join(', ')}.</Notice>}
      {me.needsPlan ? <Notice tone="info">{t('error.PLAN_REQUIRED')} <Link href="/plan" className="inline-block py-2 font-bold underline">{t('planNeeded')}</Link></Notice> : <p className="text-sm text-slate">{me.plan ? t('planActive', { date: date(me.plan.endsAt) }) : t('freeLeft', { n: me.freeJobsLeft })}</p>}
      {w.isAvailable && !jobs && <Waiting error={feed.error} retry={feed.reload} />}
      {jobs && <ErrorNote code={feed.error} />}
      <ul className="grid gap-4">{jobs?.map((j) => { const mine = j.offers[0]; return (
        <li key={j.id} className="card grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div>{j.askedForMe && <p className="tag mb-2 bg-hivis-soft text-pine-deep">{t('askedYou')}</p>}<p className="flex items-center gap-2 text-sm text-slate"><Icon name={j.category} size={20} className="text-moss" />{getCategory(j.category).label[locale]}. {j.area}{j.distanceKm !== null && `, ${t('kmAway', { km: j.distanceKm })}`}</p><h2 className="mt-1 text-2xl"><Link href={`/app/jobs/${j.id}`} className="hover:underline">{j.title}</Link></h2><p className="mt-1 text-sm font-semibold">{j.startsAt ? t('startsOn', { when: momentText(locale, j.startsAt) }) : t(j.urgency === 'now' ? 'neededNow' : j.urgency === 'today' ? 'neededToday' : 'flexible')}</p></div><p className="font-display text-3xl font-bold">{formatRwf(j.suggestedPrice)}</p></div>
          {j.description && j.description !== j.title && <p className="text-slate">{j.description}</p>}{j.voice && <VoicePlayer key={j.voice.id} from={`/api/jobs/${j.id}/voice`} seconds={j.voice.seconds} />}<PhotoStrip jobId={j.id} photos={j.photos} />
          {mine && <Notice tone="info">{t('offerSent')} {formatRwf(mine.price)}</Notice>}
          {open === j.id ? <OfferForm job={j} onClose={() => setOpen('')} onSent={() => { setOpen(''); void feed.reload(); }} />
            : <div className="flex flex-wrap gap-3">{!(me.needsPlan && !mine) && <button className={`btn grow ${mine ? 'btn-line' : 'btn-dark'}`} onClick={() => setOpen(j.id)}>{mine ? t('updateOffer') : t('sendOffer')}</button>}{!mine && <button className="btn btn-line" onClick={() => setSkipped([...skipped, j.id])}>{t('skip')}</button>}</div>}
        </li>); })}</ul>
      {jobs?.length === 0 && <Empty title={t('noJobs')}>{t('noJobsHint')}</Empty>}
      <Progress me={{ ...me, worker: w }} />
    </div>
  );
}
