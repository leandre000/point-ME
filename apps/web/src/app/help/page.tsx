import { SUPPORT_EMAIL, t } from '@pointme/shared';
import type { Metadata } from 'next';
import { Icon } from '@/components/icon';
import { SitePage } from '@/components/site/frame';
import { pageLocale } from '@/lib/language';
import { help } from './content';

export async function generateMetadata(): Promise<Metadata> { return { title: t(await pageLocale(), 'help') }; }
export default async function Help() {
  const l = await pageLocale();
  const h = help[l];
  return (
    <SitePage l={l} title={h.title}>
      <div className="mt-14 grid gap-16 lg:grid-cols-[1fr_300px]">
        <div className="grid gap-14">{h.groups.map(([title, items]) => <section key={title}><h2 className="text-3xl">{title}</h2><div className="mt-4 divide-y divide-line">{items.map(([q, a]) => <details key={q} className="group py-1"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<Icon name="caret" className="text-slate transition-transform duration-200 group-open:rotate-90" /></summary><p className="max-w-2xl pb-5 text-slate">{a}</p></details>)}</div></section>)}</div>
        <aside className="grid content-start gap-8"><div><p className="font-semibold">{h.contact}</p><a className="mt-1 inline-block py-2 break-all text-moss underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div><div><p className="font-semibold">{h.danger}</p><a href="tel:112" className="btn mt-3 bg-signal-ink text-white"><Icon name="phone" />{t(l, 'call112')}</a></div></aside>
      </div>
    </SitePage>
  );
}
