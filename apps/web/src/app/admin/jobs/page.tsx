'use client';
import { formatRwf, getCategory, type JobStatus, type StaffJobRow } from '@pointme/shared';
import { when } from '@/components/staff/frame';
import { StaffTable, type Column } from '@/components/staff/table';

const STATUS: Record<JobStatus, string> = { open: 'Open', matched: 'Agreed', disputed: 'Reported', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired' };
const COLUMNS: ReadonlyArray<Column<StaffJobRow>> = [{ name: 'Job', cell: (j) => j.title }, { name: 'Service', cell: (j) => getCategory(j.category).label.en }, { name: 'Neighbourhood', cell: (j) => j.area }, { name: 'Client', cell: (j) => j.client }, { name: 'Worker', cell: (j) => j.worker ?? 'None yet' }, { name: 'State', cell: (j) => STATUS[j.status] }, { name: 'Price', number: true, cell: (j) => formatRwf(j.price) }, { name: 'Posted', cell: (j) => when(j.createdAt) }];

/** To look at only. A reported job is closed on the Reports page. */
export default function Jobs() {
  return (
    <><div><h1 className="text-4xl">Jobs</h1><p className="mt-2 max-w-2xl text-quiet">You see the neighbourhood, never the exact place or the chat.</p></div>
      <StaffTable<StaffJobRow> name="Jobs" path="/admin/jobs" search="Title, person or neighbourhood" columns={COLUMNS} sorts={[['new', 'Newest first'], ['old', 'Oldest first'], ['price', 'Highest price first']]} filter={{ name: 'State', param: 'status', choices: [['', 'All'], ...Object.entries(STATUS)] }} none="No jobs found." file="jobs" /></>
  );
}
