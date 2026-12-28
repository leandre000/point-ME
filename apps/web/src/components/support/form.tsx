'use client';
import { SUPPORT_EMAIL, SUPPORT_TOPICS, ticketName, TOPIC_LABEL, type JobView, type MeView, type SupportTopic, type SupportView } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, useAction, useEarlyForm } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

/** Works signed in or not. The page is ready at once, and an account only fills in what it knows. */
export function ContactForm() {
  const { t, locale } = useT();
  const { busy, error, run } = useAction();
  const [topic, setTopic] = useState<SupportTopic | ''>('');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [jobs, setJobs] = useState<JobView[]>([]);
  const [jobId, setJobId] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const ready = useEarlyForm(form, { topic: (v) => setTopic(v as SupportTopic), message: setMessage, email: setEmail });
  const [sent, setSent] = useState<SupportView | null>(null);
  const key = useRef('');
  const done = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const quiet = { quiet: true };
    const job = new URLSearchParams(location.search).get('job') ?? '';
    void api<MeView>('GET', '/me', undefined, quiet).then(async (me) => {
      setSignedIn(true); setEmail((typed) => typed || me.loginEmail || me.email || '');
      const mine = await api<JobView[]>('GET', '/jobs/mine', undefined, quiet); setJobs(mine);
      if (mine.some((j) => j.id === job)) { setJobId(job); setTopic((x) => x || 'job'); }
    }).catch(() => undefined);
  }, []);
  useEffect(() => { if (sent) done.current?.focus(); }, [sent]);
  if (sent) return (
    <section className="card mt-10 grid max-w-xl gap-4"><h2 ref={done} tabIndex={-1} className="text-3xl outline-none">{t('contactSent', { n: ticketName(sent.number) })}</h2>
      <p>{t('contactNext', { email })}</p>{signedIn && <p>{t('contactNextIn')}</p>}
      {signedIn ? <Link href={`/app/account/requests/${sent.number}`} className="btn btn-main justify-self-start">{t('cpView')}</Link> : <Link href="/" className="btn btn-main justify-self-start">{t('home')}</Link>}
    </section>
  );
  const send = () => run(async () => { key.current ||= crypto.randomUUID(); setSent(await api<SupportView>('POST', '/support', { topic, message, email, locale, requestKey: key.current, ...(jobId ? { jobId } : {}) }, { quiet: true })); setMessage(''); });
  return (
    <div className="mt-10 grid max-w-xl gap-8">
      <div className="grid gap-3 rounded-2xl bg-urgent-soft p-4 text-urgent"><p className="font-semibold">{t('helpDanger')}</p><a href="tel:112" className="btn justify-self-start bg-urgent text-surface"><Icon name="phone" />{t('call112')}</a></div>
      <form method="post" ref={form} className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <label className="grid gap-2 font-medium">{t('contactTopic')}<select className="field" name="topic" value={topic} onChange={(e) => setTopic(e.target.value as SupportTopic)} required><option value="" disabled />{SUPPORT_TOPICS.map((x) => <option key={x} value={x}>{t(TOPIC_LABEL[x])}</option>)}</select></label>
        {jobs.length > 0 && <label className="grid gap-2 font-medium">{t('contactJob')}<select className="field" value={jobId} onChange={(e) => setJobId(e.target.value)}><option value="">{t('contactNoJob')}</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>}
        <div className="grid gap-2"><label htmlFor="message" className="font-medium">{t('contactMessage')}</label><textarea id="message" name="message" className="field min-h-36" aria-describedby="message-hint" value={message} onChange={(e) => setMessage(e.target.value)} minLength={10} maxLength={2000} required /><p id="message-hint" className="text-sm text-quiet">{t('contactMessageHint')}</p></div>
        <label className="grid gap-2 font-medium">{t('contactEmail')}<input className="field" type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required /></label>
        <ErrorNote code={error} />{error && <p className="break-words">{t('writeToUs')}: <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>}
        <button className="btn btn-main justify-self-start" disabled={busy || !ready}><Icon name="send" />{t('send')}</button>
      </form>
    </div>
  );
}
