import { alertPlace, type AlertView } from '@pointme/shared';

const PAGE = { verify: '/app/work/profile', requests: '/app/account/requests', staffPeople: '/admin/workers', staffSystem: '/admin/system', alerts: null } as const;
/** The page an alert opens. Null when it is only news. */
export function alertHref(a: AlertView): string | null {
  const place = alertPlace(a);
  if (place.to === 'job') return `/app/jobs/${place.id}${place.part ? `#${place.part}` : ''}`;
  if (place.to === 'service') return `/app/new?kind=${place.kind}`;
  return PAGE[place.to];
}
