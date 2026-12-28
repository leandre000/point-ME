'use client';
import { GOLD_MAX_DISCOUNT, type InviteDoubt, type InviteRules, type InviteState, type StaffInviteView } from '@pointme/shared';
import { useState } from 'react';
import { Confirm } from '@/components/staff/confirm';
import { useRole, when } from '@/components/staff/frame';
import { StaffTable, type Column } from '@/components/staff/table';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

const DOUBT: Record<InviteDoubt, string> = { contact: 'Two of these people use the same phone number.', circle: 'The job was between two people who invited each other, or were invited by the same person.', repeat: 'The same person helped another invite of this inviter to count.', fast: 'The job was finished within ten minutes of being agreed.', many: 'This person already has as many counted invites this month as the rules allow without a look.' };
const STATE: Record<InviteState, string> = { joined: 'Joined, no job yet', checking: 'Needs a decision', done: 'Counted', over: 'Counted, over an earlier limit', refused: 'Did not count' };

export default function Invites() {
  const rules = useApi<InviteRules>('/admin/invite-rules');
  const [turn, setTurn] = useState(0);
  const again = async () => setTurn((n) => n + 1);
  const decide = (i: StaffInviteView, what: 'approve' | 'refuse') => (reason: string) => api('POST', `/admin/invites/${i.id}/${what}`, { reason });
  const columns: ReadonlyArray<Column<StaffInviteView>> = [{ name: 'Invite', cell: (i) => `${i.inviter.name} invited ${i.invited.name}` }, { name: 'State', cell: (i) => <>{STATE[i.state]}{i.doubt && <span className="block">{DOUBT[i.doubt]}</span>}</> }, { name: 'Joined', cell: (i) => when(i.joinedAt) },
    { name: 'Decide', cell: (i) => i.state === 'refused' ? 'Closed' : <span className="flex flex-wrap gap-2">{i.state === 'checking' && <Confirm calm label="Approve" title={`Count this invite of ${i.inviter.name}?`} effect="It counts for their discount on Gold for 12 months. They get an alert." action={decide(i, 'approve')} onDone={again} />}<Confirm label="Do not count it" title={`Refuse this invite of ${i.inviter.name}?`} effect="It no longer counts for their discount. A month of Gold already paid for stays. They get an alert." action={decide(i, 'refuse')} onDone={again} /></span> }];
  return (
    <><div><h1 className="text-4xl">Invites</h1><p className="mt-2 text-quiet">An invite counts after the invited person finishes a first job with somebody else. Counted invites make the next month of Gold cheaper. Look at the ones that need a decision.</p></div>
      <StaffTable<StaffInviteView> key={turn} name="Invites" path="/admin/invites" search="Name of either person" columns={columns} sorts={[['new', 'Newest first'], ['old', 'Oldest first']]} filter={{ name: 'State', param: 'state', choices: [['', 'All'], ...Object.entries(STATE)] }} none="No invites found." />
      {rules.data ? <Rules key={JSON.stringify(rules.data)} now={rules.data} onDone={rules.reload} /> : <Waiting error={rules.error} retry={rules.reload} />}</>
  );
}

function Rules({ now, onDone }: { now: InviteRules; onDone: () => Promise<unknown> }) {
  const may = useRole() === 'super';
  const { busy, error, run } = useAction();
  const [v, setV] = useState(now);
  const [reason, setReason] = useState('');
  const [rows, setRows] = useState(() => [...now.steps.map((s) => ({ invites: String(s.invites), percent: String(s.percent) })), ...Array.from({ length: Math.max(0, 5 - now.steps.length) }, () => ({ invites: '', percent: '' }))]);
  // An empty row is no step.
  const steps = rows.filter((r) => r.invites || r.percent).map((r) => ({ invites: Number(r.invites), percent: Number(r.percent) }));
  const rising = steps.length > 0 && steps.every((s, i) => s.invites > (steps[i - 1]?.invites ?? 0) && s.percent > (steps[i - 1]?.percent ?? 0));
  const cell = (i: number, key: 'invites' | 'percent', label: string, max: number) => <label className="grid gap-2 font-medium">{label}<input className="field" type="number" min={1} max={max} value={rows[i]![key]} onChange={(e) => setRows(rows.map((r, n) => (n === i ? { ...r, [key]: e.target.value } : r)))} disabled={!may} /></label>;
  return (
    <form method="post" className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('PUT', '/admin/invite-rules', { on: v.on, monthlyLimit: v.monthlyLimit, steps, reason }); await onDone(); }); }}>
      <div><h2 className="text-2xl">Rules</h2><p className="text-quiet">Invites are {now.on ? 'on' : 'off'}. {may ? 'Every discount is money PointMe does not earn, so agree the cost first.' : 'Only the super admin can change this.'}</p></div>
      <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" className="size-6" checked={v.on} onChange={(e) => setV({ ...v, on: e.target.checked })} disabled={!may} />Invites are on</label>
      <fieldset className="grid gap-3"><legend className="font-semibold">Discount on the next month of Gold</legend><p className="text-sm text-quiet">Invites of the last 12 months count. At most {GOLD_MAX_DISCOUNT}%. Leave a row empty to remove a step.</p>{rows.map((_, i) => <div key={i} className="grid grid-cols-2 gap-3">{cell(i, 'invites', `Step ${i + 1}: invites`, 10_000)}{cell(i, 'percent', `Step ${i + 1}: percent off`, GOLD_MAX_DISCOUNT)}</div>)}{!rising && <p role="alert" className="font-semibold text-danger">Each step must ask for more invites and give more than the step before.</p>}</fieldset>
      <label className="grid gap-2 font-medium">Invites that count in one month before staff look at more<input className="field" type="number" min={1} max={100} value={v.monthlyLimit} onChange={(e) => setV({ ...v, monthlyLimit: Number(e.target.value) })} disabled={!may} required /></label>
      {may && <><label className="grid gap-2 font-medium">Reason, for the permanent record<textarea className="field" value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required /></label><ErrorNote code={error} /><button className="btn btn-dark justify-self-start" disabled={busy || !rising}>Save the rules</button></>}
    </form>
  );
}
