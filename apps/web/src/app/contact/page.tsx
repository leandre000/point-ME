import { t } from '@pointme/shared';
import { SitePage } from '@/components/site/frame';
import { ContactForm } from '@/components/support/form';
import { pageLocale } from '@/lib/language';
import { pageMeta } from '@/lib/seo';

export const generateMetadata = async () => pageMeta('/contact', t(await pageLocale(), 'contactSupport'));
export default async function Contact() {
  const l = await pageLocale();
  return <SitePage l={l} title={t(l, 'contactSupport')}><p className="mt-5 max-w-xl text-lg text-quiet">{t(l, 'contactLead')}</p><ContactForm /></SitePage>;
}
