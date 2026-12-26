import { CATEGORIES, formatRwf, getCategory, PLANS, SUPPORT_EMAIL, t } from '@pointme/shared';
import { say, topic } from '@pointme/shared/help';
import { HelpButton } from '@/components/help/button';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { DownloadButton, SiteFooter, SiteHeader } from '@/components/site/frame';
import { PhoneShot, Steps } from '@/components/site/motion';
import { ServiceSearch } from '@/components/site/service-search';
import { Streets } from '@/components/site/streets';
import { site } from '@/components/site/text';
import { SandboxBar } from '@/components/ui';
import { pageLocale } from '@/lib/language';
import { pageMeta } from '@/lib/seo';
import ask from '../../public/app/ask.png';
import choose from '../../public/app/choose.png';
import matched from '../../public/app/matched.png';
import work from '../../public/app/work.png';

export const generateMetadata = () => pageMeta('/');
export default async function Home() {
  const l = await pageLocale();
  const s = site[l];
  const faq = ['price', 'address', 'day', 'start', 'plan'].map((id) => topic(id)!).map((x) => [say(l, x.q), say(l, x.a)] as const);
  const url = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  // Facts from this page only. No ratings, because there are none to show yet.
  const facts = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': `${url}/#org`, name: 'PointMe', url, logo: `${url}/app/icon-512.png`, email: SUPPORT_EMAIL, areaServed: { '@type': 'City', name: 'Kigali' } },
    { '@type': 'WebSite', name: 'PointMe', url, inLanguage: l, publisher: { '@id': `${url}/#org` } },
    { '@type': 'Service', name: s.seoTitle, provider: { '@id': `${url}/#org` }, areaServed: { '@type': 'City', name: 'Kigali' }, hasOfferCatalog: { '@type': 'OfferCatalog', name: s.services, itemListElement: CATEGORIES.filter((c) => c.id !== 'other').map((c) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.label[l] } })) } },
    { '@type': 'FAQPage', inLanguage: l, mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(facts).replaceAll('<', '\\u003c') }} />
      <SandboxBar />
      <div className="overflow-hidden bg-pine text-white">
        <SiteHeader l={l} dark />
        <section className="relative mx-auto max-w-6xl px-5 pt-10 lg:pt-4">
          <div className="lg:max-w-[580px] lg:py-20">
            <h1 className="text-5xl leading-[0.98] sm:text-7xl xl:text-8xl">{t(l, 'tagline')}</h1>
            <p className="mt-7 max-w-lg text-lg text-white/85 sm:text-xl">{s.lead}</p>
            <ServiceSearch label={s.search} button={s.go} />
            <div className="mt-6 flex flex-wrap gap-3"><Link href="/app/new" className="btn btn-main">{s.post}</Link><Link href="/get" className="btn border border-white/40 hover:bg-white/10">{t(l, 'getApp')}</Link></div>
          </div>
          <div className="-mx-10 mt-6 -mb-16 sm:mx-auto sm:max-w-lg lg:absolute lg:-top-4 lg:-right-20 lg:m-0 lg:w-[600px] lg:max-w-none"><Streets /></div>
        </section>
      </div>
      <main>
        <section className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
          <h2 className="text-4xl sm:text-5xl">{s.ask}</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-2 md:grid-cols-3 lg:grid-cols-4">{[...CATEGORIES.filter((c) => c.common), getCategory('other')].map((c) => <li key={c.id}><Link href={`/app/new?kind=${c.id}`} className="group flex min-h-16 items-center gap-3 font-semibold sm:text-lg"><Icon name={c.id} size={32} className="text-moss" /><span className="underline decoration-transparent underline-offset-4 group-hover:decoration-moss">{c.label[l]}</span></Link></li>)}</ul>
        </section>
        <section id="how" className="scroll-mt-6 bg-mist py-16 lg:py-20"><div className="mx-auto max-w-6xl px-5"><h2 className="text-4xl sm:text-5xl">{s.stepsTitle}</h2><div className="mt-10"><Steps steps={s.steps} shots={[ask, choose, matched]} alts={s.screens} /></div></div></section>
        <section className="mx-auto max-w-6xl px-5 py-16 lg:py-20"><h2 className="text-4xl sm:text-5xl">{s.safeTitle}</h2><ul className="mt-10 grid gap-10 md:grid-cols-3">{s.safe.map(([icon, title, text]) => <li key={title}><Icon name={icon} size={34} className="text-moss" /><h3 className="mt-4 text-xl">{title}</h3><p className="mt-2 text-slate">{text}</p></li>)}</ul></section>
        <section id="workers" className="scroll-mt-6 overflow-hidden bg-pine text-white"><div className="mx-auto grid max-w-6xl items-center gap-x-12 px-5 lg:grid-cols-[1.3fr_1fr]">
          <div className="py-16 lg:py-20"><h2 className="text-5xl sm:text-6xl">{s.workersTitle}</h2><p className="mt-6 max-w-md text-lg text-white/85">{s.workersText}</p>
            <dl className="mt-10 flex flex-wrap gap-x-12 gap-y-6">{Object.values(PLANS).map((p) => <div key={p.id}><dt className="text-white/75">{t(l, p.id)}</dt><dd className="mt-1 font-display text-4xl font-bold whitespace-nowrap">{formatRwf(p.priceRwf)}</dd></div>)}</dl>
            <div className="mt-10 flex flex-wrap gap-3"><Link href="/app/work" className="btn btn-main">{s.startEarning}</Link><Link href="/plan" className="btn border border-white/40 hover:bg-white/10">{s.plans}</Link></div></div>
          <PhoneShot src={work} alt="" className="mx-auto -mb-64 max-w-[277px] lg:mt-20 lg:-mb-40" />
        </div></section>
        <section className="mx-auto grid max-w-6xl gap-x-12 gap-y-6 px-5 py-16 lg:grid-cols-[1fr_1.6fr] lg:py-20"><div><h2 className="text-4xl sm:text-5xl">{s.faqTitle}</h2><Link href="/help" className="mt-4 inline-block py-2 font-medium underline underline-offset-4">{s.faqAll}</Link><HelpButton className="btn btn-line mt-4 flex w-fit" /></div><div className="divide-y divide-line border-y border-line">{faq.map(([q, a]) => <details key={q} className="group"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-2 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<Icon name="caret" className="text-slate transition-transform duration-200 group-open:rotate-90" /></summary><p className="max-w-2xl pb-5 text-slate">{a}</p></details>)}</div></section>
        <section className="bg-hivis text-pine-deep"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-10 px-5 py-14"><div><h2 className="text-4xl sm:text-5xl">{s.getTitle}</h2><p className="mt-4 text-lg">{s.getText}</p><div className="mt-8 flex flex-wrap items-center gap-3"><DownloadButton l={l} className="btn-dark" /><Link href="/get" className="btn hover:bg-black/5">{s.installTitle}</Link></div></div>
          <figure className="hidden text-center md:block"><Image src="/app/qr.svg" alt="" width={168} height={168} unoptimized /><figcaption className="mt-3 font-medium">{s.scan}</figcaption></figure></div></section>
      </main>
      <SiteFooter l={l} />
    </>
  );
}
