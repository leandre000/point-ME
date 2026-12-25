'use client';
import { formatRwf, type JobView } from '@pointme/shared';
import Link from 'next/link';
import { Empty, ErrorNote, STATUS, useApi, Waiting } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Jobs() {
  const { t } = useT();
  const { me } = useMe();
  const { data, error, reload } = useApi<JobView[]>('/jobs/mine', 10_000);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">{t('yourJobs')}</h1><div className="flex flex-wrap gap-3">{!me.worker && <Link href="/app/work/profile" className="btn btn-line">{t('offerHelp')}</Link>}<Link href="/app/new" className="btn btn-main">{t('needHelp')}</Link></div></div>
      <div className="mt-6 grid gap-3">
        {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
        <ul className="grid gap-3">{data?.map((j) => <li key={j.id}><Link href={`/app/jobs/${j.id}`} className="card flex items-center justify-between gap-4 transition hover:border-moss"><div className="min-w-0"><p className="truncate text-lg font-semibold">{j.title}</p><p className="text-sm text-slate">{j.area}. {t(STATUS[j.status])}{j.status === 'open' && j.offerCount > 0 && `. ${t('offerCount', { n: j.offerCount })}`}</p></div><p className="shrink-0 font-display text-lg font-bold">{formatRwf(j.agreedPrice ?? j.suggestedPrice)}</p></Link></li>)}</ul>
        {data?.length === 0 && <Empty title={t('noJobsYet')}>{t('noJobsYetHint')}</Empty>}
      </div>
    </>
  );
}
