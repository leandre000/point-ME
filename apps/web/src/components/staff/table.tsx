'use client';
import { STAFF_PAGE, type ExportName, type ExportView } from '@pointme/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { ErrorNote, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { Confirm } from './confirm';
import { useRole } from './frame';

type Choice = readonly [value: string, label: string];
export interface Column<T> { name: string; cell: (row: T) => ReactNode; /** Numbers stand on the right. */ number?: boolean }
interface Props<T> { /** What it lists, for a screen reader. */ name: string; path: string; search: string; columns: ReadonlyArray<Column<T>>; sorts: readonly Choice[]; filter?: { name: string; param: string; choices: readonly Choice[] }; none: string; size?: number; file?: ExportName }

/** Saves a file the server made. The super admin says why first, and the reason stays in the record. */
function save({ name, csv }: ExportView) {
  const link = document.createElement('a');
  // The mark in front makes Excel read names with accents correctly.
  link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv' })); link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Every staff list with search, a filter, an order and pages. On a phone each row becomes a card. */
export function StaffTable<T extends { id: string }>({ name, path, search, columns, sorts, filter, none, size = STAFF_PAGE, file }: Props<T>) {
  const boss = useRole() === 'super';
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(sorts[0]![0]);
  const [only, setOnly] = useState(filter?.choices[0]![0] ?? '');
  const [page, setPage] = useState(1);
  const param = filter?.param;
  // A link from Today may already choose the filter.
  useEffect(() => { const asked = param && new URLSearchParams(location.search).get(param); if (asked) setOnly(asked); }, [param]);
  const find = { ...(q ? { q } : {}), sort, ...(param && only ? { [param]: only } : {}) };
  const { data, error, reload } = useApi<T[]>(`${path}?${new URLSearchParams({ ...find, page: String(page) })}`);
  const first = <V,>(set: (v: V) => void) => (v: V) => { set(v); setPage(1); };
  return (
    <><form method="post" className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); first(setQ)(text.trim()); }}>
      <label className="grid min-w-52 grow gap-2 font-medium">{search}<input className="field" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} /></label>
      {filter && <label className="grid gap-2 font-medium">{filter.name}<select className="field" value={only} onChange={(e) => first(setOnly)(e.target.value)}>{filter.choices.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>}
      <label className="grid gap-2 font-medium">Order<select className="field" value={sort} onChange={(e) => first(setSort)(e.target.value)}>{sorts.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
      <button className="btn btn-dark">Search</button>
    </form>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {data?.length === 0 && <p className="text-quiet">{page > 1 ? 'Nothing more.' : none}</p>}
      {Boolean(data?.length) && <table role="table" aria-label={name} className="w-full text-left max-md:block">
        <thead role="rowgroup" className="text-sm text-quiet max-md:sr-only"><tr role="row">{columns.map((c) => <th key={c.name} role="columnheader" scope="col" className={`py-2 pr-4 font-medium ${c.number ? 'text-right' : ''}`}>{c.name}</th>)}</tr></thead>
        <tbody role="rowgroup" className="max-md:grid max-md:gap-3 md:divide-y md:divide-line">{data!.map((row) => <tr key={row.id} role="row" className="max-md:card max-md:grid max-md:gap-1">{columns.map((c, i) => <td key={c.name} role="cell" className={`min-w-0 break-words md:py-3 md:pr-4 md:align-middle ${c.number ? 'tabular-nums md:text-right' : ''} ${i === 0 ? 'font-semibold' : 'max-md:text-sm'}`}>{i > 0 && <span aria-hidden="true" className="text-quiet md:hidden">{c.name}: </span>}{c.cell(row)}</td>)}</tr>)}</tbody>
      </table>}
      <div className="flex flex-wrap items-center gap-3">
        {(page > 1 || data?.length === size) && <nav aria-label="Pages" className="flex items-center gap-3"><button type="button" className="btn btn-line" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span aria-live="polite">Page {page}</span><button type="button" className="btn btn-line" disabled={(data?.length ?? 0) < size} onClick={() => setPage(page + 1)}>Next</button></nav>}
        {boss && file && <Confirm calm label="Export" title={`Export ${name.toLowerCase()}`} effect="You get a file of what this search finds, at most 10,000 rows. It holds no phone number, email or exact place. Keep it safe, and delete it when you are done." action={async (reason) => save(await api<ExportView>('POST', `/admin/export/${file}`, { reason, find }))} onDone={async () => undefined} />}
      </div></>
  );
}
