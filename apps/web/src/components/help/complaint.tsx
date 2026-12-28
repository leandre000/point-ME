'use client';
import { ticketName, type JobView, type MessageKey, type MeView, type SupportView } from '@pointme/shared';
import { complaintRequest, WISHES } from '@pointme/shared/help';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

const choice = 'min-h-11 rounded-2xl border border-edge bg-surface px-4 py-2 text-left text-sm font-medium hover:bg-background aria-pressed:border-accent aria-pressed:bg-tint';
/** A problem, written down one question at a time. Nothing is sent before the person says so. */
export function Complaint({ about, me, onClose }: { about: string; me: MeView; onClose: () => void }) {
  const { t, locale } = useT();
  const { busy, error, run } = useAction();
  const forJob = !['payFail', 'suspended'].includes(about);
  const [jobs, setJobs] = useState<JobView[] | null>(null);
  /** undefined: not answered yet. null: not about one of the jobs. */
  const [job, setJob] = useState<JobView | null | undefined>(forJob ? undefined : null);
  const [what, setWhat] = useState('');
  const [told, setTold] = useState(false);
  const [want, setWant] = useState<MessageKey | null>(null);
  const [sent, setSent] = useState<SupportView | null>(null);
  const key = useRef('');
  const end = useRef<HTMLDivElement>(null);
  // Without the list, for example offline, the question about the job is left out.
  useEffect(() => { if (forJob) void api<JobView[]>('GET', '/jobs/mine').then((all) => { setJobs(all.slice(0, 5)); if (!all.length) setJob(null); }, () => { setJobs([]); setJob(null); }); }, [forJob]);
  useEffect(() => { if (job !== undefined || told) end.current?.scrollIntoView({ block: 'nearest' }); }, [job, told, want, sent]);
  if (sent) return <div className="grid gap-3" role="status"><p className="font-semibold">{t('contactSent', { n: ticketName(sent.number) })}</p><p>{t('contactNextIn')}</p><Link href={`/app/account/requests/${sent.number}`} onClick={onClose} className="btn btn-main justify-self-start">{t('cpView')}</Link></div>;
  const send = () => run(async () => {
    key.current ||= crypto.randomUUID();
    setSent(await api<SupportView>('POST', '/support', { ...complaintRequest(locale, { about, jobId: job?.id ?? null, what, want: want! }), email: me.loginEmail ?? me.email ?? '', locale, requestKey: key.current }));
  });
  return (
    <div className="grid gap-4">
      {forJob && <div className="grid gap-2"><p className="font-semibold">{t('cpWhich')}</p>{!jobs ? <p role="status" className="text-sm text-quiet">{t('loading')}</p> : jobs.length > 0 && <div className="flex flex-wrap gap-2">{jobs.map((j) => <button key={j.id} type="button" aria-pressed={job?.id === j.id} className={choice} onClick={() => setJob(j)}>{j.title}</button>)}<button type="button" aria-pressed={job === null} className={choice} onClick={() => setJob(null)}>{t('cpOther')}</button></div>}</div>}
      {job !== undefined && <form method="post" className="grid gap-2" onSubmit={(e) => { e.preventDefault(); setTold(true); }}>
        <label className="grid gap-2 font-semibold">{t('cpWhat')}<textarea className="field min-h-24 font-normal" value={what} onChange={(e) => setWhat(e.target.value)} minLength={10} maxLength={1200} required /></label>
        {!told && <button className="btn btn-dark justify-self-start">{t('continue')}</button>}
      </form>}
      {told && <div className="grid gap-2"><p className="font-semibold">{t('cpWant')}</p><div className="flex flex-wrap gap-2">{WISHES.map((x) => <button key={x} type="button" aria-pressed={want === x} className={choice} onClick={() => setWant(x)}>{t(x)}</button>)}</div></div>}
      {told && want && <><p>{t('cpCheck')}</p><ErrorNote code={error} /><button type="button" className="btn btn-main justify-self-start" disabled={busy || what.trim().length < 10} onClick={() => void send()}><Icon name="send" />{t('cpSend')}</button></>}
      <div ref={end} />
    </div>
  );
}
