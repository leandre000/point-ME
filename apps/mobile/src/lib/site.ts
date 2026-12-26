import type { SiteView } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { api } from './api';

/** What the server has switched on: ways to sign in, and whether SMS and payments are pretend. Only the phone until it answers. */
export function useSite(): SiteView {
  const [site, setSite] = useState<SiteView>({ sandbox: false });
  useEffect(() => { api<SiteView>('GET', '/site').then(setSite).catch(() => undefined); }, []);
  return site;
}
export const useSandbox = (): boolean => useSite().sandbox;
