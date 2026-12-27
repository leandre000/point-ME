import 'server-only';
import { LOCALES } from '@pointme/shared';
import type { Metadata } from 'next';
import { site } from '@/components/site/text';
import { pageLocale } from './language';

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
export const JsonLd = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', '\\u003c') }} />;

const OG = { en: 'en_RW', rw: 'rw_RW', fr: 'fr_RW' } as const;

/** Title, description, share image and language links of a public page, in the visitor's language. */
export async function pageMeta(path: string, title?: string, description?: string): Promise<Metadata> {
  const l = await pageLocale();
  const words = description ?? site[l].seo;
  const name = title ?? site[l].seoTitle;
  return {
    title: title ?? { absolute: name }, description: words,
    alternates: { canonical: path, languages: { ...Object.fromEntries(LOCALES.map((x) => [x, `${path}?lang=${x}`])), 'x-default': path } },
    openGraph: { title: name, description: words, type: 'website', siteName: 'PointMe', locale: OG[l], url: `${path}?lang=${l}`, images: [{ url: `/share/${l}.png`, width: 1200, height: 630, alt: site[l].seoTitle }] },
    twitter: { card: 'summary_large_image' },
  };
}
