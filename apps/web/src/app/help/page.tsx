import { SUPPORT_EMAIL, t } from '@pointme/shared';
import { say, TOPICS } from '@pointme/shared/help';
import Link from 'next/link';
import { HelpButton } from '@/components/help/button';
import { HelpTopics } from '@/components/help/topics';
import { Icon } from '@/components/icon';
import { SitePage } from '@/components/site/frame';
import { pageLocale } from '@/lib/language';
import { JsonLd, pageMeta } from '@/lib/seo';
import { help } from './content';

export const generateMetadata = async () => pageMeta('/help', t(await pageLocale(), 'help'));
export default async function Help() {
  const l = await pageLocale();
  const h = help[l];
  return (
    <SitePage l={l} title={h.title}>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: l, mainEntity: TOPICS.map((x) => ({ '@type': 'Question', name: say(l, x.q), acceptedAnswer: { '@type': 'Answer', text: say(l, x.a) } })) }} />
      <div className="mt-14 grid gap-16 lg:grid-cols-[1fr_300px]">
        <HelpTopics l={l} />
        <aside className="grid content-start gap-8"><HelpButton className="btn btn-main justify-self-start" /><div><p className="font-semibold">{h.contact}</p><Link href="/contact" className="btn btn-line mt-3">{t(l, 'contactSupport')}</Link><br /><a className="mt-1 inline-block py-2 break-all text-accent underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div><div><p className="font-semibold">{h.danger}</p><a href="tel:112" className="btn mt-3 bg-urgent text-surface"><Icon name="phone" />{t(l, 'call112')}</a></div></aside>
      </div>
    </SitePage>
  );
}
