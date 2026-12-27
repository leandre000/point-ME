'use client';
import { useT } from '@/lib/i18n';
export default function ErrorPage({ reset }: { reset: () => void }) { const { t } = useT(); return <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-5 px-5"><h1 className="text-3xl">{t('error.UNKNOWN')}</h1><button className="btn btn-main" onClick={reset}>{t('retry')}</button><a className="btn btn-line" href="/contact">{t('contactSupport')}</a></main>; }
