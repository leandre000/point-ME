import { getCategory, space, type CategoryId } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSession } from '@/lib/session';
import { Button, Notice } from './ui';

/** Names the services that wait for a check, and leads to where to go. */
export function IdNotice({ services, idSeen }: { services: CategoryId[]; idSeen: boolean }) {
  const router = useRouter();
  const { t, locale } = useSession();
  return services.length ? <View style={{ gap: space.sm }}><Notice tone="info">{t(idSeen ? 'licenceNeededFor' : 'idNeededFor', { services: services.map((s) => getCategory(s).label[locale]).join(', ') })}</Notice><Button title={t('getVerified')} icon="idCard" tone="line" onPress={() => router.push('/verify')} /></View> : null;
}
