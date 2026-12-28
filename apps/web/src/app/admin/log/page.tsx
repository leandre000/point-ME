'use client';
import type { AuditView } from '@pointme/shared';
import { when } from '@/components/staff/frame';
import { StaffTable, type Column } from '@/components/staff/table';

const COLUMNS: ReadonlyArray<Column<AuditView>> = [{ name: 'Action', cell: (a) => a.action }, { name: 'By', cell: (a) => a.actorName }, { name: 'Note', cell: (a) => a.note || 'None' }, { name: 'When', cell: (a) => when(a.createdAt) }];
export default function Log() {
  return (
    <><div><h1 className="text-4xl">Activity log</h1><p className="mt-2 text-quiet">Permanent. Rows cannot be changed or deleted, by anyone.</p></div>
      <StaffTable<AuditView> name="Activity" path="/admin/audit" search="Action or words in the note" columns={COLUMNS} sorts={[['new', 'Newest first'], ['old', 'Oldest first']]} none="Nothing found." size={100} file="audit" /></>
  );
}
