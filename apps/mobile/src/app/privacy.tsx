import { space, WEB_URL, WHO_SEES } from '@pointme/shared';
import { Alert, Linking, ScrollView, Share, View } from 'react-native';
import { Button, Card, ErrorNote, T } from '@/components/ui';
import { api, clearTokens } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function PrivacyAndData() {
  const { setMe, t } = useSession();
  const { busy, error, run } = useAction();
  const erase = () => Alert.alert(t('deleteAccount'), t('confirmDelete'), [{ text: t('goBack'), style: 'cancel' }, { text: t('deleteAccount'), style: 'destructive', onPress: () => void run(async () => { await api('DELETE', '/me'); await clearTokens(); setMe(null); }) }]);
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{t('privacyData')}</T>
      <Card style={{ gap: space.md }}><T v="h2">{t('whoSees')}</T>
        {WHO_SEES.map(([what, who]) => <View key={what}><T v="strong">{t(what)}</T><T v="small">{t(who)}</T></View>)}
        <T v="small">{t('seesStaff')}</T><Button title={t('fullNotice')} tone="line" onPress={() => void Linking.openURL(`${WEB_URL}/privacy?plain=1`)} /></Card>
      <Card style={{ gap: space.md }}><T v="h2">{t('yourLocation')}</T><T>{t('locationChoice')}</T><Button title={t('phoneSettings')} icon="settings" tone="line" onPress={() => void Linking.openSettings()} /></Card>
      <ErrorNote code={error} />
      <Button title={t('exportData')} icon="download" tone="line" busy={busy} onPress={() => void run(async () => { await Share.share({ message: JSON.stringify(await api('GET', '/me/export'), null, 2) }); })} />
      <Button title={t('deleteAccount')} icon="trash" tone="danger" disabled={busy} onPress={erase} />
    </ScrollView>
  );
}
