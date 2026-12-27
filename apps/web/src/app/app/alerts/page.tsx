'use client';
import { isToday, type AlertView } from '@pointme/shared';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Empty, ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { alertHref } from '@/lib/alert-link';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Alerts() {
  const { t, date } = useT();
  const { reload: reloadMe } = useMe();
  const { data, setData, error, reload } = useApi<AlertView[]>('/alerts', 15_000);
  const all = useAction();
  const seen = (id: string) => { setData((data ?? []).map((a) => a.id === id ? { ...a, read: true } : a)); void api('POST', `/alerts/${id}/read`, {}).then(reloadMe).catch(() => undefined); };
  const groups = [[t('today'), data?.filter((a) => isToday(a.createdAt))], [t('jobsEarlier'), data?.filter((a) => !isToday(a.createdAt))]] as const;
  const row = (a: AlertView) => {
    const href = alertHref(a);
    const inside = <><Icon name={a.read ? 'bell' : 'bellFill'} className={`shrink-0 ${a.read ? 'text-quiet' : 'text-accent'}`} /><span className="min-w-0 grow"><span className={`block break-words ${a.read ? '' : 'font-semibold'}`}>{t(a.key, a.values)}</span><span className="block text-sm text-quiet">{!a.read && <span className="font-semibold text-accent">{t('unread')}. </span>}{date(a.createdAt)}</span></span>{href && <Icon name="caret" size={18} className="shrink-0 text-quiet" />}</>;
    const look = 'card flex w-full items-center gap-4 text-left';
    if (href) return <Link href={href} onClick={() => { if (!a.read) seen(a.id); }} className={`${look} hover:border-accent`}>{inside}</Link>;
    return a.read ? <p className={look}>{inside}</p> : <button type="button" onClick={() => seen(a.id)} className={`${look} cursor-pointer hover:border-accent`}>{inside}</button>;
  };
  return (
    <div className="grid gap-5"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-4xl">{t('alerts')}</h1>
      {data?.some((a) => !a.read) && <button className="btn btn-line" disabled={all.busy} onClick={() => void all.run(async () => { await api('POST', '/alerts/read'); await Promise.all([reload(), reloadMe()]); })}><Icon name="check" />{t('markAllRead')}</button>}</div>
      {data ? <ErrorNote code={all.error ?? error} /> : <Waiting error={error} retry={reload} />}
      {data?.length === 0 && <Empty title={t('alerts')}>{t('noAlerts')}</Empty>}
      {groups.map(([name, list]) => list?.length ? <section key={name} className="grid gap-3"><h2 className="text-2xl">{name}</h2><ul className="grid gap-3">{list.map((a) => <li key={a.id}>{row(a)}</li>)}</ul></section> : null)}
    </div>
  );
}
