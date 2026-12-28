'use client';
import { directionLinks, etaText, formatRwf, getCategory, momentText, priceParts, REPORT_REASONS, type JobView, type MessageKey, type MessageView, type ReportReason } from '@pointme/shared';
import Link from 'next/link';
import { use, useEffect, useRef, useState } from 'react';
import { Back } from '@/components/back';
import { JobGone } from '@/components/job-gone';
import { Icon } from '@/components/icon';
import { OfferForm } from '@/components/offer-form';
import { SaveJob } from '@/components/save-job';
import { Arrive } from '@/components/site/motion';
import { ErrorNote, Notice, Person, PhotoStrip, Pim, STATUS, useAction, useApi, Waiting } from '@/components/ui';
import { VoicePlayer, VoiceRecorder } from '@/components/voice';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import { shrinkPhoto } from '@/lib/photo';

const REASON: Record<ReportReason, MessageKey> = { safety: 'reasonSafety', identity: 'reasonIdentity', no_show: 'reasonNoShow', price: 'reasonPrice', other: 'reasonOther' };

function Chat({ job }: { job: JobView }) {
  const { t } = useT();
  const { data, reload, error: loadError } = useApi<MessageView[]>(`/jobs/${job.id}/messages`, 4000);
  const { busy, error, run } = useAction();
  const [body, setBody] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const count = data?.length ?? 0;
  useEffect(() => { list.current?.scrollTo(0, list.current.scrollHeight); }, [count]);
  const other = job.role === 'client' ? job.worker : job.client;
  return (
    <section id="chat" className="card grid scroll-mt-4 gap-4"><h2 className="text-2xl">{t('chat')}: {other?.name}</h2>
      {!data && <Waiting error={loadError} retry={reload} />}
      <ol ref={list} tabIndex={0} aria-label={t('chat')} className="grid max-h-80 gap-2 overflow-y-auto" aria-live="polite">{data?.map((m) => <li key={m.id} className={`max-w-[80%] rounded-2xl px-4 py-2 break-words ${m.senderId === other?.id ? 'justify-self-start bg-background' : 'justify-self-end bg-action text-on-action'}`}>{m.body}</li>)}{count === 0 && data && <li className="text-quiet">{t('chatEmpty')}</li>}</ol>
      <form method="post" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', `/jobs/${job.id}/messages`, { body }); setBody(''); await reload(); }); }}><input className="field" aria-label={t('writeMessage')} placeholder={t('writeMessage')} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} required /><button className="btn btn-dark" disabled={busy}><Icon name="send" />{t('send')}</button></form><ErrorNote code={error} />
    </section>
  );
}

function Safety({ jobId, onSent }: { jobId: string; onSent: () => Promise<void> }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('safety');
  const [details, setDetails] = useState('');
  if (!open) return <button className="btn btn-line justify-self-start text-urgent" onClick={() => setOpen(true)}>{t('safety')}</button>;
  return (
    <section className="card grid gap-5" aria-labelledby="safety"><h2 id="safety" className="text-3xl">{t('youFirst')}</h2>
      <p>{t('inDanger')}</p><a href="tel:112" className="btn bg-urgent text-surface">{t('call112')}</a>
      <form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', '/reports', { jobId, reason, details }); setOpen(false); await onSent(); }); }}>
        <fieldset className="grid gap-2"><legend className="mb-2 font-medium">{t('whatHappened')}</legend>{REPORT_REASONS.map((r) => <label key={r} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 has-checked:border-action has-checked:bg-background"><input type="radio" name="reason" className="size-5 accent-accent" checked={reason === r} onChange={() => setReason(r)} />{t(REASON[r])}</label>)}</fieldset>
        <label className="grid gap-2 font-medium"><span>{t('comment')} <span className="font-normal text-quiet">({t('optional')})</span></span><textarea className="field" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} /></label>
        <p className="text-sm text-quiet">{t('reportEffect')}</p><ErrorNote code={error} />
        <div className="flex flex-wrap gap-3"><button className="btn btn-dark" disabled={busy}>{t('sendReport')}</button><button type="button" className="btn btn-line" onClick={() => setOpen(false)}>{t('goBack')}</button></div>
      </form>
      <Link href={`/contact?job=${jobId}`} className="justify-self-start py-2 text-sm text-accent underline underline-offset-4">{t('contactSupport')}</Link>
    </section>
  );
}

/** Shares who is coming, never the address or a phone number: the message leaves PointMe. */
function TellSomeone({ job }: { job: JobView }) {
  const { t, locale } = useT();
  const [copied, setCopied] = useState(false);
  if (!job.worker) return null;
  const text = `${t('tellText', { name: job.worker.name, title: job.title, area: job.area, id: job.worker.idVerified ? `${t('idChecked')}.` : '' })}${job.startsAt ? ` ${t('startsOn', { when: momentText(locale, job.startsAt) })}` : ''}`.trim();
  const tell = async () => {
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setCopied(true); } } catch { /* The person closed the share sheet. */ }
  };
  return <section className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><p className="text-quiet">{copied ? <span role="status">{t('copied')}</span> : t('tellSomeoneHint')}</p><button className="btn btn-line" onClick={() => void tell()}><Icon name="share" />{t('tellSomeone')}</button></section>;
}

/** The client can add a voice note later, or take back what they said. */
function VoiceEdit({ job, onChange }: { job: JobView; onChange: (j: JobView) => void }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [voice, setVoice] = useState<Blob | null>(null);
  if (job.voice) return <div className="grid gap-3"><button className="btn btn-line justify-self-start" disabled={busy} onClick={() => { if (confirm(t('confirmRemoveVoice'))) void run(async () => onChange(await api<JobView>('DELETE', `/jobs/${job.id}/voice`))); }}><Icon name="trash" />{t('removeVoice')}</button><ErrorNote code={error} /></div>;
  return <div className="grid gap-3"><VoiceRecorder value={voice} onChange={setVoice} />{voice && <button className="btn btn-main justify-self-start" disabled={busy} onClick={() => void run(async () => { onChange(await api<JobView>('POST', `/jobs/${job.id}/voice`, voice)); setVoice(null); })}>{t('sendVoice')}</button>}<ErrorNote code={error} /></div>;
}

function Review({ job, onSent }: { job: JobView; onSent: (j: JobView) => void }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  return (
    <form method="post" id="review" className="card grid scroll-mt-4 gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', `/jobs/${job.id}/reviews`, { stars, comment }); onSent(await api<JobView>('GET', `/jobs/${job.id}`)); }); }}>
      <Pim mood="happy" /><h2 className="text-center text-3xl">{t('fixed')}</h2><p className="text-center text-quiet">{t('keepsAll', { price: formatRwf(job.agreedPrice ?? job.suggestedPrice) })}</p>
      <fieldset><legend className="mb-3 font-medium">{t('howWasIt')}</legend><div className="flex gap-2">{[1, 2, 3, 4, 5].map((n) => <label key={n} className={`grid size-12 cursor-pointer place-items-center rounded-full font-display text-xl font-bold focus-within:outline-3 focus-within:outline-accent ${n <= stars ? 'bg-action text-on-action' : 'bg-background'}`}><input type="radio" name="stars" className="sr-only" aria-label={t('starsOf', { n })} checked={stars === n} onChange={() => setStars(n)} />{n}</label>)}</div></fieldset>
      <label className="grid gap-2 font-medium"><span>{t('comment')} <span className="font-normal text-quiet">({t('optional')})</span></span><textarea className="field" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} /></label>
      <ErrorNote code={error} /><button className="btn btn-main" disabled={busy || !stars}>{t('sendReview')}</button>
    </form>
  );
}

export default function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ photo?: string; voice?: string }> }) {
  const { id } = use(params);
  const failed = use(searchParams);
  const { t, locale } = useT();
  const { me } = useMe();
  const { data: job, setData, error: loadError, reload } = useApi<JobView>(`/jobs/${id}`, 6000);
  const { busy, error, setError, run } = useAction();
  // An alert names a part of this page, which is only there once the job has arrived.
  const here = Boolean(job);
  useEffect(() => { if (here && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, [here]);
  if (!job) return loadError === 'NOT_FOUND' ? <JobGone /> : <Waiting error={loadError} retry={reload} />;
  const act = (path: string) => run(async () => setData(await api<JobView>('POST', `/jobs/${id}${path}`, {})));
  const client = job.role === 'client';
  const party = job.role !== 'viewer';
  const live = job.status === 'matched' || job.status === 'disputed';
  const mineDone = client ? job.clientDone : job.workerDone;
  const other = client ? job.worker : job.client;
  const mine = client ? undefined : job.offers[0];
  const agreed = party ? priceParts(job.offers.find((o) => o.status === 'accepted')) : null;
  const addPhoto = (file: File | undefined) => { if (file) void run(async () => { const blob = await shrinkPhoto(file); if (!blob) { setError('PHOTO_INVALID'); return; } setData(await api<JobView>('POST', `/jobs/${id}/photos`, blob)); }); };
  return (
    <div className="grid gap-5"><Back />
      {loadError && <ErrorNote code={loadError} />}{failed.photo === 'failed' && client && <Notice>{t('photoFailed')}</Notice>}{failed.voice === 'failed' && client && !job.voice && <Notice>{t('voiceFailed')}</Notice>}
      <section className="card grid gap-4"><div><p className="text-sm text-quiet">{client ? '' : `${getCategory(job.category).label[locale]}. `}{job.area}{!client && job.distanceKm !== null && `, ${t('kmAway', { km: job.distanceKm })}`}. {t(client || job.status !== 'open' ? STATUS[job.status] : job.urgency === 'now' ? 'neededNow' : job.urgency === 'today' ? 'neededToday' : 'flexible')}</p><h1 className="mt-1 text-4xl break-words">{job.title}</h1></div>
        {job.description && job.description !== job.title && <p className="break-words text-quiet">{job.description}</p>}
        <div><p className="font-display text-3xl font-bold">{formatRwf(job.agreedPrice ?? job.suggestedPrice)}</p>{agreed && <p className="text-quiet">{t('priceParts', agreed)}</p>}</div>
        {job.startsAt && <p className="flex items-center gap-2 font-semibold"><Icon name="calendar" className="text-accent" />{t('startsOn', { when: momentText(locale, job.startsAt) })}</p>}
        {job.voice && <VoicePlayer key={job.voice.id} from={`/api/jobs/${id}/voice`} seconds={job.voice.seconds} />}
        <PhotoStrip jobId={id} photos={job.photos} />
        {client && (job.status === 'open' || job.status === 'matched') && <VoiceEdit job={job} onChange={setData} />}
        {client && (job.status === 'open' || job.status === 'matched') && job.photos.length < 3 && <label className="btn btn-line justify-self-start focus-within:outline-3 focus-within:outline-accent"><Icon name="camera" />{t('addPhoto')}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ''; }} /></label>}
        {party && other && (live || job.status === 'completed') && <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4"><Person p={other} link /><div className="flex flex-wrap gap-3">{job.contactPhone && <a className="btn btn-dark" href={`tel:${job.contactPhone}`}><Icon name="phone" /><span>{t('call')} <span className="whitespace-nowrap">{job.contactPhone}</span>{!job.contactConfirmed && <span className="block text-sm font-normal"> ({t('notConfirmed')})</span>}</span></a>}{job.role === 'worker' && job.exactLocation && <a className="btn btn-line" target="_blank" rel="noreferrer" href={directionLinks(job, 'other').web}><Icon name="route" />{t('directions')}</a>}</div></div>}
        {client && live && <TellSomeone job={job} />}
      </section>
      <ErrorNote code={error} />
      {job.status === 'open' && client && <section id="offers" className="grid scroll-mt-4 gap-3">
        {job.offers.length ? <h2 className="text-3xl">{t('chooseWho')}</h2> : <div className="card py-10 text-center" role="status"><Pim /><h2 className="mt-3 text-2xl">{t('asking')}</h2><p className="mt-2 text-quiet">{t('askingHint')}</p></div>}
        {job.offers.map((o, i) => <Arrive key={o.id}><article className="card grid gap-4"><div className="flex flex-wrap items-start justify-between gap-3"><Person p={o.worker} link /><div className="sm:text-right"><p className="font-display text-3xl font-bold">{formatRwf(o.price)}</p>{priceParts(o) && <p className="text-sm">{t('priceParts', priceParts(o)!)}</p>}<p className="text-sm text-quiet">{job.startsAt ? t('startsOn', { when: momentText(locale, job.startsAt) }) : t('hereIn', { eta: etaText(locale, o.etaMinutes) })}</p></div></div>{o.message && <p className="break-words">{o.message}</p>}<button className={`btn ${i === 0 ? 'btn-main' : 'btn-dark'}`} disabled={busy} onClick={() => { if (confirm(t('confirmAccept', { name: o.worker.name, price: formatRwf(o.price) }))) void act(`/offers/${o.id}/accept`); }}>{t('accept', { price: formatRwf(o.price) })}</button></article></Arrive>)}
      </section>}
      {job.role === 'viewer' && job.status === 'open' && me.worker && <div className="grid justify-items-start gap-3"><SaveJob key={String(job.saved)} job={job} onChange={() => void reload()} /></div>}
      {job.status === 'open' && !client && (me.worker ? <section className="card grid gap-4"><h2 className="text-2xl">{t('yourOffer')}</h2>{mine && <Notice tone="info">{t('offerSent')}</Notice>}{me.needsPlan && !mine ? <Notice tone="info">{t('error.PLAN_REQUIRED')} <Link href="/plan" className="font-bold underline">{t('planNeeded')}</Link></Notice> : <OfferForm key={mine?.id ?? 'new'} job={job} onSent={setData} />}</section> : <Link href="/app/work/profile" className="btn btn-main">{t('offerSkills')}</Link>)}
      {job.role === 'viewer' && job.status !== 'open' && <Notice tone="info">{t(job.status === 'cancelled' ? 'cancelledNote' : job.status === 'expired' ? 'expiredNote' : 'notChosen')}</Notice>}
      {job.status === 'matched' && party && <section id="done" className="card grid scroll-mt-4 gap-3"><h2 className="text-2xl">{t('confirmDone')}</h2><p className="text-quiet">{t(mineDone ? 'waitingOther' : 'bothConfirm')}</p>{!mineDone && <button className="btn btn-main" disabled={busy} onClick={() => void act('/done')}>{t('done')}</button>}</section>}
      {job.status === 'disputed' && party && <Notice tone="info">{t('disputedNote')}</Notice>}
      {job.status === 'completed' && party && (job.reviewedByMe ? <div className="grid gap-3"><Notice tone="info">{t('reviewed')}</Notice>{client && other && <Link href={`/app/new?ask=${other.id}`} className="btn btn-main justify-self-start">{t('askAgain', { name: other.name })}</Link>}</div> : <Review job={job} onSent={setData} />)}
      {party && job.status === 'cancelled' && <Notice tone="info">{t('cancelledNote')}</Notice>}
      {party && job.status === 'expired' && <Notice tone="info">{t('expiredNote')}</Notice>}
      {client && (job.status === 'cancelled' || job.status === 'expired') && <Link href={`/app/new?again=${id}`} className="btn btn-main">{t('postAgain')}</Link>}
      {job.worker && party && live && <Chat job={job} />}
      {party && (job.status === 'matched' || (job.status === 'open' && client)) && <button className="btn btn-line justify-self-start" disabled={busy} onClick={() => { if (confirm(t('confirmCancel'))) void act('/cancel'); }}>{t('cancelJob')}</button>}
      {job.worker && party && job.status !== 'disputed' && <Safety jobId={id} onSent={reload} />}
    </div>
  );
}
