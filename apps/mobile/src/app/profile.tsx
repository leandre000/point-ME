import { space, type MeView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { Alert, ScrollView, Share, View } from 'react-native';
import { Button, Card, Chip, Notice, Person, T } from '@/components/ui';
import { api, clearTokens, signOut } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

const LEVEL = { new: 'New', trusted: 'Trusted', pro: 'Pro', master: 'Master' } as const;
export default function Profile() {
  const router = useRouter();
  const { me, setMe } = useSession();
  const { busy, error, run } = useAction();
  if (!me) return null;
  const erase = () => Alert.alert('Delete your account?', 'This removes your profile and messages. It cannot be undone.', [{ text: 'Keep account', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void run(async () => { await api('DELETE', '/me'); await clearTokens(); setMe(null); }) }]);
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}><T v="title">{me.name}</T><T v="small">{me.phone}</T>
      {me.worker ? <Card><Person p={me.worker} /><T>Level: {LEVEL[me.worker.trustLevel]}</T>{/* Status only: plans are not sold or linked from the app. See docs/technical/payments.md */}<T>{me.plan ? `Plan active until ${new Date(me.plan.endsAt).toLocaleDateString()}` : `${me.freeJobsLeft} free jobs left`}</T><Button title="Edit worker profile" tone="line" onPress={() => router.push('/worker')} /></Card> : <Button title="Offer your skills" tone="main" onPress={() => router.push('/worker')} />}
      <T v="h2">Language</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{([['rw', 'Ikinyarwanda'], ['en', 'English'], ['fr', 'Français']] as const).map(([id, l]) => <Chip key={id} label={l} on={me.locale === id} onPress={() => void run(async () => setMe(await api<MeView>('PATCH', '/me', { locale: id })))} />)}</View>
      {error && <Notice>{error.message}</Notice>}
      <Button title="Export my data" tone="line" busy={busy} onPress={() => void run(async () => { await Share.share({ message: JSON.stringify(await api('GET', '/me/export'), null, 2) }); })} />
      <Button title="Sign out" tone="line" onPress={() => void signOut()} /><Button title="Delete account" tone="danger" onPress={erase} />
    </ScrollView>
  );
}
