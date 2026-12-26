'use client';
import { searchServices } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icon';
import { useT } from '@/lib/i18n';

/** Works before any script loads: the form opens the job page with the words already written. */
export function ServiceSearch({ label, button }: { label: string; button: string }) {
  const { locale } = useT();
  const [query, setQuery] = useState('');
  const found = searchServices(query).slice(0, 4);
  return (
    <form action="/app/new" method="get" className="mt-8 max-w-lg" role="search">
      <div className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 text-ink focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-hivis">
        <Icon name="search" size={20} className="text-slate" />
        <input name="text" aria-label={label} placeholder={label} value={query} onChange={(e) => setQuery(e.target.value)} maxLength={120} autoComplete="off" enterKeyHint="go" className="min-h-12 min-w-0 grow bg-transparent text-ellipsis outline-none placeholder:text-slate" />
        <button className="btn btn-dark px-5">{button}</button>
      </div>
      {found.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{found.map((c) => <li key={c.id}><Link href={`/app/new?kind=${c.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 px-4 font-medium hover:bg-white/10"><Icon name={c.id} size={18} />{c.label[locale]}</Link></li>)}</ul>}
    </form>
  );
}
