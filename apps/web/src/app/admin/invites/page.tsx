'use client';
import type { InviteDoubt, InviteRules, InviteState, StaffInviteView } from '@pointme/shared';
import { useState } from 'react';
import { Confirm } from '@/components/staff/confirm';
import { useRole, when } from '@/components/staff/frame';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

const DOUBT: Record<InviteDoubt, string> = { contact: 'Two of these people use the same phone number.', circle: 'The job was between two people who invited each other, or were invited by the same person.', repeat: 'The same person helped another invite of this inviter to count.', fast: 'The job was finished within ten minutes of being agreed.' };
const STATE: Record<InviteState, string> = { joined: 'Joined, no job yet', checking: 'Needs a decision', done: 'Counted', over: 'Counted, over the monthly limit', refused: 'Did not count' };

export default function Invites() {
  const { data, error, reload } = useApi<StaffInviteView[]>('/admin/invites', 60_000);
  const rules = useApi<InviteRules>('/admin/invite-rules');
  const decide = (i: StaffInviteView, what: 'approve' | 'refuse') => (reason: string) => api('POST', `/admin/invites/${i.id}/${what}`, { reason });
  return (
    <><div><h1 className="text-4xl">Invites and rewards</h1><p className="mt-2 text-quiet">An invite counts after the invited person finishes a first job with somebody else. Look at the ones that need a decision before points are given.</p></div>
      {rules.data ? <Rules key={JSON.stringify(rules.data)} now={rules.data} onDone={rules.reload} /> : <Waiting error={rules.error} retry={rules.reload} />}
      <section><h2 className="text-2xl">Invites</h2>{data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}{data?.length === 0 && <p className="text-quiet">None yet.</p>}
        <ul className="mt-3 grid gap-3">{data?.map((i) => <li key={i.id} className="card grid gap-3"><div><p className="font-semibold break-words">{i.inviter.name} invited {i.invited.name}</p><p className="text-sm text-quiet">{STATE[i.state]}. Joined {when(i.joinedAt)}.{i.points > 0 && ` Points: ${i.points}.`}</p>{i.doubt && <p className="mt-1">{DOUBT[i.doubt]}</p>}</div>
          {i.state !== 'refused' && <div className="flex flex-wrap gap-2">{i.state === 'checking' && <Confirm label="Approve" title={`Count this invite of ${i.inviter.name}?`} effect="They get the points, unless the monthly limit is reached." action={decide(i, 'approve')} onDone={reload} />}<Confirm label={i.points > 0 ? 'Take the points back' : 'Do not count it'} title={`Refuse this invite of ${i.inviter.name}?`} effect="It no longer counts, and points already given are taken back. Free days already used stay. They get an alert." action={decide(i, 'refuse')} onDone={reload} /></div>}</li>)}</ul></section></>
  );
}

function Rules({ now, onDone }: { now: InviteRules; onDone: () => Promise<unknown> }) {
  const may = useRole() === 'super';
  const { busy, error, run } = useAction();
  const [v, setV] = useState(now);
  const [reason, setReason] = useState('');
  const number = (key: Exclude<keyof InviteRules, 'on'>, label: string, max: number) => <label className="grid gap-2 font-medium">{label}<input className="field" type="number" min={1} max={max} value={v[key]} onChange={(e) => setV({ ...v, [key]: Number(e.target.value) })} disabled={!may} required /></label>;
  return (
    <form method="post" className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('PUT', '/admin/invite-rules', { ...v, reason }); await onDone(); }); }}>
      <div><h2 className="text-2xl">Rules</h2><p className="text-quiet">Invites are {now.on ? 'on' : 'off'}. {may ? 'Every free day is money PointMe does not earn, so agree the cost first.' : 'Only the super admin can change this.'}</p></div>
      <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" className="size-6" checked={v.on} onChange={(e) => setV({ ...v, on: e.target.checked })} disabled={!may} />Invites are on</label>
      <div className="grid gap-4 sm:grid-cols-2">{number('pointsPerInvite', 'Points for each invite', 10_000)}{number('monthlyLimit', 'Rewarded invites in a month, at most', 100)}{number('pointsForDays', 'Points for free days', 100_000)}{number('freeDays', 'Free days for those points', 31)}</div>
      {may && <><label className="grid gap-2 font-medium">Reason, for the permanent record<textarea className="field" value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required /></label><ErrorNote code={error} /><button className="btn btn-dark justify-self-start" disabled={busy}>Save the rules</button></>}
    </form>
  );
}
