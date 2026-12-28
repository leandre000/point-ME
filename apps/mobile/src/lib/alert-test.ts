import { lockText, type AlertView, type JobView } from '@pointme/shared';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { api } from './api';
import { makeChannel } from './device';
import { useLive } from './hooks';

/** Set only for the builds that are tried on an emulator, which have no Firebase. 'ask': only asks to show alerts, because the iPhone test sends its own. */
const mode = process.env.EXPO_PUBLIC_ALERT_TEST;
export const ALERT_TEST = mode === '1' || mode === 'ask';
/** Lets the phone itself show the newest alert 25 seconds after it arrived, so the tap can be tried with the app open, behind, closed and locked. */
export function AlertTest(): null {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => { void Promise.resolve(makeChannel()).then(() => Notifications.requestPermissionsAsync()).catch(() => undefined); }, []);
  useLive(() => {
    if (mode !== '1') return;
    void api<AlertView[]>('GET', '/alerts').then(async (list) => {
      const known = seen.current;
      seen.current = new Set(list.map((a) => a.id));
      const a = known && list.find((x) => !known.has(x.id));
      if (!a) return;
      const job = a.jobId ? await api<JobView>('GET', `/jobs/${a.jobId}`) : null; // The same words as the server sends.
      await Notifications.scheduleNotificationAsync({
        content: { title: 'PointMe', body: lockText('en', a.key, a.values, job), data: { key: a.key, alertId: a.id, ...(a.jobId ? { jobId: a.jobId } : {}) } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 25, channelId: 'default' },
      });
    }).catch(() => undefined);
  });
  return null;
}
