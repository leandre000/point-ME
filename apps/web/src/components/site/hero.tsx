'use client';
import { searchServices, type CategoryId } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icon';
import { useT } from '@/lib/i18n';

/** One question and one pin. The pin shows the work being typed or touched. Everything is on the page before any script loads, and the form and links work without one. */
export function Hero({ title, lead, label, button, common, services }: { title: string; lead: string; label: string; button: string; common: string; services: Array<[CategoryId, string]> }) {
  const { locale } = useT();
  const [query, setQuery] = useState('');
  const [touched, setTouched] = useState<CategoryId | null>(null);
  const found = query.trim() ? searchServices(query).filter((c) => c.id !== 'other').slice(0, 5) : [];
  const shown: Array<[CategoryId, string]> = found.length ? found.map((c) => [c.id, c.label[locale]]) : services;
  const icon = touched ?? found[0]?.id ?? services[0]![0];
  return (
    <section className="mx-auto max-w-6xl px-5 pt-2 pb-10 lg:grid lg:min-h-[560px] lg:grid-cols-[1.7fr_1fr] lg:items-center lg:gap-12 lg:py-14">
      <svg viewBox="0 0 200 266" aria-hidden="true" className="mb-4 w-18 sm:w-32 lg:order-last lg:mb-0 lg:w-[340px] lg:justify-self-center">
        <path d="M100 262C84 232 14 186 14 100a86 86 0 1 1 172 0c0 86-70 132-86 162Z" className="fill-hivis" /><circle cx="100" cy="100" r="62" fill="#fff" />
        <g key={icon} className="pin-icon text-pine-deep"><svg x="58" y="58" width="84" height="84"><Icon name={icon} size={84} /></svg></g>
      </svg>
      <div>
        <h1 className="text-[2.6rem] leading-none sm:text-6xl">{title}</h1>
        <p className="mt-4 text-lg text-bar-quiet sm:text-xl">{lead}</p>
        <form action="/app/new" method="get" role="search" className="mt-6 max-w-xl">
          <div className="flex items-center gap-2 rounded-full border border-edge bg-surface p-1.5 pl-5 text-ink focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-bar-mark sm:p-2 sm:pl-6">
            <Icon name="search" className="text-quiet max-sm:hidden" />
            <input name="text" aria-label={label} placeholder={label} value={query} onChange={(e) => { setQuery(e.target.value); setTouched(null); }} maxLength={120} autoComplete="off" enterKeyHint="go" className="min-h-12 min-w-0 grow bg-transparent text-lg text-ellipsis outline-none placeholder:text-quiet max-sm:placeholder:text-base sm:min-h-14" />
            <button className="btn btn-dark px-5 sm:min-h-14 sm:px-8">{button}</button>
          </div>
          <ul aria-label={common} className="mt-6 flex flex-wrap gap-x-1 gap-y-4 sm:gap-x-3">{shown.map(([id, name]) => (
            <li key={id} className="w-[30%] sm:w-24"><Link href={`/app/new?kind=${id}`} onPointerEnter={() => setTouched(id)} onPointerDown={() => setTouched(id)} onFocus={() => setTouched(id)} className="group flex flex-col items-center gap-2 text-center text-sm leading-tight font-medium">
              <span className="grid size-14 place-items-center rounded-2xl bg-on-bar/8 transition-colors duration-150 group-hover:bg-on-bar/15"><Icon name={id} size={28} /></span>{name}
            </Link></li>))}</ul>
        </form>
      </div>
    </section>
  );
}
