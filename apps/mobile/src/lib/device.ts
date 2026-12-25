import * as Device from 'expo-device';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { RequestError, savePushToken } from './api';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

export async function locate(): Promise<{ lat: number; lng: number }> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new RequestError('NO_LOCATION', 0);
  // Phone masts and Wi-Fi are quick and work indoors. GPS is slower but needs no signal. A recent position is better than none.
  const found = await position(Location.Accuracy.Balanced, 10_000) ?? await position(Location.Accuracy.High, 20_000)
    ?? await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 }).catch(() => null);
  if (!found) throw new RequestError('NO_LOCATION', 0);
  return { lat: found.coords.latitude, lng: found.coords.longitude };
}
/** Null when the phone has no answer in time. Android itself can wait for ever. */
function position(accuracy: Location.Accuracy, ms: number): Promise<Location.LocationObject | null> {
  return Promise.race([
    Location.getCurrentPositionAsync({ accuracy }).catch(() => null),
    new Promise<null>((done) => { setTimeout(() => done(null), ms); }),
  ]);
}
/** Asked only after the person posts a job or becomes a worker, when the reason is obvious. */
export async function enablePush(): Promise<void> {
  const projectId = Constants.expoConfig?.extra?.['eas']?.projectId as string | undefined;
  if (!Device.isDevice || !projectId) return;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Jobs and messages', importance: Notifications.AndroidImportance.HIGH });
  if (!(await Notifications.requestPermissionsAsync()).granted) return;
  await savePushToken((await Notifications.getExpoPushTokenAsync({ projectId })).data);
}
