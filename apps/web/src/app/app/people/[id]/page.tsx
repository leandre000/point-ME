'use client';
import { getCategory, type ProfileView } from '@pointme/shared';
import { use } from 'react';
import { ErrorNote, Person, useApi, Waiting } from '@/components/ui';
import { useT } from '@/lib/i18n';

export default function Profile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, locale, date } = useT();
  const { data: p, error, reload } = useApi<ProfileView>(`/people/${id}`);
  if (!p) return <Waiting error={error} retry={reload} />;
  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <ErrorNote code={error} />
      <section className="card grid gap-4"><h1 className="sr-only">{p.name}</h1><Person p={p} />{p.headline && <p className="font-display text-2xl font-bold">{p.headline}</p>}<p className="text-slate">{t('jobsDone', { n: p.jobsCompleted })}{p.idVerified && `. ${t('idCheckedHint')}`}</p>{p.skills.length > 0 && <ul className="flex flex-wrap gap-2">{p.skills.map((s) => <li key={s} className="tag">{getCategory(s).label[locale]}</li>)}</ul>}</section>
      <section><h2 className="text-2xl">{t('reviews')}</h2>{p.reviews.length === 0 && <p className="mt-2 text-slate">{t('noReviews')}</p>}<ul className="mt-3 grid gap-3">{p.reviews.map((r) => <li key={r.id} className="card"><p className="font-semibold">{t('starsOf', { n: r.stars })} <span className="font-normal text-slate">{date(r.createdAt)}</span></p>{r.comment && <p className="mt-1 break-words">{r.comment}</p>}</li>)}</ul></section>
    </div>
  );
}
