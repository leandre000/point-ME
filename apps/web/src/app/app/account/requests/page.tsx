'use client';
import { REQUEST_FILTERS, REQUEST_FILTER_LABEL, requestLabel, requestsShown, ticketName, TOPIC_LABEL, type RequestFilter, type RequestRow } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { AccountTitle } from '@/components/back';
import { Icon } from '@/components/icon';
import { Empty, ErrorNote, useApi, Waiting } from '@/components/ui';
import { useT } from '@/lib/i18n';

/** Only what tells one request from another. The messages open on the page of the request. */
export default function Requests() {
  const { t, date } = useT();
  const { data, error, reload } = useApi<RequestRow[]>('/support/requests', 60_000);
  const [show, setShow] = useState<RequestFilter>('all');
  const [q, setQ] = useState('');
  const rows = requestsShown(data ?? [], show, q);
  return (
    <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="myRequests" />
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {data?.length === 0 && <Empty title={t('myRequests')}>{t('noRequests')}</Empty>}
      {data && data.length > 0 && <>
        <label className="grid gap-2 font-medium">{t('requestFind')}<input className="field" type="search" inputMode="numeric" placeholder="PM-0042" value={q} onChange={(e) => setQ(e.target.value)} maxLength={12} /></label>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('requestShow')}>{REQUEST_FILTERS.map((x) => <button key={x} type="button" aria-pressed={x === show} onClick={() => setShow(x)} className={`btn ${x === show ? 'btn-dark' : 'btn-line'}`}>{t(REQUEST_FILTER_LABEL[x])}</button>)}</div>
        <p role="status" className={rows.length ? 'sr-only' : 'text-quiet'}>{rows.length ? t('requestCount', { n: rows.length }) : t('requestNone')}</p>
        <ul className="grid gap-3">{rows.map((x) => <li key={x.id}><Link href={`/app/account/requests/${x.number}`} className="card flex items-center gap-3 hover:border-accent">
          <span className="grid min-w-0 grow gap-1"><span className="flex flex-wrap items-baseline gap-x-3"><span className="font-display text-lg font-bold">{ticketName(x.number)}</span><span className="break-words">{t(TOPIC_LABEL[x.topic])}</span></span>
            <span className="text-sm text-quiet">{t(requestLabel(x))}, {date(x.createdAt)}</span>{x.newAnswer && <span className="justify-self-start rounded-full bg-tint px-3 py-1 text-sm font-semibold text-accent">{t('newAnswer')}</span>}</span>
          <Icon name="arrow" /></Link></li>)}</ul></>}
      {data && <Link href="/contact" className="btn btn-main justify-self-start">{t('contactSupport')}</Link>}
    </div>
  );
}
