'use client';
import { atLeast, GIVEN_ROLES, PEOPLE_FILTERS, ROLE_NAMES, type Role, type StaffPersonRow, type StaffPersonView } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { Confirm } from '@/components/staff/confirm';
import { useRole, when } from '@/components/staff/frame';
import { StaffTable, type Column } from '@/components/staff/table';
import { useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

const SHOW: Record<(typeof PEOPLE_FILTERS)[number], string> = { all: 'Everyone', workers: 'Workers', staff: 'Staff', suspended: 'Suspended' };

function ChangeRole({ p, onDone }: { p: StaffPersonView; onDone: () => Promise<unknown> }) {
  const [role, setRole] = useState<Role>(p.role);
  return (
    <Confirm label="Change role" title={`Change the role of ${p.name}`} effect="Support can read people and jobs and answer requests. An admin can also check IDs, close reports and suspend people. The change works at once." action={(reason) => api('POST', `/admin/people/${p.id}/role`, { role, reason })} onDone={onDone}>
      <label className="grid gap-2 font-medium">Role<select className="field" value={role} onChange={(e) => setRole(e.target.value as Role)}>{GIVEN_ROLES.map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select></label>
    </Confirm>
  );
}

function PersonCard({ id, onClose }: { id: string; onClose: () => void }) {
  const mine = useRole();
  const { data: p, error, reload } = useApi<StaffPersonView>(`/admin/people/${id}`);
  if (!p) return <Waiting error={error} retry={reload} />;
  const facts: Array<[string, string]> = [['Email', p.email || 'None'], ...(p.phone ? [['Phone', p.phone] as [string, string]] : []), ['Neighbourhood', p.area ?? 'Not given'], ['Joined', when(p.joined)], ['Role', ROLE_NAMES[p.role]], ['Jobs posted', String(p.jobsPosted)], ['Reports about them', String(p.reports)], ...(p.worker ? [['Jobs done', String(p.jobsDone)], ['ID', p.idVerified ? 'Checked' : 'Not checked'], ['Services', p.skills.join(', ')], ['Plan', p.plan ? `Until ${when(p.plan)}` : 'None']] as Array<[string, string]> : [])];
  return (
    <><button className="btn btn-line justify-self-start" onClick={onClose}>Back to the list</button>
      <div><h1 className="text-4xl break-words">{p.name || 'No name yet'}</h1>{p.suspended && <p className="mt-2 font-semibold text-urgent">Suspended</p>}</div>
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-quiet">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}</dl>
      {atLeast(mine, 'admin') && !p.deleted && <div className="flex flex-wrap gap-3">
        {p.suspended ? <Confirm label="Restore" title={`Restore ${p.name}`} effect="They can sign in and use PointMe again." action={(reason) => api('POST', `/admin/people/${id}/restore`, { reason })} onDone={reload} /> : <Confirm label="Suspend" title={`Suspend ${p.name}`} effect="They are signed out at once and cannot sign in. Nobody sees their profile or their open jobs. You can restore them later." action={(reason) => api('POST', `/admin/people/${id}/suspend`, { reason })} onDone={reload} />}
        {mine === 'super' && !p.suspended && <ChangeRole key={p.role} p={p} onDone={reload} />}</div>}
      {p.history.length > 0 && <section><h2 className="text-2xl">What staff did</h2><ul className="mt-3 divide-y divide-line">{p.history.map((h) => <li key={h.id} className="py-3 text-sm break-words"><strong>{h.action}</strong> {h.actorName}, {when(h.createdAt)}{h.note && `: ${h.note}`}</li>)}</ul></section>}</>
  );
}

export default function People() {
  const mine = useRole();
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { setOpen(new URLSearchParams(location.search).get('id')); }, []);
  const go = (id: string | null) => { setOpen(id); history.replaceState(null, '', id ? `?id=${id}` : location.pathname); };
  if (open) return <PersonCard id={open} onClose={() => go(null)} />;
  const columns: ReadonlyArray<Column<StaffPersonRow>> = [{ name: 'Name', cell: (p) => <button className="min-h-11 cursor-pointer text-left underline underline-offset-4 hover:text-accent" onClick={() => go(p.id)}>{p.name || 'No name yet'}</button> }, { name: 'Email', cell: (p) => <span className="break-all">{p.email}</span> }, { name: 'Kind', cell: (p) => p.role !== 'member' ? ROLE_NAMES[p.role] : p.worker ? 'Worker' : 'Client' }, { name: 'State', cell: (p) => p.suspended ? <span className="font-semibold text-urgent">Suspended</span> : 'Active' }, { name: 'Joined', cell: (p) => when(p.joined) }];
  return (
    <><h1 className="text-4xl">People</h1>
      <StaffTable<StaffPersonRow> name="People" path="/admin/people" search={atLeast(mine, 'admin') ? 'Name, email or phone' : 'Name or email'} columns={columns} sorts={[['new', 'Newest first'], ['old', 'Oldest first'], ['name', 'By name']]} filter={{ name: 'Show', param: 'show', choices: PEOPLE_FILTERS.map((x) => [x, SHOW[x]] as const) }} none="Nobody found." file="people" /></>
  );
}
