'use client';
import { ROLE_NAMES, type StaffPersonRow } from '@pointme/shared';
import Link from 'next/link';
import { ErrorNote, useApi, Waiting } from '@/components/ui';

export default function Staff() {
  const { data, error, reload } = useApi<StaffPersonRow[]>('/admin/staff');
  return (
    <><div><h1 className="text-4xl">Staff</h1><p className="mt-2 max-w-2xl text-quiet">Only the super admin sees this page. To add someone, ask them to sign in once, then find them under People and change their role.</p></div>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      <ul className="grid gap-3">{data?.map((p) => <li key={p.id}><Link href={`/admin/people?id=${p.id}`} className="card flex flex-wrap items-center justify-between gap-2 hover:border-accent"><span className="min-w-0"><span className="block font-semibold break-words">{p.name || 'No name yet'}</span><span className="block text-sm break-words text-quiet">{p.email}</span></span><span className="font-semibold">{ROLE_NAMES[p.role]}{p.suspended && ', suspended'}</span></Link></li>)}</ul>
      <Link href="/admin/people" className="btn btn-dark justify-self-start">Find a person</Link></>
  );
}
