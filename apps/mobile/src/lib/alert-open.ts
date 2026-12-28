import { alertPlace, WEB_URL } from '@pointme/shared';
import type { Href } from 'expo-router';
import { Linking } from 'react-native';

/** The staff pages are on the website, which the phone opens in its browser. */
export const openStaffPage = (path: string): void => void Linking.openURL(`${WEB_URL}${path}`).catch(() => undefined);
const STAFF = { staffPeople: '/admin/workers', staffEndorsements: '/admin/endorsements', staffSystem: '/admin/system' } as const;
const SCREEN = { verify: '/verify', requests: '/requests', myProfile: '/details', invites: '/invite', /* Only the state is shown there: the app sells nothing. */ gold: '/profile', alerts: '/alerts' } as const;

/** Opens what an alert is about, from the list or from a tap on a locked phone. */
export function openAlert(a: Parameters<typeof alertPlace>[0], go: (to: Href) => void): void {
  const place = alertPlace(a);
  if (place.to === 'job') go({ pathname: '/job/[id]', params: { id: place.id, ...(place.part ? { part: place.part } : {}) } });
  else if (place.to === 'service') go({ pathname: '/new', params: { kind: place.kind } });
  else if (place.to === 'request') go({ pathname: '/request/[number]', params: { number: String(place.number) } });
  else if (place.to === 'staffPeople' || place.to === 'staffEndorsements' || place.to === 'staffSystem') openStaffPage(STAFF[place.to]);
  else go(SCREEN[place.to]);
}
