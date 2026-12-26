'use client';
import { WHO_SEES } from '@pointme/shared';
import Link from 'next/link';
import { AccountTitle } from '@/components/back';
import { Icon } from '@/components/icon';
import { ErrorNote, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

export default function PrivacyAndData() {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const download = () => run(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api('GET', '/me/export'), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'pointme-my-data.json'; a.click(); URL.revokeObjectURL(url);
  });
  const remove = () => { if (confirm(t('confirmDelete'))) void run(async () => { await api('DELETE', '/me'); await api('POST', '/auth/logout').catch(() => undefined); location.assign('/'); }); };
  return (
    <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="privacyData" />
      <section className="card grid gap-3"><h2 className="text-2xl">{t('whoSees')}</h2>
        <dl className="divide-y divide-line">{WHO_SEES.map(([what, who]) => <div key={what} className="py-3"><dt className="font-medium">{t(what)}</dt><dd className="text-sm text-slate">{t(who)}</dd></div>)}</dl>
        <p className="text-sm text-slate">{t('seesStaff')}</p><Link href="/privacy" className="py-2 text-sm font-medium text-moss underline">{t('fullNotice')}</Link></section>
      <section className="card grid gap-2"><h2 className="text-2xl">{t('yourLocation')}</h2><p className="text-slate">{t('locationChoice')}</p></section>
      <ErrorNote code={error} />
      <button className="btn btn-line" disabled={busy} onClick={() => void download()}><Icon name="download" />{t('exportData')}</button>
      <button className="btn btn-line text-signal-ink" disabled={busy} onClick={remove}><Icon name="trash" />{t('deleteAccount')}</button>
    </div>
  );
}
