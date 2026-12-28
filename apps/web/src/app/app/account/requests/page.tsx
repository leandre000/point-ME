'use client';
import { REQUEST_LABEL, ticketName, TOPIC_LABEL, type SupportView } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { AccountTitle } from '@/components/back';
import { Empty, ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

function Request({ x, onChange }: { x: SupportView; onChange: () => Promise<void> }) {
  const { t, date } = useT();
  const { busy, error, run } = useAction();
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  return (
    <li className="card grid gap-4"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-xl">{ticketName(x.number)}. {t(TOPIC_LABEL[x.topic])}</h2><p className="text-sm font-semibold text-accent">{t(REQUEST_LABEL[x.status])}</p></div>
      <ul className="grid gap-3">{x.messages.map((m) => <li key={m.id} className={`rounded-2xl p-4 ${m.from === 'staff' ? 'bg-tint' : 'bg-background'}`}><p className="text-sm text-quiet">{m.from === 'staff' ? 'PointMe' : t('you')}, {date(m.createdAt)}</p><p className="mt-1 break-words whitespace-pre-line">{m.body}</p></li>)}</ul>
      {open ? <form method="post" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', `/support/${x.id}/messages`, { body }); setBody(''); setOpen(false); await onChange(); }); }}>
        <label className="grid gap-2 font-medium">{t('contactMessage')}<textarea className="field" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} required autoFocus /></label><ErrorNote code={error} /><button className="btn btn-dark justify-self-start" disabled={busy}>{t('send')}</button></form>
        : <button className="btn btn-line justify-self-start" onClick={() => setOpen(true)}>{t('writeAgain')}</button>}
    </li>
  );
}

export default function Requests() {
  const { t } = useT();
  const { data, error, reload } = useApi<SupportView[]>('/support/mine', 60_000);
  return (
    <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="myRequests" />
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {data?.length === 0 && <Empty title={t('myRequests')}>{t('noRequests')}</Empty>}
      <ul className="grid gap-4">{data?.map((x) => <Request key={x.id} x={x} onChange={reload} />)}</ul>
      {data && <Link href="/contact" className="btn btn-main justify-self-start">{t('contactSupport')}</Link>}
    </div>
  );
}
