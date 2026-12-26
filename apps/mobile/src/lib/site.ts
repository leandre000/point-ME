import type { SiteView } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { api } from './api';

/** Whether Google is switched on, and whether payments are pretend. Google stays hidden until the server answers. */
export function useSite(): SiteView {
  const [site, setSite] = useState<SiteView>({ sandbox: false });
  useEffect(() => { api<SiteView>('GET', '/site').then(setSite).catch(() => undefined); }, []);
  return site;
}
export const useSandbox = (): boolean => useSite().sandbox;
