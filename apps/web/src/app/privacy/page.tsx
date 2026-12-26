import { t } from '@pointme/shared';
import { SitePage } from '@/components/site/frame';
import { pageLocale } from '@/lib/language';
import { sections } from './content';

export const generateMetadata = async () => ({ title: t(await pageLocale(), 'legalPrivacy') });
export default async function Page({ searchParams }: { searchParams: Promise<{ plain?: string }> }) {
  const l = await pageLocale();
  return (
    <SitePage l={l} plain={Boolean((await searchParams).plain)} title={t(l, 'legalPrivacy')}>
      <div className="max-w-2xl"><p className="mt-6 rounded-xl bg-signal-soft px-4 py-3 text-sm font-medium text-signal-ink">{t(l, 'legalDraft')}</p><div lang="en">{sections.map(([h, p]) => <section key={h} className="mt-10"><h2 className="text-2xl">{h}</h2><p className="mt-2 leading-relaxed text-slate">{p}</p></section>)}</div></div>
    </SitePage>
  );
}
