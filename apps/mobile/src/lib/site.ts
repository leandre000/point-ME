import type { SiteView } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { api } from './api';

/** True when the server says SMS and payments are pretend, so the app can say so. */
export function useSandbox(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => { api<SiteView>('GET', '/site').then((s) => setOn(s.sandbox)).catch(() => undefined); }, []);
  return on;
}
