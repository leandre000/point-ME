'use client';
import { barText, EARNING_PERIODS, firstStep, formatRwf, levelSteps, nextLevel, type EarningPeriod, type EarningsView, type LevelStep, type MeView, type MessageKey } from '@pointme/shared';
import Link from 'next/link';
import { useState, type PointerEvent } from 'react';
import { Icon } from '@/components/icon';
import { levelKey, Pim, useApi, Waiting } from '@/components/ui';
import { useT } from '@/lib/i18n';

type Worker = NonNullable<MeView['worker']>;
const NAME: Record<EarningPeriod, MessageKey> = { week: 'days7', month: 'days30', all: 'allTime' };
const LONG: Record<EarningPeriod, MessageKey> = { week: 'thisWeek', month: 'last30', all: 'allTimeLong' };

/** One bar for each day. Touching or pointing at one names it; the list below holds the same numbers. */
function Bars({ data }: { data: EarningsView }) {
  const { t, locale } = useT();
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(...data.bars.map((b) => b.earned), 1);
  const name = (i: number) => barText(locale, data.bars[i]!.from, data.period);
  const pick = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(data.bars.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * data.bars.length)))); };
  return (
    <figure className="grid gap-1">
      <div role="img" aria-label={`${t('earned')}: ${data.bars.flatMap((b, i) => b.earned ? `${name(i)} ${formatRwf(b.earned)}` : []).join(', ')}`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} className="flex h-20 touch-pan-y items-end gap-0.5 border-b border-edge">
        {data.bars.map((b, i) => <span key={b.from} className="flex h-full flex-1 items-end justify-center"><span style={{ height: b.earned ? `${Math.max(6, (b.earned / most) * 100)}%` : 0 }} className={`w-full max-w-6 rounded-t ${at === null || at === i ? 'bg-accent' : 'bg-accent/50'}`} /></span>)}
      </div>
      <figcaption className="flex justify-between text-sm text-quiet" aria-hidden="true">{at === null ? <><span>{name(0)}</span><span>{name(data.bars.length - 1)}</span></> : <span className="text-ink">{name(at)}: {formatRwf(data.bars[at]!.earned)}</span>}</figcaption>
    </figure>
  );
}

function Earned() {
  const { t, date } = useT();
  const [period, setPeriod] = useState<EarningPeriod>('week');
  const [open, setOpen] = useState(false);
  const { data, error, reload } = useApi<EarningsView>(`/me/earnings?period=${period}`);
  const shown = data?.period === period ? data : null;
  return (
    <section className="card grid content-start gap-4" aria-labelledby="earned">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="earned" className="text-xl">{t('earned')}</h2>
        <div role="group" aria-label={t('period')} className="flex rounded-full border border-line bg-background p-1">{EARNING_PERIODS.map((p) => <button key={p} type="button" aria-pressed={p === period} onClick={() => setPeriod(p)} className={`min-h-11 cursor-pointer rounded-full px-3 text-sm font-semibold ${p === period ? 'bg-action text-on-action' : 'hover:bg-tint'}`}>{t(NAME[p])}</button>)}</div></div>
      {!shown ? <Waiting error={error} retry={reload} /> : <>
        <div><p className="font-display text-4xl font-bold">{formatRwf(shown.earned)}</p><p className="text-sm text-quiet">{t(LONG[period])}. {t('paidDirect')}</p></div>
        {shown.earned > 0 && <Bars data={shown} />}
        {shown.jobs === 0 ? <p className="text-quiet">{t('noneFinished')}</p> : <>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-left font-semibold">{t('finishedJobs', { n: shown.jobs })}<Icon name="caret" size={18} className={open ? '-rotate-90' : 'rotate-90'} /></button>
          {open && <ul className="grid divide-y divide-line border-t border-line">{shown.list.map((j) => <li key={j.id}><Link href={`/app/jobs/${j.id}`} className="flex min-h-14 items-center gap-3 py-2 hover:underline"><Icon name={j.category} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{j.title}</span><span className="text-sm text-quiet">{date(j.finishedAt)}</span></span><span className="font-semibold">{formatRwf(j.price)}</span></Link></li>)}</ul>}
        </>}
      </>}
    </section>
  );
}

const HowLevels = () => { const { t } = useT(); return <details className="text-sm text-quiet"><summary className="min-h-11 cursor-pointer content-center font-medium text-accent">{t('howLevels')}</summary><p>{t('howLevelsText')}</p><p className="mt-2">{t('daysOff')}</p></details>; };

function Level({ me, w }: { me: MeView; w: Worker }) {
  const { t } = useT();
  const next = nextLevel(w.trustLevel);
  const say = (s: LevelStep) => s.kind === 'jobs' ? t('stepJobs', { n: s.have, goal: s.goal }) : s.kind === 'id' ? t('stepId') : t('stepRating', { rating: s.goal });
  const go = { jobs: '/app/work#jobs', id: '/app/verify', rating: `/app/people/${me.id}` };
  return (
    <section className="card grid content-start gap-4" aria-labelledby="level">
      <h2 id="level" className="text-xl">{t('yourLevel')}</h2>
      <div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-main text-on-main"><Icon name="starFill" /></span><div><p className="font-display text-2xl font-bold">{t(levelKey(w.trustLevel))}</p><p className="text-sm text-quiet">{next ? t('nextLevel', { level: t(levelKey(next.level)) }) : t('topLevel')}</p></div></div>
      {next && <ul className="grid gap-2">{levelSteps(w).map((s) => <li key={s.kind}>{s.done
        ? <p className="flex min-h-12 items-center gap-3 px-3"><Icon name="check" className="text-accent" />{say(s)}<span className="sr-only">: {t('stepDone')}</span></p>
        : <Link href={go[s.kind]} className="flex min-h-12 items-center gap-3 rounded-xl border border-edge px-3 font-medium hover:bg-tint"><span className="size-6 shrink-0 rounded-full border-2 border-edge" aria-hidden="true" /><span className="flex-1">{say(s)}</span><Icon name="caret" size={18} className="text-quiet" /></Link>}</li>)}</ul>}
      <HowLevels />
    </section>
  );
}

/** Before the first finished job there is nothing to count, so this shows one thing to do. */
function Start({ w, turnOn }: { w: Worker; turnOn: () => void }) {
  const { t } = useT();
  const step = firstStep(w);
  const text: MessageKey = ({ available: 'startAvailable', photo: 'startPhoto', id: 'startId', jobs: 'startJobs' } as const)[step];
  return (
    <section className="card grid justify-items-center gap-3 text-center" aria-labelledby="start"><Pim mood="happy" /><h2 id="start" className="text-2xl">{t('startTitle')}</h2><p className="max-w-sm text-quiet">{t(text)}</p>
      {step === 'available' ? <button type="button" className="btn btn-main" onClick={turnOn}>{t('goAvailable')}</button> : <Link className="btn btn-main" href={{ photo: '/app/account/profile', id: '/app/verify', jobs: '#jobs' }[step]}>{t(({ photo: 'addPhoto', id: 'goId', jobs: 'jobsNear' } as const)[step])}</Link>}
      <HowLevels />
    </section>
  );
}

export function WorkProgress({ me, turnOn, narrow }: { me: MeView; turnOn: () => void; /** One card under the other, in a side column. */ narrow?: boolean }) {
  if (!me.worker) return null;
  return me.worker.jobsCompleted === 0 ? <Start w={me.worker} turnOn={turnOn} /> : <div className={`grid gap-5 ${narrow ? '' : 'md:grid-cols-2'}`}><Earned /><Level me={me} w={me.worker} /></div>;
}
