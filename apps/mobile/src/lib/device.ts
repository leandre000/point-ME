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
const projectId = Constants.expoConfig?.extra?.['eas']?.projectId as string | undefined;
/** On a locked phone Android follows the person's own choice: the words, or only "PointMe". */
export const makeChannel = () => (Platform.OS === 'android' ? Notifications.setNotificationChannelAsync('default', { name: 'Jobs and messages', importance: Notifications.AndroidImportance.HIGH, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE }) : null);
/** Asked only after the person posts a job, becomes a worker or presses the button in Settings, when the reason is obvious. True when alerts are on. */
export async function enablePush(): Promise<boolean> {
  if (!Device.isDevice || !projectId) return false;
  await makeChannel();
  if (!(await Notifications.requestPermissionsAsync()).granted) return false;
  await savePushToken((await Notifications.getExpoPushTokenAsync({ projectId })).data);
  return true;
}
/** After signing in on a phone that already said yes, or alerts would stop until the next job. Never asks. */
export async function renewPush(): Promise<void> { if ((await Notifications.getPermissionsAsync()).granted) await enablePush(); }
/** blocked: the phone no longer lets the app ask. Null when this build cannot receive alerts. */
export async function pushState(): Promise<'on' | 'off' | 'blocked' | null> {
  if (!Device.isDevice || !projectId) return null;
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'on' : p.canAskAgain ? 'off' : 'blocked';
}
