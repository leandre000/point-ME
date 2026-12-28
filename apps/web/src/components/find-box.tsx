import { useEffect, useId, useState } from 'react';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

/** The one search box, in the bar. It finds services and people, in any of our languages. */
export function FindBox({ path, onSearch }: { /** Of the page below. The words stay while its results are there. */ path: string; onSearch: (words: string) => void }) {
  const { t } = useT();
  const id = useId();
  const [q, setQ] = useState('');
  useEffect(() => { setQ(path === '/app/find' ? new URLSearchParams(location.search).get('q') ?? '' : ''); }, [path]);
  return (
    <form method="post" role="search" className="relative" onSubmit={(e) => { e.preventDefault(); onSearch(q.trim()); }}>
      <label htmlFor={id} className="sr-only">{t('findTitle')}</label>
      <input id={id} type="search" enterKeyHint="search" className="min-h-11 w-full rounded-full border border-edge bg-surface pr-12 pl-4 text-ink text-ellipsis placeholder:text-quiet" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('findShort')} minLength={2} maxLength={60} required />
      <button className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-full text-ink" aria-label={t('search')}><Icon name="search" size={22} /></button>
    </form>
  );
}
