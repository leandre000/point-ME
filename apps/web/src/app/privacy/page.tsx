import type { Metadata } from 'next';
import { SitePage } from '@/components/site/frame';
import { pageLocale } from '@/lib/language';
import { sections } from './content';

export const metadata: Metadata = { title: 'Privacy notice' };
export default async function Page({ searchParams }: { searchParams: Promise<{ plain?: string }> }) {
  return (
    <SitePage l={await pageLocale()} plain={Boolean((await searchParams).plain)} title="Privacy notice">
      <div lang="en" className="max-w-2xl"><p className="mt-6 rounded-xl bg-signal-soft px-4 py-3 text-sm font-medium text-signal-ink">Draft. A Rwandan lawyer must review this before launch.</p>{sections.map(([h, p]) => <section key={h} className="mt-10"><h2 className="text-2xl">{h}</h2><p className="mt-2 leading-relaxed text-slate">{p}</p></section>)}</div>
    </SitePage>
  );
}
