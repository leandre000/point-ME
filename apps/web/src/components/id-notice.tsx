import { getCategory, type CategoryId } from '@pointme/shared';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { Notice } from './ui';

/** Names the services that wait for a check, and leads to where to go. */
export function IdNotice({ services, idSeen, newTab }: { services: CategoryId[]; idSeen: boolean; /** Beside a form, so nothing typed is lost. */ newTab?: boolean }) {
  const { t, locale } = useT();
  return services.length ? <Notice tone="info">{t(idSeen ? 'licenceNeededFor' : 'idNeededFor', { services: services.map((s) => getCategory(s).label[locale]).join(', ') })} <Link href="/app/verify" target={newTab ? "_blank" : undefined} className="inline-block py-2 font-bold underline">{t('getVerified')}</Link></Notice> : null;
}
