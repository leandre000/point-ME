'use client';
import { formatRwf, type JobView, type MessageView } from '@pointme/shared';
import { use, useState } from 'react';
import { Notice, Person, useAction, useApi } from '@/components/ui';
import { api } from '@/lib/api';

function Chat({ job }: { job: JobView }) {
  const { data, reload } = useApi<MessageView[]>(`/jobs/${job.id}/messages`, 4000);
  const { busy, error, run } = useAction();
  const [body, setBody] = useState('');
  const other = job.role === 'client' ? job.worker : job.client;
  return (
    <section className="card grid gap-4"><h2 className="text-2xl">Chat with {other?.name}</h2>
      <ol className="grid max-h-80 gap-2 overflow-y-auto" aria-live="polite">{data?.map((m) => <li key={m.id} className={`max-w-[80%] rounded-2xl px-4 py-2 ${m.senderId === other?.id ? 'justify-self-start bg-mist' : 'justify-self-end bg-pine text-white'}`}>{m.body}</li>)}{data?.length === 0 && <li className="text-slate">Say hello and agree on arrival.</li>}</ol>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', `/jobs/${job.id}/messages`, { body }); setBody(''); await reload(); }); }}><input className="field" aria-label="Message" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} required /><button className="btn btn-dark" disabled={busy}>Send</button></form>{error && <Notice>{error.message}</Notice>}
    </section>
  );
}

export default function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: job, setData, error: loadError } = useApi<JobView>(`/jobs/${id}`, 6000);
  const { busy, error, run } = useAction();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [report, setReport] = useState('');
  const [reporting, setReporting] = useState(false);
  if (!job) return loadError ? <Notice>{loadError}</Notice> : <p className="text-slate">Loading</p>;
  const act = (path: string, body?: unknown) => run(async () => setData(await api<JobView>('POST', `/jobs/${id}${path}`, body ?? {})));
  const mineDone = job.role === 'client' ? job.clientDone : job.workerDone;
  return (
    <div className="grid gap-5">
      <section className="card"><p className="text-sm text-slate">{job.area}</p><h1 className="mt-1 text-4xl">{job.title}</h1><p className="mt-3 text-slate">{job.description}</p><p className="mt-4 font-display text-3xl font-bold">{formatRwf(job.agreedPrice ?? job.suggestedPrice)}</p>{job.contactPhone && <a className="btn btn-line mt-4" href={`tel:${job.contactPhone}`}>Call {job.contactPhone}</a>}</section>
      {error && <Notice>{error.message}</Notice>}
      {job.status === 'open' && job.role === 'client' && <section className="grid gap-3"><h2 className="text-2xl">{job.offers.length ? 'Choose an offer' : 'Looking for workers nearby'}</h2>{job.offers.map((o) => <article key={o.id} className="card grid gap-4"><div className="flex flex-wrap items-start justify-between gap-3"><Person p={o.worker} /><div className="text-right"><p className="font-display text-2xl font-bold">{formatRwf(o.price)}</p><p className="text-sm text-slate">Here in {o.etaMinutes} min</p></div></div>{o.message && <p>{o.message}</p>}<button className="btn btn-main" disabled={busy} onClick={() => void act(`/offers/${o.id}/accept`)}>Accept {formatRwf(o.price)}</button></article>)}<button className="btn btn-line" disabled={busy} onClick={() => { if (confirm('Cancel this job?')) void act('/cancel'); }}>Cancel job</button></section>}
      {job.status === 'matched' && job.role !== 'viewer' && <section className="card grid gap-3"><h2 className="text-2xl">Is the work finished?</h2><p className="text-slate">{mineDone ? 'You confirmed. Waiting for the other person.' : 'The job closes when you both confirm. Pay the worker directly.'}</p>{!mineDone && <button className="btn btn-main" disabled={busy} onClick={() => void act('/done')}>Mark as done</button>}</section>}
      {job.status === 'completed' && !job.reviewedByMe && <form className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); void act('/reviews', { stars, comment }); }}><h2 className="text-2xl">How did it go?</h2><div className="flex gap-2" role="radiogroup" aria-label="Stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} of 5`} onClick={() => setStars(n)} className={`size-12 cursor-pointer rounded-full font-display text-xl font-bold ${n <= stars ? 'bg-hivis text-pine-deep' : 'bg-mist'}`}>{n}</button>)}</div><label className="grid gap-2 font-medium">Comment (optional)<textarea className="field" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} /></label><button className="btn btn-dark" disabled={busy || !stars}>Send review</button></form>}
      {job.status === 'completed' && job.reviewedByMe && <Notice tone="info">Finished and reviewed. Thank you.</Notice>}
      {(job.status === 'cancelled' || job.status === 'expired') && <Notice tone="info">This job is {job.status}.</Notice>}
      {job.status === 'disputed' && <Notice tone="info">Our team is looking into this job and will contact you both.</Notice>}
      {job.worker && job.role !== 'viewer' && (job.status === 'matched' || job.status === 'disputed') && <Chat job={job} />}
      {job.worker && job.role !== 'viewer' && job.status !== 'disputed' && <section>{reporting ? <form className="card grid gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', '/reports', { jobId: id, reason: 'safety', details: report }); setReporting(false); setData(await api<JobView>('GET', `/jobs/${id}`)); }); }}><label className="grid gap-2 font-medium">What happened?<textarea className="field" value={report} onChange={(e) => setReport(e.target.value)} required /></label><p className="text-sm text-slate">In immediate danger, call the police on 112 first.</p><button className="btn btn-dark" disabled={busy}>Send report</button></form> : <button className="py-3 font-medium text-signal-ink" onClick={() => setReporting(true)}>Report a problem</button>}</section>}
    </div>
  );
}
