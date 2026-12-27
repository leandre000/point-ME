'use client';
import { getCategory, hoursText, monthText, SPOKEN_NAMES, type ProfileView } from '@pointme/shared';
import Link from 'next/link';
import { use } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, Notice, Person, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Profile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, locale, date } = useT();
  const { me } = useMe();
  const { busy, error: actError, run } = useAction();
  const { data: p, setData, error, reload } = useApi<ProfileView>(`/people/${id}`);
  if (!p) return <Waiting error={error} retry={reload} />;
  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <ErrorNote code={error ?? actError} />
      <section className="card grid gap-4"><h1 className="sr-only">{p.name}</h1><Person p={p} />{p.headline && <p className="font-display text-2xl font-bold">{p.headline}</p>}<p className="text-quiet">{t('jobsDone', { n: p.jobsCompleted })}. {t('memberSince', { when: monthText(locale, p.memberSince) })}{p.idVerified && `. ${t('idCheckedHint')}`}</p>{p.skills.length > 0 && <ul className="flex flex-wrap gap-2">{p.skills.map((s) => <li key={s} className="tag">{getCategory(s).label[locale]}</li>)}</ul>}{p.licences.length > 0 && <p className="flex items-center gap-2 font-medium text-accent"><Icon name="idCard" size={20} />{t('licenceSeen', { list: p.licences.map((s) => getCategory(s).label[locale]).join(', ') })}</p>}
        {(p.area || (p.languages ?? []).length > 0 || p.hours) && <dl className="grid gap-2 text-quiet [&_dt]:sr-only">{p.area && <><dt>{t('area')}</dt><dd className="flex items-center gap-2"><Icon name="pin" size={18} />{p.area}</dd></>}{(p.languages ?? []).length > 0 && <><dt>{t('spoken')}</dt><dd className="flex items-center gap-2"><Icon name="language" size={18} />{t('speaks', { list: p.languages.map((x) => SPOKEN_NAMES[x]).join(', ') })}</dd></>}{p.hours && <><dt>{t('workingHours')}</dt><dd className="flex items-center gap-2"><Icon name="clock" size={18} />{hoursText(locale, p.hours)}</dd></>}</dl>}
        {p.blocked && <Notice tone="info">{t('blockedNote')}</Notice>}
        {p.isWorker && p.id !== me.id && !p.blocked && <div className="flex flex-wrap gap-3"><Link href={`/app/new?ask=${p.id}`} className="btn btn-main">{t('askAgain', { name: p.name })}</Link><button className="btn btn-line" aria-pressed={p.saved} disabled={busy} onClick={() => void run(async () => { await api(p.saved ? 'DELETE' : 'PUT', `/me/saved/${p.id}`); setData({ ...p, saved: !p.saved }); })}><Icon name={p.saved ? 'heartFill' : 'heart'} className={p.saved ? 'text-urgent' : ''} />{t(p.saved ? 'savedWorker' : 'saveWorker')}</button></div>}</section>
      {(p.done ?? []).length > 0 && <section><h2 className="text-2xl">{t('pastWork')}</h2><ul className="mt-3 grid gap-2 sm:grid-cols-2">{p.done.map((d) => <li key={d.category} className="card flex items-center gap-3"><Icon name={d.category} size={26} className="text-accent" /><span className="grow font-medium">{getCategory(d.category).label[locale]}</span><span className="text-sm text-quiet">{t('jobsDone', { n: d.jobs })}</span></li>)}</ul></section>}
      <section><h2 className="text-2xl">{t('reviews')}</h2>{p.reviews.length === 0 && <p className="mt-2 text-quiet">{t('noReviews')}</p>}<ul className="mt-3 grid gap-3">{p.reviews.map((r) => <li key={r.id} className="card"><p className="font-semibold">{t('starsOf', { n: r.stars })} <span className="font-normal text-quiet">{date(r.createdAt)}</span></p>{r.comment && <p className="mt-1 break-words">{r.comment}</p>}</li>)}</ul></section>
      {p.id !== me.id && <button className="btn btn-line justify-self-start" disabled={busy} onClick={() => { if (p.blocked || confirm(t('confirmBlock', { name: p.name }))) void run(async () => { await api(p.blocked ? 'DELETE' : 'PUT', `/me/blocked/${p.id}`); setData({ ...p, blocked: !p.blocked, saved: p.blocked && p.saved }); }); }}>{t(p.blocked ? 'unblock' : 'block', { name: p.name })}</button>}
    </div>
  );
}
