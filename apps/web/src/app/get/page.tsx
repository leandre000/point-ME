import { t } from '@pointme/shared';
import Image from 'next/image';
import Link from 'next/link';
import { PeopleSay } from '@/components/rate';
import { DownloadButton, SitePage } from '@/components/site/frame';
import { site } from '@/components/site/text';
import { pageLocale } from '@/lib/language';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata() { const l = await pageLocale(); return pageMeta('/get', t(l, 'getApp'), site[l].getText); }
/** The app opens this page with ?plain=1, without the menu that leads to the plans (FR-46). */
export default async function Get({ searchParams }: { searchParams: Promise<{ plain?: string }> }) {
  const l = await pageLocale();
  const s = site[l];
  return (
    <SitePage l={l} plain={Boolean((await searchParams).plain)} title={s.getTitle}>
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3"><DownloadButton l={l} /><p className="text-quiet">{s.size}</p></div>
      <p className="mt-5 max-w-xl rounded-xl bg-info-soft px-4 py-3 font-medium text-info">{s.testBuild}</p>
      <div className="mt-16 grid gap-14 md:grid-cols-[1.4fr_1fr]">
        <section><h2 className="text-3xl">{s.installTitle}</h2><ol className="mt-5 grid list-decimal gap-4 pl-6 text-lg marker:font-display marker:font-bold">{s.install.map((x) => <li key={x} className="pl-2">{x}</li>)}</ol>
          <h2 className="mt-14 text-3xl">{s.iphone}</h2><p className="mt-4 max-w-lg text-lg text-quiet">{s.iphoneText}</p><Link href="/app" className="btn btn-line mt-6">{s.browser}</Link></section>
        <figure className="hidden justify-self-end text-center md:block"><Image src="/app/qr.svg" alt="" width={220} height={220} unoptimized /><figcaption className="mt-3 font-medium">{s.scan}</figcaption></figure>
      </div>
      <PeopleSay />
    </SitePage>
  );
}
