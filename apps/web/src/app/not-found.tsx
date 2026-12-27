import { t } from '@pointme/shared';
import Link from 'next/link';
import { pageLocale } from '@/lib/language';
export default async function NotFound() { const l = await pageLocale(); return <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-5 px-5"><h1 className="text-3xl">{t(l, 'error.NOT_FOUND')}</h1><Link className="btn btn-main" href="/">{t(l, 'home')}</Link><Link className="btn btn-line" href="/contact">{t(l, 'contactSupport')}</Link></main>; }
