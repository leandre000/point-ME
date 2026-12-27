'use client';
import { useEffect } from 'react';
import { useT } from '@/lib/i18n';
import { tellProblem } from '@/lib/problem';

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  useEffect(() => { tellProblem(error); }, [error]);
  return <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-5 px-5"><h1 className="text-3xl">{t('error.UNKNOWN')}</h1><button className="btn btn-main" onClick={reset}>{t('retry')}</button><a className="btn btn-line" href="/contact">{t('contactSupport')}</a></main>;
}
