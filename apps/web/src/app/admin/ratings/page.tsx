'use client';
import type { StaffRatingRow, StaffRatingsView } from '@pointme/shared';
import { useState } from 'react';
import { Confirm } from '@/components/staff/confirm';
import { useRole, when } from '@/components/staff/frame';
import { StaffTable, type Column } from '@/components/staff/table';
import { useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';

const month = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export default function StaffRatings() {
  const mayShow = useRole() !== 'support';
  const { data, error, reload } = useApi<StaffRatingsView>('/admin/ratings');
  const [turn, setTurn] = useState(0);
  const set = (r: StaffRatingRow, on: boolean) => (reason: string) => api('POST', `/admin/ratings/${r.id}/show`, { on, reason });
  const again = async () => setTurn((n) => n + 1);
  const columns: ReadonlyArray<Column<StaffRatingRow>> = [{ name: 'Person', cell: (r) => r.name }, { name: 'Stars', number: true, cell: (r) => `${r.stars} of 5` }, { name: 'Comment', cell: (r) => <span className="break-words">{r.comment || 'No comment'}</span> }, { name: 'Date', cell: (r) => when(r.updatedAt) },
    { name: 'In public', cell: (r) => r.shown ? mayShow ? <Confirm label="Hide" title={`Hide the comment of ${r.name}?`} effect="It leaves the download page at once. The stars still count for the average." action={set(r, false)} onDone={again} /> : 'Shown' : !r.share || !r.comment ? 'Not allowed by the person' : mayShow ? <Confirm calm label="Show" title={`Show the comment of ${r.name}?`} effect="Everybody can read it on the download page, with the first name. Check that it holds no phone number, address or name of somebody else." action={set(r, true)} onDone={again} /> : 'Allowed, not shown' }];
  return (
    <><div><h1 className="text-4xl">Ratings of PointMe</h1><p className="mt-2 max-w-2xl text-quiet">What people think of PointMe itself. Each person has one rating and can change it. The public average is always of everybody.</p></div>
      {data ? <><dl className="grid gap-4 sm:grid-cols-2">{([['Average', data.count ? `${data.average} of 5` : 'None yet'], ['People who rated', String(data.count)]] as const).map(([name, value]) => <div key={name} className="card"><dt className="text-quiet">{name}</dt><dd className="font-display text-3xl font-bold">{value}</dd></div>)}</dl>
        {data.months.length > 0 && <section className="card grid gap-3"><h2 className="text-2xl">By month</h2><ul className="grid gap-3">{data.months.map((m) => <li key={m.month} className="grid grid-cols-[8.5rem_1fr] items-center gap-3 sm:grid-cols-[8.5rem_1fr_9rem]"><span>{month(m.month)}</span><span aria-hidden className="h-3 overflow-hidden rounded-full border border-edge bg-background"><span className="block h-full bg-accent" style={{ width: `${m.average * 20}%` }} /></span><span className="max-sm:col-span-2">{m.average} of 5, {m.count} {m.count === 1 ? 'person' : 'people'}</span></li>)}</ul></section>}</> : <Waiting error={error} retry={reload} />}
      <StaffTable<StaffRatingRow> key={turn} name="Ratings" path="/admin/ratings/comments" search="Name or words" columns={columns} sorts={[['new', 'Newest first'], ['old', 'Oldest first'], ['low', 'Lowest first']]} filter={{ name: 'Show', param: 'show', choices: [['', 'All'], ['comment', 'With a comment'], ['low', '1 or 2 stars'], ['may', 'May be shown in public'], ['shown', 'Shown in public']] }} none="No ratings found." /></>
  );
}
