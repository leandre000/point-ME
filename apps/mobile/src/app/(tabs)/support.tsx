import { space, SUPPORT_STATUSES, ticketName, type AdminTicketRow, type AdminTicketView, type SupportStatus } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { BackHandler, Keyboard, Pressable, View } from 'react-native';
import { StaffPage, when } from '@/components/staff';
import { Button, Card, ErrorNote, Field, Switcher, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';

const NAME: Record<SupportStatus, string> = { new: 'New', open: 'In progress', solved: 'Solved' };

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
    <StaffPage title={x ? `${ticketName(x.number)}: ${x.topic}` : 'Support'} ready={Boolean(x)} error={error} reload={reload}>
      <Button title="Back to the list" icon="back" tone="line" onPress={onClose} />
      {x ? <><T v="small">{`${x.name || 'Not signed in'}, ${x.email}. Writes in ${x.locale}. ${NAME[x.status]}.`}</T>
        {x.messages.map((m) => <View key={m.id} style={{ borderRadius: 18, padding: space.md, backgroundColor: m.from === 'staff' ? c.tint : c.surface }}><T v="small">{`${m.private ? `Private note by ${m.name}` : m.from === 'staff' ? `Answer by ${m.name}` : m.name || 'Visitor'}, ${when(m.createdAt)}`}</T><T>{m.body}</T></View>)}
        <Card style={{ gap: space.md }}><Field label="Your answer" value={body} onChangeText={setBody} multiline maxLength={2000} /><ErrorNote code={failed} /><Button title="Send answer" tone="main" busy={busy} disabled={!body.trim()} onPress={() => void send()} /></Card>
        {x.status === 'solved' ? null : <Card style={{ gap: space.md }}><Field label="Why it is solved, for the record" value={reason} onChangeText={setReason} maxLength={500} /><Button title="Mark as solved" busy={busy} disabled={reason.trim().length < 5} onPress={() => void close()} /></Card>}</> : null}
    </StaffPage>
  );
}

export default function Support() {
  const [status, setStatus] = useState<SupportStatus>('new');
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, reload } = useApi<AdminTicketRow[]>(`/admin/support?status=${status}`);
  if (open) return <Ticket id={open} onClose={() => { setOpen(null); void reload(); }} />;
  return (
    <StaffPage title="Support" ready={Boolean(data)} error={error} reload={reload}>
      <Switcher value={status} options={SUPPORT_STATUSES.map((s) => [s, NAME[s]] as const)} onChange={setStatus} />
      {data?.length === 0 ? <T v="small">Nothing here.</T> : null}
      {data?.map((x) => <Pressable key={x.id} accessibilityRole="button" onPress={() => setOpen(x.id)}><Card><T v="strong">{`${ticketName(x.number)}: ${x.topic}`}</T><T lines={2}>{x.preview}</T><T v="small">{`${x.name || 'Not signed in'}, ${when(x.createdAt)}${x.assignee ? `, ${x.assignee.name}` : ''}`}</T></Card></Pressable>)}
    </StaffPage>
  );
}
