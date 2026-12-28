import { space, SUPPORT_STATUSES, ticketName, type AdminTicketRow, type AdminTicketView, type FindTickets } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { BackHandler, Keyboard, Pressable, View } from 'react-native';
import { StaffPage, when } from '@/components/staff';
import { StaffDoor } from '@/components/staff/door';
import { Button, Card, Chip, ErrorNote, Field, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';

type Show = FindTickets['status'];
const NAME: Record<Show, string> = { new: 'New', open: 'In progress', solved: 'Solved', cancelled: 'Cancelled' };

function Ticket({ id, onClose }: { id: string; onClose: () => void }) {
  const c = useColors();
  const { data: x, error, reload } = useApi<AdminTicketView>(`/admin/support/${id}`);
  const { busy, error: failed, run } = useAction();
  const [body, setBody] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => { const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; }); return () => back.remove(); }, [onClose]);
  const send = () => run(async () => { Keyboard.dismiss(); await api('POST', `/admin/support/${id}/reply`, { body }); setBody(''); await reload(); });
  const close = () => run(async () => { Keyboard.dismiss(); await api('POST', `/admin/support/${id}/status`, { status: 'solved', reason }); onClose(); });
  return (
    <StaffPage title={x ? `${ticketName(x.number)}: ${x.topic}` : undefined} ready={Boolean(x)} error={error} reload={reload}>
      <Button title="Back to the list" icon="back" tone="line" onPress={onClose} />
      {x ? <><T v="small">{`${x.name || 'Not signed in'}, ${x.email}. Writes in ${x.locale}. ${NAME[x.cancelled ? 'cancelled' : x.status]}.`}</T>
        {x.messages.map((m) => <View key={m.id} style={{ borderRadius: 18, padding: space.md, backgroundColor: m.from === 'staff' ? c.tint : c.surface }}><T v="small">{`${m.private ? `Private note by ${m.name}` : m.from === 'staff' ? `Answer by ${m.name}` : m.name || 'Visitor'}, ${when(m.createdAt)}`}</T><T>{m.body}</T></View>)}
        {x.cancelled ? <T v="strong">The person cancelled this request. Only they can open it again, by writing.</T> : <Card style={{ gap: space.md }}><Field label="Your answer" value={body} onChangeText={setBody} multiline maxLength={2000} /><ErrorNote code={failed} /><Button title="Send answer" tone="main" busy={busy} disabled={!body.trim()} onPress={() => void send()} /></Card>}
        {x.status === 'solved' ? null : <Card style={{ gap: space.md }}><Field label="Why it is solved, for the record" value={reason} onChangeText={setReason} maxLength={500} /><Button title="Mark as solved" busy={busy} disabled={reason.trim().length < 5} onPress={() => void close()} /></Card>}</> : null}
    </StaffPage>
  );
}

export default function Support() { return <StaffDoor><WaitingSupport /></StaffDoor>; }
function WaitingSupport() {
  const [status, setStatus] = useState<Show>('new');
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, reload } = useApi<AdminTicketRow[]>(`/admin/support?status=${status}`);
  if (open) return <Ticket id={open} onClose={() => { setOpen(null); void reload(); }} />;
  return (
    <StaffPage ready={Boolean(data)} error={error} reload={reload}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{([...SUPPORT_STATUSES, 'cancelled'] as const).map((s) => <Chip key={s} label={NAME[s]} on={s === status} onPress={() => setStatus(s)} />)}</View>
      {data?.length === 0 ? <T v="small">Nothing here.</T> : null}
      {data?.map((x) => <Pressable key={x.id} accessibilityRole="button" onPress={() => setOpen(x.id)}><Card><T v="strong">{`${ticketName(x.number)}: ${x.topic}`}</T><T lines={2}>{x.preview}</T><T v="small">{`${x.gold ? 'Gold member, ' : ''}${x.name || 'Not signed in'}, ${when(x.createdAt)}${x.assignee ? `, ${x.assignee.name}` : ''}`}</T></Card></Pressable>)}
    </StaffPage>
  );
}
