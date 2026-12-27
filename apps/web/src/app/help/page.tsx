import { SUPPORT_EMAIL, t } from '@pointme/shared';
import { GROUP_LABEL, say, TOPICS, type HelpGroup } from '@pointme/shared/help';
import { HelpButton } from '@/components/help/button';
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
        <div className="grid gap-14">{(Object.keys(GROUP_LABEL) as HelpGroup[]).map((g) => <section key={g}><h2 className="text-3xl">{say(l, GROUP_LABEL[g])}</h2><div className="mt-4 divide-y divide-line">{TOPICS.filter((x) => x.group === g).map((x) => <details key={x.id} className="group py-1"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">{say(l, x.q)}<Icon name="caret" className="text-quiet transition-transform duration-200 group-open:rotate-90" /></summary><p className="max-w-2xl pb-5 text-quiet">{say(l, x.a)}</p></details>)}</div></section>)}</div>
        <aside className="grid content-start gap-8"><HelpButton className="btn btn-main justify-self-start" /><div><p className="font-semibold">{h.contact}</p><a className="mt-1 inline-block py-2 break-all text-accent underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div><div><p className="font-semibold">{h.danger}</p><a href="tel:112" className="btn mt-3 bg-urgent text-surface"><Icon name="phone" />{t(l, 'call112')}</a></div></aside>
      </div>
    </SitePage>
  );
}
