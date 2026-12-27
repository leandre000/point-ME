'use client';
import { formatRwf, type JobView, type PersonView } from '@pointme/shared';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Empty, ErrorNote, Person, STATUS, useApi, Waiting } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Jobs() {
  const { t } = useT();
  const { me } = useMe();
  const { data, error, reload } = useApi<JobView[]>('/jobs/mine', 10_000);
  const saved = useApi<PersonView[]>('/me/saved');
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">{t('yourJobs')}</h1><div className="flex flex-wrap gap-3">{!me.worker && <Link href="/app/work/profile" className="btn btn-line">{t('offerHelp')}</Link>}<Link href="/app/new" className="btn btn-main">{t('needHelp')}</Link></div></div>
      <div className="mt-6 grid gap-3">
        {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
        <ul className="grid gap-3">{data?.map((j) => <li key={j.id} className="min-w-0"><Link href={`/app/jobs/${j.id}`} className="card flex items-center gap-4 transition-colors hover:border-accent"><Icon name={j.category} size={28} className="text-accent" /><div className="min-w-0 grow"><p className="line-clamp-2 text-lg font-semibold break-words">{j.title}</p><p className="text-sm text-quiet">{j.area}. {t(STATUS[j.status])}{j.status === 'open' && j.offerCount > 0 && `. ${t('offerCount', { n: j.offerCount })}`}</p></div><p className="shrink-0 font-display text-lg font-bold">{formatRwf(j.agreedPrice ?? j.suggestedPrice)}</p></Link></li>)}</ul>
        {data?.length === 0 && <Empty title={t('noJobsYet')}>{t('noJobsYetHint')}</Empty>}
      </div>
      {saved.data && saved.data.length > 0 && <section className="mt-12"><h2 className="text-2xl">{t('savedWorkers')}</h2><ul className="mt-4 grid gap-3 sm:grid-cols-2">{saved.data.map((p) => <li key={p.id} className="card flex min-w-0 flex-wrap items-center justify-between gap-3"><Person p={p} link /><Link href={`/app/new?ask=${p.id}`} className="btn btn-line">{t('askAgain', { name: p.name })}</Link></li>)}</ul></section>}
    </>
  );
}
