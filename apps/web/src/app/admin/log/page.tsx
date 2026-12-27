'use client';
import type { AuditView } from '@pointme/shared';
import { useState } from 'react';
import { when } from '@/components/staff/frame';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

export default function Log() {
  const { data, error, reload } = useApi<AuditView[]>('/admin/audit');
  const [older, setOlder] = useState<AuditView[]>([]);
  const [end, setEnd] = useState(false);
  const { busy, error: moreError, run } = useAction();
  const rows = [...(data ?? []), ...older];
  const more = () => run(async () => { const next = await api<AuditView[]>('GET', `/admin/audit?before=${encodeURIComponent(rows.at(-1)!.createdAt)}`); setOlder((all) => [...all, ...next]); setEnd(next.length < 100); });
  return (
    <><div><h1 className="text-4xl">Activity log</h1><p className="mt-2 text-quiet">Permanent. Rows cannot be changed or deleted, by anyone.</p></div>
      {data ? <ErrorNote code={error ?? moreError} /> : <Waiting error={error} retry={reload} />}{data?.length === 0 && <p className="text-quiet">Nothing yet.</p>}
      <ul className="divide-y divide-line">{rows.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="min-w-0 break-words"><strong>{a.action}</strong> {a.actorName}{a.note && `: ${a.note}`}</span><time className="text-quiet" dateTime={a.createdAt}>{when(a.createdAt)}</time></li>)}</ul>
      {rows.length >= 100 && !end && <button className="btn btn-line justify-self-start" disabled={busy} onClick={() => void more()}>Show older</button>}</>
  );
}
