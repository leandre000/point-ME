'use client';
import { formatRwf, type StaffPaymentRow } from '@pointme/shared';
import { when } from '@/components/staff/frame';
import { ErrorNote, useApi, Waiting } from '@/components/ui';

const STATUS: Record<StaffPaymentRow['status'], string> = { paid: 'Paid', pending: 'Waiting', failed: 'Failed' };
export default function Payments() {
  const { data, error, reload } = useApi<StaffPaymentRow[]>('/admin/payments');
  return (
    <><div><h1 className="text-4xl">Plans and payments</h1><p className="mt-2 max-w-2xl text-quiet">To look at only. A payment counts when the provider confirms it. Nobody can mark one as paid, not even the super admin.</p></div>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}{data?.length === 0 && <p className="text-quiet">No payments yet.</p>}
      <ul className="divide-y divide-line">{data?.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-2 py-3"><span className="min-w-0 break-words"><strong>{p.name}</strong>, {p.plan}, {formatRwf(p.amount)}</span><span className="text-sm text-quiet">{STATUS[p.status]}, {p.provider === 'mock' ? 'test' : p.provider}, {when(p.createdAt)}</span></li>)}</ul></>
  );
}
