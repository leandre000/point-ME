'use client';
import type { StaffHealthView } from '@pointme/shared';
import { when } from '@/components/staff/frame';
import { ErrorNote, useApi, Waiting } from '@/components/ui';

export default function System() {
  const { data: h, error, reload } = useApi<StaffHealthView>('/admin/health', 60_000);
  const facts: Array<[string, string]> = h ? [['Emails today', `${h.emails.sent} of ${h.emails.limit}`], ['Support emails waiting', String(h.mailWaiting)], ['Files waiting to be deleted', String(h.filesToRemove)], ['Release', h.version], ['Running since', when(h.startedAt)]] : [];
  return (
    <><h1 className="text-4xl">System</h1>{h ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-quiet">{k}</dt><dd className="text-lg font-semibold">{v}</dd></div>)}</dl></>
  );
}
