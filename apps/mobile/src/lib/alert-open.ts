import { alertPlace, WEB_URL } from '@pointme/shared';
import type { Href } from 'expo-router';
import { Linking } from 'react-native';

/** The staff pages are on the website, which the phone opens in its browser. */
const STAFF = { staffPeople: '/admin/workers', staffSystem: '/admin/system' } as const;
const SCREEN = { verify: '/worker', requests: '/requests', alerts: '/alerts' } as const;

/** Opens what an alert is about, from the list or from a tap on a locked phone. */
export function openAlert(a: Parameters<typeof alertPlace>[0], go: (to: Href) => void): void {
  const place = alertPlace(a);
  if (place.to === 'job') go({ pathname: '/job/[id]', params: { id: place.id, ...(place.part ? { part: place.part } : {}) } });
  else if (place.to === 'service') go({ pathname: '/new', params: { kind: place.kind } });
  else if (place.to === 'staffPeople' || place.to === 'staffSystem') void Linking.openURL(`${WEB_URL}${STAFF[place.to]}`).catch(() => undefined);
  else go(SCREEN[place.to]);
}
