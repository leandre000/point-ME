'use client';
import { RATE_LOW, type AppRatingView, type PublicRatingsView } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

export function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { t } = useT();
  return <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <label key={n} className={`grid size-12 cursor-pointer place-items-center rounded-full focus-within:outline-3 focus-within:outline-accent ${n <= value ? 'text-accent' : 'text-quiet hover:text-accent'}`}><input type="radio" name="stars" className="sr-only" aria-label={t('starsOf', { n })} checked={value === n} onChange={() => onChange(n)} /><Icon name={n <= value ? 'starFill' : 'star'} size={36} /></label>)}</div>;
}

/** Stars for PointMe itself, with the way to support first for somebody who is not happy. */
export function RateForm({ now, onLater }: { now: AppRatingView['mine']; onLater?: () => void }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [v, setV] = useState(now ?? { stars: 0, comment: '', share: false });
  const [done, setDone] = useState(false);
  const note = useRef<HTMLDivElement>(null);
  useEffect(() => { if (done) note.current?.focus(); }, [done]);
  if (done) return (
    <div ref={note} tabIndex={-1} role="status" className="card grid gap-4 outline-none"><p className="text-xl font-semibold">{t('rateThanks')}</p>
      {v.stars <= RATE_LOW && <><p>{t('rateLow')}</p><Link href="/contact" className="btn btn-main justify-self-start">{t('contactSupport')}</Link></>}
      <button type="button" className="btn btn-line justify-self-start" onClick={() => setDone(false)}>{t('change')}</button></div>
  );
  return (
    <form method="post" className="card grid gap-5" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('PUT', '/me/rating', { ...v, share: v.share && Boolean(v.comment.trim()) }); setDone(true); }); }}>
      <fieldset><legend className="mb-3 text-xl font-semibold">{t('rateAsk')}</legend><Stars value={v.stars} onChange={(stars) => setV({ ...v, stars })} /></fieldset>
      {v.stars > 0 && <><label className="grid gap-2 font-medium"><span>{t('comment')} <span className="font-normal text-quiet">({t('optional')})</span></span><textarea className="field" value={v.comment} onChange={(e) => setV({ ...v, comment: e.target.value })} maxLength={500} /></label>
        {v.comment.trim() && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-6 shrink-0" checked={v.share} onChange={(e) => setV({ ...v, share: e.target.checked })} />{t('rateShare')}</label>}</>}
      <ErrorNote code={error} />
      <div className="flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy || !v.stars}>{t(now ? 'save' : 'send')}</button>{onLater && <button type="button" className="btn btn-line" onClick={onLater}>{t('notNow')}</button>}</div>
    </form>
  );
}

/** Asked on the first page only, after a finished job. The server says when, at most once in 60 days. */
export function AskRating() {
  const [ask, setAsk] = useState(false);
  useEffect(() => { let here = true; api<{ ask: boolean }>('POST', '/me/rating/ask', {}, { quiet: true }).then((x) => { if (here) setAsk(x.ask); }).catch(() => undefined); return () => { here = false; }; }, []);
  return ask ? <div className="mt-6"><RateForm now={null} onLater={() => setAsk(false)} /></div> : null;
}

/** Real comments only, each with the person's permission, beside the average of everybody. Nothing is shown before there is one. */
export function PeopleSay() {
  const { t } = useT();
  const [all, setAll] = useState<PublicRatingsView | null>(null);
  useEffect(() => { api<PublicRatingsView>('GET', '/public/ratings', undefined, { quiet: true }).then(setAll).catch(() => undefined); }, []);
  if (!all?.comments.length) return null;
  return (
    <section className="mt-16"><h2 className="text-3xl">{t('ratePublic')}</h2><p className="mt-2 text-quiet">{t('ratePublicAll', { n: all.average, m: all.count })}</p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2">{all.comments.map((r) => <li key={r.id} className="card grid content-start gap-2"><p className="flex items-center gap-2 font-semibold"><Icon name="starFill" size={18} className="text-accent" />{t('starsOf', { n: r.stars })}</p><p className="break-words">{r.comment}</p><p className="text-sm text-quiet">{r.name}</p></li>)}</ul></section>
  );
}
