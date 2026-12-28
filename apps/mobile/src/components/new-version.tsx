import { isNewer, WEB_URL } from '@pointme/shared';
import Constants from 'expo-constants';
import { Linking } from 'react-native';
import { Button, Card, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useSite } from '@/lib/site';

/** Only while a newer app can be downloaded. */
export function NewVersion() {
  const { t } = useSession();
  const { appVersion } = useSite();
  if (!appVersion || !isNewer(Constants.expoConfig?.version ?? appVersion, appVersion)) return null;
  return <Card style={{ gap: 12 }}><T v="strong">{t('newVersion', { v: appVersion })}</T><Button title={t('newVersionGet')} icon="download" tone="main" onPress={() => void Linking.openURL(`${WEB_URL}/get?plain=1`)} /></Card>;
}
