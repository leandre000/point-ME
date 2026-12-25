import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui';
import { sections } from './content';

export const metadata: Metadata = { title: 'Privacy notice' };
export default function Page() { return <main className="mx-auto max-w-2xl px-5 py-10"><Link href="/"><Logo /></Link><h1 className="mt-10 text-4xl">Privacy notice</h1><p className="mt-3 rounded-xl bg-signal-soft px-4 py-3 text-sm font-medium text-signal-ink">Draft. A Rwandan lawyer must review this before launch.</p>{sections.map(([h, p]) => <section key={h} className="mt-8"><h2 className="text-2xl">{h}</h2><p className="mt-2 leading-relaxed text-slate">{p}</p></section>)}</main>; }
