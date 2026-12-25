import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'PointMe: good hands, close by', template: '%s | PointMe' },
  description: 'Find a nearby plumber, electrician or cleaner in Kigali. Agree the price together. Workers keep everything they earn.',
  openGraph: { title: 'PointMe', description: 'Good hands, close by.', type: 'website' },
};
export const viewport: Viewport = { themeColor: '#0B3B2E' };
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
