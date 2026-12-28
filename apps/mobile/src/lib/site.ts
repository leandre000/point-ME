import { askUntilAnswered, type SiteView } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { api } from './api';

/** Whether Google is switched on, and whether payments are pretend. Google stays hidden until the server answers. */
export function useSite(): SiteView {
  const [site, setSite] = useState<SiteView>({ sandbox: false });
  useEffect(() => askUntilAnswered(() => api<SiteView>('GET', '/site'), setSite), []);
  return site;
}
export const useSandbox = (): boolean => useSite().sandbox;
