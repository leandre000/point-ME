'use client';
import { getCategory, type StaffServiceRow } from '@pointme/shared';
import { ErrorNote, useApi, Waiting } from '@/components/ui';

/** Where people wait and nobody works yet comes first: that is where a new worker helps most. */
export default function Services() {
  const { data, error, reload } = useApi<StaffServiceRow[]>('/admin/services');
  const rows = data?.toSorted((a, b) => b.waiting - a.waiting || b.open - a.open || b.workers - a.workers);
  return (
    <><div><h1 className="text-4xl">Services</h1><p className="mt-2 max-w-2xl text-quiet">Waiting means someone asked to be told when a worker for this service is near them.</p></div>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {rows && <table className="w-full text-left"><thead className="text-sm text-quiet"><tr><th scope="col" className="py-2 font-medium">Service</th><th scope="col" className="py-2 pl-3 text-right font-medium">Workers</th><th scope="col" className="py-2 pl-3 text-right font-medium">Open jobs</th><th scope="col" className="py-2 pl-3 text-right font-medium">Waiting</th></tr></thead>
        <tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.id}><th scope="row" className="py-3 pr-2 font-semibold">{getCategory(r.id).label.en}</th><td className="py-3 text-right tabular-nums">{r.workers}</td><td className="py-3 text-right tabular-nums">{r.open}</td><td className="py-3 text-right tabular-nums">{r.waiting}</td></tr>)}</tbody></table>}</>
  );
}
