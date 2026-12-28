'use client';
import { STAFF_PAGE, SUPPORT_STATUSES, ticketName, type AdminTicketRow, type AdminTicketView, type FindTickets } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { Confirm } from '@/components/staff/confirm';
import { when } from '@/components/staff/frame';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

type Show = FindTickets['status'];
const NAME: Record<Show, string> = { new: 'New', open: 'In progress', solved: 'Solved', cancelled: 'Cancelled' };

function Ticket({ id, onChange, onClose }: { id: string; onChange: () => Promise<void>; onClose: () => void }) {
  const { data: x, error: loadError, reload } = useApi<AdminTicketView>(`/admin/support/${id}`);
  const { data: staff } = useApi<Array<{ id: string; name: string }>>('/admin/support/staff');
  const { busy, error, run } = useAction();
  const [body, setBody] = useState('');
  const [asNote, setNote] = useState(false);
  const [to, setTo] = useState('');
  if (!x) return <Waiting error={loadError} retry={reload} />;
  const note = asNote || x.cancelled;
  const both = () => Promise.all([reload(), onChange()]);
  const act = (what: string, b: object) => run(async () => { await api('POST', `/admin/support/${id}/${what}`, b); setBody(''); await Promise.all([reload(), onChange()]); });
  return (
    <section className="grid gap-5" aria-labelledby="ticket"><button className="btn btn-line justify-self-start" onClick={onClose}>Back to the list</button>
      <div><h2 id="ticket" className="text-3xl">{ticketName(x.number)}: {x.topic}</h2><p className="mt-1 break-words text-quiet">{x.name || 'Not signed in'}, {x.email}. Writes in {x.locale}. {NAME[x.cancelled ? 'cancelled' : x.status]}.</p>{x.job && <p className="text-quiet">Job: {x.job.title} ({x.job.status})</p>}</div>
      <ul className="grid gap-3">{x.messages.map((m) => <li key={m.id} className={`rounded-2xl border p-4 ${m.private ? 'border-dashed border-edge bg-background' : m.from === 'staff' ? 'border-line bg-tint' : 'border-line bg-surface'}`}><p className="text-sm text-quiet">{m.private ? `Private note by ${m.name}` : m.from === 'staff' ? `Answer by ${m.name}, ${m.emailed ? 'emailed' : 'email waiting'}` : m.name || 'Visitor'}, {when(m.createdAt)}</p><p className="mt-1 break-words whitespace-pre-line">{m.body}</p></li>)}</ul>
      <form method="post" className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); void act(note ? 'note' : 'reply', { body }); }}>
        {x.cancelled ? <p className="font-medium">The person cancelled this request. Only they can open it again, by writing. You can still leave a private note.</p> : <fieldset className="flex flex-wrap gap-5"><legend className="sr-only">Kind of message</legend>{([[false, 'Answer the person'], [true, 'Private note']] as const).map(([v, label]) => <label key={label} className="flex min-h-11 items-center gap-2 font-medium"><input type="radio" name="kind" className="size-5 accent-accent" checked={note === v} onChange={() => setNote(v)} />{label}</label>)}</fieldset>}
        <label className="grid gap-2 font-medium">Message<textarea className="field min-h-28" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} required /></label>
        <p className="text-sm text-quiet">{note ? 'Only staff see this.' : 'The person gets an email and, with an account, an alert. Numbers, links and places are left out of the email.'}</p><ErrorNote code={error} />
        <button className="btn btn-dark justify-self-start" disabled={busy}>{note ? 'Save note' : 'Send answer'}</button>
      </form>
      <p>Assigned to: <strong>{x.assignee?.name ?? 'nobody'}</strong></p>
      {!x.cancelled && <div className="flex flex-wrap items-end gap-3">
        <Confirm calm label="Hand over" title="Who takes this request?" effect="They see it in the list under their name." action={(reason) => api('POST', `/admin/support/${id}/assign`, { to: to || null, reason })} onDone={both}><label className="grid gap-2 font-medium">Assigned to<select className="field" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Nobody</option>{staff?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label></Confirm>
        {x.status === 'solved' ? <Confirm calm label="Open again" title="Open this request again?" effect="It moves back to the requests in progress." action={(reason) => api('POST', `/admin/support/${id}/status`, { status: 'open', reason })} onDone={both} /> : <Confirm calm label="Mark as solved" title="Is this request solved?" effect="It leaves the list of open requests. The person can still write again." action={(reason) => api('POST', `/admin/support/${id}/status`, { status: 'solved', reason })} onDone={both} />}
      </div>}
    </section>
  );
}

/** Staff only, English only. The email to staff links here with ?id=. */
export default function Inbox() {
  const [status, setStatus] = useState<Show>('new');
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<AdminTicketRow[]>(`/admin/support?${new URLSearchParams({ status, page: String(page), ...(q ? { q } : {}) })}`, 60_000);
  useEffect(() => { setOpen(new URLSearchParams(location.search).get('id')); }, []);
  const show = (id: string | null) => { setOpen(id); history.replaceState(null, '', id ? `?id=${id}` : location.pathname); };
  return (
    <><h1 className="text-4xl">Support</h1>
      {open ? <Ticket id={open} onChange={reload} onClose={() => show(null)} /> : <>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">{([...SUPPORT_STATUSES, 'cancelled'] as const).map((s) => <button key={s} aria-pressed={s === status} onClick={() => { setStatus(s); setPage(1); }} className={`btn ${s === status ? 'btn-dark' : 'btn-line'}`}>{NAME[s]}</button>)}</div>
        <form method="post" className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQ(text.trim()); setPage(1); }}><label className="grid min-w-52 grow gap-2 font-medium">Name, email or number<input className="field" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} /></label><button className="btn btn-dark">Search</button></form>
        {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
        {data?.length === 0 && <p className="text-quiet">Nothing here.</p>}
        <ul className="grid gap-3">{data?.map((x) => <li key={x.id}><button onClick={() => show(x.id)} className="card grid w-full gap-1 text-left hover:border-accent"><span className="font-semibold">{ticketName(x.number)}: {x.topic}</span><span className="line-clamp-2 break-words">{x.preview}</span><span className="text-sm break-words text-quiet">{x.gold && 'Gold member, '}{x.name || 'Not signed in'}, {when(x.createdAt)}{x.assignee && `, ${x.assignee.name}`}</span></button></li>)}</ul>
        {(page > 1 || data?.length === STAFF_PAGE) && <nav aria-label="Pages" className="flex items-center gap-3"><button className="btn btn-line" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span aria-live="polite">Page {page}</span><button className="btn btn-line" disabled={(data?.length ?? 0) < STAFF_PAGE} onClick={() => setPage(page + 1)}>Next</button></nav>}</>}</>
  );
}
