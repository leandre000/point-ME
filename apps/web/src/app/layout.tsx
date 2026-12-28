import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './globals.css';
import { ProblemWatch } from '@/components/problem-watch';
import { LanguageProvider } from '@/lib/i18n';
import { pageLocale } from '@/lib/language';
import { lookCss, pageTheme } from '@/lib/look';
import { textsUrl } from '@/lib/texts';
import { ThemeProvider } from '@/lib/theme';
import { themes } from '@pointme/shared';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'PointMe: find a good worker near you', template: '%s | PointMe' },
  description: 'Find someone near you in Kigali for any everyday job. Agree the price together. Workers keep everything they earn.',
  openGraph: { siteName: 'PointMe', type: 'website', images: ['/share/en.png'] },
};
export const generateViewport = async (): Promise<Viewport> => ({ themeColor: themes[await pageTheme()].bar });
export default async function RootLayout({ children }: { children: React.ReactNode }) { const [locale, theme] = await Promise.all([pageLocale(), pageTheme()]); return <html lang={locale} data-theme={theme}><head><script async src={textsUrl(locale)} /><style dangerouslySetInnerHTML={{ __html: lookCss }} /></head><body><ProblemWatch /><ThemeProvider initial={theme}><LanguageProvider initial={locale}>{children}</LanguageProvider></ThemeProvider></body></html>; }
