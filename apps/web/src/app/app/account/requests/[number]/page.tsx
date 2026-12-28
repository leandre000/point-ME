'use client';
import { requestLabel, ticketName, TOPIC_LABEL, type SupportView } from '@pointme/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

function Cancel({ x, onDone }: { x: SupportView; onDone: () => Promise<void> }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const box = useRef<HTMLDialogElement>(null);
  return <><button type="button" className="btn btn-line" onClick={() => box.current?.showModal()}>{t('requestCancel')}</button>
    <dialog ref={box} aria-labelledby="stop" className="m-auto w-[min(26rem,90vw)] rounded-3xl bg-surface p-6 text-ink backdrop:bg-black/50"><div className="grid gap-5"><h2 id="stop" className="text-2xl">{t('requestCancelAsk', { n: ticketName(x.number) })}</h2><p>{t('requestCancelNote')}</p><ErrorNote code={error} />
      <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-line grow" onClick={() => box.current?.close()}>{t('requestKeep')}</button><button type="button" className="btn btn-dark grow" disabled={busy} onClick={() => void run(async () => { await api('POST', `/support/${x.id}/cancel`); box.current?.close(); await onDone(); })}>{t('requestCancel')}</button></div></div></dialog></>;
}

/** One request, by the number the person was given. */
export default function RequestPage() {
  const { number } = useParams<{ number: string }>();
  const { t, date } = useT();
  const { data: x, error, reload } = useApi<SupportView>(`/support/requests/${encodeURIComponent(number)}`, 60_000);
  const { busy, error: failed, run } = useAction();
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const answers = x?.messages.length ?? 0;
  // Opened, so its answers are no longer new.
  useEffect(() => { if (x?.newAnswer) void api('POST', `/support/${x.id}/seen`).catch(() => undefined); }, [x?.id, x?.newAnswer, answers]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = () => run(async () => { await api('POST', `/support/${x!.id}/messages`, { body }); setBody(''); setOpen(false); await reload(); });
  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <div><Link href="/app/account/requests" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent"><Icon name="back" size={18} />{t('myRequests')}</Link>
        <h1 className="text-4xl">{x ? ticketName(x.number) : t('myRequests')}</h1>{x && <p className="mt-1 text-quiet">{t(TOPIC_LABEL[x.topic])}. {date(x.createdAt)}</p>}</div>
      {x ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {x && <><p role="status" className="font-semibold text-accent">{t(requestLabel(x))}</p>
        <ul className="grid gap-3">{x.messages.map((m) => <li key={m.id} className={`rounded-2xl border border-line p-4 ${m.from === 'staff' ? 'bg-tint' : 'bg-surface'}`}><p className="text-sm text-quiet">{m.from === 'staff' ? 'PointMe' : t('you')}, {date(m.createdAt)}</p><p className="mt-1 break-words whitespace-pre-line">{m.body}</p></li>)}</ul>
        {open ? <form method="post" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void send(); }}><label className="grid gap-2 font-medium">{t('contactMessage')}<textarea className="field min-h-28" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} required autoFocus /></label><ErrorNote code={failed} /><button className="btn btn-main justify-self-start" disabled={busy}><Icon name="send" />{t('send')}</button></form>
          : <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-main" onClick={() => setOpen(true)}>{t('writeAgain')}</button>{x.status !== 'solved' && <Cancel x={x} onDone={reload} />}</div>}</>}
    </div>
  );
}
