import { useSyncExternalStore } from 'react';

/** Room for three columns. The side columns are not built at all on a phone, so they cost no requests there. */
const QUERY = '(min-width: 1280px)';
const watch = (change: () => void) => { const m = matchMedia(QUERY); m.addEventListener('change', change); return () => m.removeEventListener('change', change); };
export const useWide = () => useSyncExternalStore(watch, () => matchMedia(QUERY).matches, () => false);
