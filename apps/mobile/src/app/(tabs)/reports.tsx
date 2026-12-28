import { space, type AdminReportView } from '@pointme/shared';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { call, StaffError, StaffPage, when } from '@/components/staff';
import { StaffDoor } from '@/components/staff/door';
import { Button, Card, Chip, Field, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';

function Report({ r, onDone }: { r: AdminReportView; onDone: () => Promise<void> }) {
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState<'cancelled' | 'completed'>('cancelled');
  const [suspend, setSuspend] = useState<string | null>(null);
  const person = [r.subject, r.reporter].find((p) => p.id === suspend);
  const resolve = () => run(async () => { await api('POST', `/admin/reports/${r.id}/resolve`, { note, outcome, ...(suspend ? { suspendUserId: suspend } : {}) }); await onDone(); });
  const ask = () => Alert.alert(`Close this job as ${outcome}?`, `${person ? `${person.name} is suspended and signed out at once. ` : ''}This cannot be changed later.`, [{ text: 'Go back', style: 'cancel' }, { text: 'Resolve', style: 'destructive', onPress: () => void resolve() }]);
  return (
    <Card style={{ gap: space.md }}><View><T v="small">{when(r.createdAt)}</T><T v="h2">{`${r.reason.replace('_', ' ')}: ${r.jobTitle}`}</T>{r.details ? <T>{r.details}</T> : null}</View>
      {([['Reported by', r.reporter], ['About', r.subject]] as const).map(([label, p]) => <View key={label} style={{ gap: space.sm }}><T>{`${label}: ${p.name}`}</T>{p.phone ? <Button title={`Call ${p.name}`} icon="phone" tone="line" onPress={() => call(p.phone!)} /> : null}</View>)}
      {open ? <><Field label="What did you find and do?" value={note} onChangeText={setNote} multiline maxLength={500} />
        <T v="strong">Close the job as</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{(['cancelled', 'completed'] as const).map((o) => <Chip key={o} label={o === 'cancelled' ? 'Cancelled' : 'Completed'} on={outcome === o} onPress={() => setOutcome(o)} />)}</View>
        <T v="strong">Suspend</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}><Chip label="Nobody" on={!suspend} onPress={() => setSuspend(null)} />{[r.subject, r.reporter].map((p) => <Chip key={p.id} label={p.name} on={suspend === p.id} onPress={() => setSuspend(p.id)} />)}</View>
        <StaffError code={error} /><Button title="Resolve" busy={busy} disabled={note.trim().length < 3} onPress={ask} /></> : <Button title="Resolve this report" onPress={() => setOpen(true)} />}
    </Card>
  );
}

/** Call both people first. Nobody else can close a reported job. */
export default function Reports() { return <StaffDoor><WaitingReports /></StaffDoor>; }
function WaitingReports() {
  const { data, error, reload } = useApi<AdminReportView[]>('/admin/reports');
  return (
    <StaffPage ready={Boolean(data)} error={error} reload={reload}>
      <T v="small">Call both people before you decide.</T>{data?.length === 0 ? <T>None open.</T> : null}
      {data?.map((r) => <Report key={r.id} r={r} onDone={reload} />)}
    </StaffPage>
  );
}
