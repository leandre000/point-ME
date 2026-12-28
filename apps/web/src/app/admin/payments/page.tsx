'use client';
import { formatRwf, type StaffPaymentRow } from '@pointme/shared';
import { when } from '@/components/staff/frame';
import { StaffTable, type Column } from '@/components/staff/table';

const STATUS: Record<StaffPaymentRow['status'], string> = { paid: 'Paid', pending: 'Waiting', failed: 'Failed' };
const COLUMNS: ReadonlyArray<Column<StaffPaymentRow>> = [{ name: 'Person', cell: (p) => p.name }, { name: 'Plan', cell: (p) => p.plan }, { name: 'State', cell: (p) => STATUS[p.status] }, { name: 'Paid with', cell: (p) => p.provider === 'mock' ? 'Test' : p.provider }, { name: 'Amount', number: true, cell: (p) => formatRwf(p.amount) }, { name: 'Asked', cell: (p) => when(p.createdAt) }];

export default function Payments() {
  return (
    <><div><h1 className="text-4xl">Plans and payments</h1><p className="mt-2 max-w-2xl text-quiet">To look at only. A payment counts when the provider confirms it. Nobody can mark one as paid, not even the super admin.</p></div>
      <StaffTable<StaffPaymentRow> name="Payments" path="/admin/payments" search="Name of the person" columns={COLUMNS} sorts={[['new', 'Newest first'], ['old', 'Oldest first'], ['amount', 'Highest amount first']]} filter={{ name: 'State', param: 'status', choices: [['', 'All'], ...Object.entries(STATUS)] }} none="No payments found." file="payments" /></>
  );
}
