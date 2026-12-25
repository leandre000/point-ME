import * as Device from 'expo-device';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api, RequestError } from './api';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

export async function locate(): Promise<{ lat: number; lng: number }> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new RequestError('NO_LOCATION', 'Allow location so we can find people near you.', 0);
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: coords.latitude, lng: coords.longitude };
}
/** Asked only after the person posts a job or becomes a worker, when the reason is obvious. */
export async function enablePush(): Promise<void> {
  const projectId = Constants.expoConfig?.extra?.['eas']?.projectId as string | undefined;
  if (!Device.isDevice || !projectId) return;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Jobs and messages', importance: Notifications.AndroidImportance.HIGH });
  if (!(await Notifications.requestPermissionsAsync()).granted) return;
  await api('POST', '/me/push-tokens', { token: (await Notifications.getExpoPushTokenAsync({ projectId })).data });
}
