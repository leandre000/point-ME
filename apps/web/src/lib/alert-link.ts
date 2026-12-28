import { alertPlace, type AlertView } from '@pointme/shared';

const PAGE = { verify: '/app/verify', requests: '/app/account/requests', myProfile: '/app/work/details#endorsements', invites: '/app/invite', gold: '/gold', staffPeople: '/admin/workers', staffEndorsements: '/admin/endorsements', staffSystem: '/admin/system', alerts: null } as const;
/** The page an alert opens. Null when it is only news. */
export function alertHref(a: AlertView): string | null {
  const place = alertPlace(a);
  if (place.to === 'job') return `/app/jobs/${place.id}${place.part ? `#${place.part}` : ''}`;
  if (place.to === 'service') return `/app/new?kind=${place.kind}`;
  if (place.to === 'request') return `/app/account/requests/${place.number}`;
  return PAGE[place.to];
}
