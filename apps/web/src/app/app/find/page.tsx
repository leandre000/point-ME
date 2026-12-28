'use client';
import { getCategory, KIGALI, type SearchView } from '@pointme/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useMemo, useState } from 'react';
import { AccountTitle } from '@/components/back';
import { Icon } from '@/components/icon';
import { ListOrMap, NearMap, type Around } from '@/components/near-map';
import { ErrorNote, Notice, Person, useApi, Waiting } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Find() { return <Suspense><Results /></Suspense>; }
/** The search box is in the bar. This page follows the words in the address. */
function Results() {
  const { t, locale } = useT();
  const { me } = useMe();
  const q = useSearchParams().get('q')?.trim() ?? '';
  const home = me.worker ?? KIGALI;
  const [around, setAround] = useState<Around | null>(null);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [chosen, setChosen] = useState<string | null>(null);
  const [noMap, setNoMap] = useState(false);
  const failMap = useCallback(() => { setNoMap(true); setView('list'); }, []);
  const at = around ?? home;
  const { data, error, reload } = useApi<SearchView>(q.length > 1 ? `/search?${new URLSearchParams({ q, lat: String(at.lat), lng: String(at.lng) })}` : null);
  const found = data?.workers;
  const pins = useMemo(() => (found ?? []).map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, icon: p.skills[0] ?? ('userFill' as const), label: p.name })), [found]);
  const people = view === 'map' && chosen ? found?.toSorted((a, b) => Number(b.id === chosen) - Number(a.id === chosen)) : found;
  return (
    <div className="grid gap-6"><div><AccountTitle title="findTitle" up={['/app', 'home']} />{q.length > 1 ? null : <p className="mt-2 text-quiet">{t('findHint')}</p>}</div>
      {q.length > 1 && (data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />)}
      <div role="status">{data && !data.services.length && !data.workers.length && <div className="grid justify-items-start gap-4"><p>{t('findNone')}</p><Link href="/app/new" className="btn btn-main">{t('needHelp')}</Link></div>}</div>
      {data && data.services.length > 0 && <section className="grid gap-3"><h2 className="text-2xl">{t('pfServices')}</h2><ul className="grid gap-2">{data.services.map((id) => <li key={id}><Link href={`/app/new?kind=${id}`} className="card flex min-h-14 items-center gap-4 py-3 font-semibold transition-colors hover:border-accent"><Icon name={id} className="shrink-0 text-accent" /><span className="grow">{t('postFor', { service: getCategory(id).label[locale] })}</span><Icon name="caret" size={18} className="shrink-0 text-quiet" /></Link></li>)}</ul></section>}
      {data && (data.services.length > 0 || data.workers.length > 0 || around) && <section className="grid gap-3"><h2 className="text-2xl">{t('findWorkers')}</h2>
        <div className="flex flex-wrap items-center gap-3"><ListOrMap value={view} onChange={(v) => { setNoMap(false); setView(v); }} />{around && view === 'list' && <button type="button" className="btn btn-line" onClick={() => setAround(null)}>{t('backToMe')}</button>}</div>
        {noMap && <Notice tone="info">{t('mapFailed')}</Notice>}
        {view === 'map' && <NearMap pins={pins} chosen={chosen} onChoose={setChosen} me={home} meLabel={t(me.worker ? 'yourPlace' : 'cityCentre')} onArea={setAround} onFail={failMap} />}
        {people?.length ? <ul className="grid gap-3">{people.map((p) => <li key={p.id} aria-current={view === 'map' && p.id === chosen ? 'true' : undefined} className={`card grid gap-2 ${view === 'map' && p.id === chosen ? 'border-accent ring-2 ring-accent' : ''}`}><Person p={p} link /><p className="text-sm text-quiet">{p.skills.map((s) => getCategory(s).label[locale]).join(', ')}</p></li>)}</ul> : <p className="text-quiet">{t('findNobody')}</p>}</section>}
    </div>
  );
}
