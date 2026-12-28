'use client';
import { getCategory, KIGALI, type SearchView } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FindBox } from '@/components/find-box';
import { Icon } from '@/components/icon';
import { ErrorNote, Person, useApi, Waiting } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Find() {
  const { t, locale } = useT();
  const { me } = useMe();
  const [q, setQ] = useState('');
  useEffect(() => { setQ(new URLSearchParams(location.search).get('q')?.trim() ?? ''); }, []);
  const at = me.worker ?? KIGALI;
  const { data, error, reload } = useApi<SearchView>(q.length > 1 ? `/search?${new URLSearchParams({ q, lat: String(at.lat), lng: String(at.lng) })}` : null);
  const search = (words: string) => { setQ(words); history.replaceState(null, '', `/app/find?${new URLSearchParams({ q: words })}`); };
  return (
    <div className="grid gap-6"><h1 className="text-4xl">{t('findTitle')}</h1><FindBox key={q} start={q} onSearch={search} />
      {q.length > 1 && (data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />)}
      <div role="status">{data && !data.services.length && !data.workers.length && <div className="grid justify-items-start gap-4"><p>{t('findNone')}</p><Link href="/app/new" className="btn btn-main">{t('needHelp')}</Link></div>}</div>
      {data && data.services.length > 0 && <section className="grid gap-3"><h2 className="text-2xl">{t('pfServices')}</h2><ul className="grid gap-2">{data.services.map((id) => <li key={id}><Link href={`/app/new?kind=${id}`} className="card flex min-h-14 items-center gap-4 py-3 font-semibold transition-colors hover:border-accent"><Icon name={id} className="shrink-0 text-accent" /><span className="grow">{t('postFor', { service: getCategory(id).label[locale] })}</span><Icon name="caret" size={18} className="shrink-0 text-quiet" /></Link></li>)}</ul></section>}
      {data && (data.services.length > 0 || data.workers.length > 0) && <section className="grid gap-3"><h2 className="text-2xl">{t('findWorkers')}</h2>
        {data.workers.length ? <ul className="grid gap-3">{data.workers.map((p) => <li key={p.id} className="card grid gap-2"><Person p={p} link /><p className="text-sm text-quiet">{p.skills.map((s) => getCategory(s).label[locale]).join(', ')}</p></li>)}</ul> : <p className="text-quiet">{t('findNobody')}</p>}</section>}
    </div>
  );
}
