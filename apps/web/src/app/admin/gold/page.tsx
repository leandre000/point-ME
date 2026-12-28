'use client';
import { formatRwf, type GoldIncomeView, type GoldMemberRow } from '@pointme/shared';
import { useState } from 'react';
import { when } from '@/components/staff/frame';
import { StaffTable, type Column } from '@/components/staff/table';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

const STATUS: Record<GoldMemberRow['status'], string> = { paid: 'Paid', pending: 'Waiting', failed: 'Failed' };
const COLUMNS: ReadonlyArray<Column<GoldMemberRow>> = [{ name: 'Person', cell: (m) => m.person.name }, { name: 'State', cell: (m) => STATUS[m.status] }, { name: 'Paid with', cell: (m) => m.provider === 'mock' ? 'Test' : m.provider }, { name: 'Amount', number: true, cell: (m) => `${formatRwf(m.amount)}${m.discount ? ` (${m.discount}% off)` : ''}` }, { name: 'Gold from and to', cell: (m) => m.startsAt && m.endsAt ? `${when(m.startsAt)} to ${when(m.endsAt)}` : 'None' }, { name: 'Asked', cell: (m) => when(m.createdAt) }];

export default function StaffGold() {
  const { data, error, reload } = useApi<GoldIncomeView>('/admin/gold');
  return (
    <><div><h1 className="text-4xl">PointMe Gold</h1><p className="mt-2 max-w-2xl text-quiet">Members and what they paid. A payment counts when the provider confirms it. Nobody can mark one as paid, not even the super admin.</p></div>
      {data ? <dl className="grid gap-4 sm:grid-cols-3">{([['Members now', String(data.members)], ['Income this month', formatRwf(data.month)], ['Income so far', formatRwf(data.total)]] as const).map(([name, value]) => <div key={name} className="card"><dt className="text-quiet">{name}</dt><dd className="font-display text-3xl font-bold">{value}</dd></div>)}</dl> : <Waiting error={error} retry={reload} />}
      <StaffTable<GoldMemberRow> name="Gold payments" path="/admin/gold/members" search="Name of the person" columns={COLUMNS} sorts={[['new', 'Newest first'], ['old', 'Oldest first'], ['ends', 'Ends first']]} filter={{ name: 'Show', param: 'state', choices: [['', 'All'], ['now', 'Members now'], ...Object.entries(STATUS)] }} none="No payments found." />
      {data && <Rules key={`${data.on}${data.price}`} now={data} onDone={reload} />}</>
  );
}

function Rules({ now, onDone }: { now: GoldIncomeView; onDone: () => Promise<unknown> }) {
  const { busy, error, run } = useAction();
  const [on, setOn] = useState(now.on);
  const [price, setPrice] = useState(now.price);
  const [reason, setReason] = useState('');
  return (
    <form method="post" className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('PUT', '/admin/gold', { on, price, reason }); await onDone(); }); }}>
      <div><h2 className="text-2xl">Price and switch</h2><p className="text-quiet">Gold is {now.on ? 'on' : 'off'}. A new price counts for new payments only. Switched off, nobody can buy a month, and months already paid for go on.</p></div>
      <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" className="size-6" checked={on} onChange={(e) => setOn(e.target.checked)} />Gold can be bought</label>
      <label className="grid gap-2 font-medium sm:max-w-xs">Price for 30 days, in RWF<input className="field" type="number" min={1000} max={200_000} value={price} onChange={(e) => setPrice(Number(e.target.value))} required /></label>
      <label className="grid gap-2 font-medium">Reason, for the permanent record<textarea className="field" value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required /></label>
      <ErrorNote code={error} /><button className="btn btn-dark justify-self-start" disabled={busy}>Save</button>
    </form>
  );
}
