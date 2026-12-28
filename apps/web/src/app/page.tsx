import { CATEGORIES, getCategory, SUPPORT_EMAIL, t, type CategoryId, type IconName } from '@pointme/shared';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { PhoneShot, SiteFooter, SiteHeader } from '@/components/site/frame';
import { Hero } from '@/components/site/hero';
import { site } from '@/components/site/text';
import { SandboxBar } from '@/components/ui';
import { pageLocale } from '@/lib/language';
import { JsonLd, pageMeta, siteUrl } from '@/lib/seo';
import ask from '../../public/app/ask.png';

const FIRST: CategoryId[] = ['plumbing', 'electrical', 'cleaning', 'moving', 'hair'];
const SAFE: IconName[] = ['pin', 'idCard', 'shield'];

export const generateMetadata = () => pageMeta('/');
export default async function Home() {
  const l = await pageLocale();
  const s = site[l];
  // Facts from this site only. No ratings, because there are none to show yet.
  const facts = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': `${siteUrl}/#org`, name: 'PointMe', url: siteUrl, logo: `${siteUrl}/app/icon-512.png`, email: SUPPORT_EMAIL, areaServed: { '@type': 'City', name: 'Kigali' } },
    { '@type': 'WebSite', name: 'PointMe', url: siteUrl, inLanguage: l, publisher: { '@id': `${siteUrl}/#org` } },
    { '@type': 'Service', name: s.seoTitle, provider: { '@id': `${siteUrl}/#org` }, areaServed: { '@type': 'City', name: 'Kigali' }, hasOfferCatalog: { '@type': 'OfferCatalog', name: s.services, itemListElement: CATEGORIES.filter((c) => c.id !== 'other').map((c) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.label[l] } })) } },
  ] };
  return (
    <>
      <JsonLd data={facts} />
      <SandboxBar />
      <div className="overflow-hidden border-b border-on-bar/12 bg-bar text-on-bar">
        <SiteHeader l={l} />
        <Hero title={t(l, 'tagline')} lead={s.lead} label={s.search} button={s.go} common={s.common} services={FIRST.map((id) => [id, getCategory(id).label[l]])} />
      </div>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-10 px-5 py-14 md:grid-cols-[1.4fr_1fr] lg:py-20">
          <div><h2 className="text-4xl sm:text-5xl">{s.stepsTitle}</h2>
            <ol className="mt-8 grid gap-8">{s.steps.map(([title, text], i) => <li key={title} className="flex gap-5"><span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-hivis font-display text-lg font-bold text-pine-deep">{i + 1}</span><div><h3 className="text-2xl">{title}</h3><p className="mt-1 text-lg text-quiet">{text}</p></div></li>)}</ol></div>
          <PhoneShot src={ask} alt={s.screen} className="mx-auto max-w-[230px] md:max-w-[270px]" />
        </section>
        <section className="bg-background"><div className="mx-auto grid max-w-6xl gap-x-16 gap-y-14 px-5 py-14 md:grid-cols-2 lg:py-20">
          <div><h2 className="text-3xl sm:text-4xl">{s.safeTitle}</h2><ul className="mt-6 grid gap-5">{s.safe.map((text, i) => <li key={text} className="flex items-start gap-4 text-lg"><Icon name={SAFE[i]!} size={28} className="text-accent" /><span>{text}</span></li>)}</ul></div>
          <div><h2 className="text-3xl sm:text-4xl">{s.workTitle}</h2><p className="mt-6 text-lg text-quiet">{s.workText}</p><Link href="/app/work" className="btn btn-dark mt-7">{s.work}</Link></div>
        </div></section>
      </main>
      <SiteFooter l={l} />
    </>
  );
}
