'use client';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import { Pim } from './ui';

/** The job is finished, taken or removed. Nothing the person did wrong, so it does not look like an error. */
export function JobGone() {
  const { t } = useT();
  const { me } = useMe();
  return <section className="card grid justify-items-center gap-4 py-10 text-center"><Pim /><h1 className="text-3xl">{t('jobGone')}</h1><p className="max-w-md text-quiet">{t('jobGoneHint')}</p><Link href={me.worker ? '/app/work' : '/app'} className="btn btn-main">{t(me.worker ? 'jobsNear' : 'yourJobs')}</Link></section>;
}
