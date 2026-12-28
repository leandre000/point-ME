import { useId, useState } from 'react';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

/** One box for services and people, in any of the three languages. */
export function FindBox({ start = '', onSearch }: { start?: string; onSearch: (words: string) => void }) {
  const { t } = useT();
  const id = useId();
  const [q, setQ] = useState(start);
  return (
    <form method="post" role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onSearch(q.trim()); }}>
      <label htmlFor={id} className="sr-only">{t('findTitle')}</label>
      <input id={id} type="search" className="field min-w-0 grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('findHint')} minLength={2} maxLength={60} required />
      <button className="btn btn-dark shrink-0 px-4" aria-label={t('search')}><Icon name="search" /></button>
    </form>
  );
}
