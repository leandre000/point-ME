import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './globals.css';
import { ProblemWatch } from '@/components/problem-watch';
import { LanguageProvider } from '@/lib/i18n';
import { pageLocale } from '@/lib/language';
import { lookCss } from '@/lib/look';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'PointMe: find a good worker near you', template: '%s | PointMe' },
  description: 'Find someone near you in Kigali for any everyday job. Agree the price together. Workers keep everything they earn.',
  openGraph: { siteName: 'PointMe', type: 'website', images: ['/share/en.png'] },
};
export const viewport: Viewport = { themeColor: '#0B3B2E' };
export default async function RootLayout({ children }: { children: React.ReactNode }) { const locale = await pageLocale(); return <html lang={locale}><head><style dangerouslySetInnerHTML={{ __html: await lookCss() }} /></head><body><ProblemWatch /><LanguageProvider initial={locale}>{children}</LanguageProvider></body></html>; }
