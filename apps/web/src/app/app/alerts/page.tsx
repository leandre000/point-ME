'use client';
import type { AlertView } from '@pointme/shared';
import Link from 'next/link';
import { useEffect } from 'react';
import { Empty, ErrorNote, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Alerts() {
  const { t, date } = useT();
  const { me, reload: reloadMe } = useMe();
  const { data, error, reload } = useApi<AlertView[]>('/alerts', 15_000);
  const unread = data ? me.unreadAlerts : 0;
  useEffect(() => { if (unread) void api('POST', '/alerts/read').then(reloadMe).catch(() => undefined); }, [unread, reloadMe]);
  return (
    <div className="grid gap-5"><h1 className="text-4xl">{t('alerts')}</h1>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {data?.length === 0 && <Empty title={t('alerts')}>{t('noAlerts')}</Empty>}
      <ul className="grid gap-3">{data?.map((a) => { const row = <><span className={a.read ? '' : 'font-semibold'}>{t(a.key, a.values)}</span><span className="shrink-0 text-sm text-quiet">{date(a.createdAt)}</span></>; return <li key={a.id}>{a.jobId || a.key === 'alertSupport' ? <Link href={a.jobId ? `/app/jobs/${a.jobId}` : '/app/account/requests'} className="card flex justify-between gap-4 hover:border-accent">{row}</Link> : <p className="card flex justify-between gap-4">{row}</p>}</li>; })}</ul>
    </div>
  );
}
