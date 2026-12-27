'use client';
import { CATEGORIES, getCategory, GROUPS, searchServices, type Category, type CategoryId } from '@pointme/shared';
import { useId, useState } from 'react';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

/** Every service, with a search that reads all three languages. `needs` marks the ones staff check first, for workers. */
export function ServicePicker({ chosen, onPick, max = 1, needs = false }: { chosen: readonly CategoryId[]; onPick: (id: CategoryId) => void; max?: number; needs?: boolean }) {
  const { t, locale } = useT();
  const id = useId();
  const [query, setQuery] = useState('');
  const found = searchServices(query);
  const chips = (list: readonly Category[]) => (
    <ul className="flex flex-wrap gap-2">{list.map((c) => {
      const on = chosen.includes(c.id);
      return <li key={c.id}><button type="button" aria-pressed={on} disabled={!on && max > 1 && chosen.length >= max} onClick={() => onPick(c.id)} className={`inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-left font-medium disabled:opacity-50 ${on ? 'border-action bg-action text-on-action' : 'border-edge bg-surface hover:border-accent'}`}><Icon name={on ? 'check' : c.id} size={20} className={on ? '' : 'text-accent'} />{c.label[locale]}{needs && c.needs !== 'open' && <><Icon name="idCard" size={18} className={on ? '' : 'text-quiet'} /><span className="sr-only">({t(c.needs === 'licence' ? 'needsLicence' : 'needsId')})</span></>}</button></li>;
    })}</ul>
  );
  return (
    <div className="grid gap-4">
      <div className="relative"><label htmlFor={id} className="sr-only">{t('findService')}</label><Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-quiet" /><input id={id} type="search" className="field pl-12" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (found[0]) onPick(found[0].id); } }} placeholder={t('findService')} autoComplete="off" /></div>
      <div role="status">{query.trim() && !found.length && <p className="mb-3 text-quiet">{t('noService', { other: getCategory('other').label[locale] })}</p>}</div>
      {query.trim() ? chips(found.length ? found.slice(0, 8) : [getCategory('other')]) : <>
        <div className="grid gap-2"><p className="text-sm font-medium text-quiet">{t('commonServices')}</p>{chips(CATEGORIES.filter((c) => c.common))}</div>
        <div className="divide-y divide-line border-y border-line">{GROUPS.map((g) => {
          const list = CATEGORIES.filter((c) => c.group === g.id); const picked = list.filter((c) => chosen.includes(c.id)).length;
          return <details key={g.id} className="group"><summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-2 font-medium [&::-webkit-details-marker]:hidden"><span>{g.label[locale]}{picked > 0 && <span className="ml-2 text-accent">({picked})</span>}</span><Icon name="caret" size={18} className="text-quiet transition-transform group-open:rotate-90" /></summary><div className="pb-4">{chips(list)}</div></details>;
        })}</div></>}
    </div>
  );
}

/** Shows the chosen service, and the whole list only when someone wants another. */
export function ServiceField({ value, onChange }: { value: CategoryId; onChange: (id: CategoryId) => void }) {
  const { t, locale } = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-3" role="group" aria-label={t('kindOfWork')}><p className="font-medium">{t('kindOfWork')}</p>
      <div className="flex min-h-13 items-center justify-between gap-3 rounded-xl border border-edge bg-surface px-4"><span className="flex items-center gap-3 font-medium"><Icon name={getCategory(value).id} className="text-accent" />{getCategory(value).label[locale]}</span><button type="button" className="min-h-11 cursor-pointer font-medium underline" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'close' : 'change')}</button></div>
      {open && <ServicePicker chosen={[value]} onPick={(id) => { onChange(id); setOpen(false); }} />}
    </div>
  );
}
