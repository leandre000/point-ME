import type { Href } from 'expo-router';

/** What a new person came for. The sign-in screen closes when the account is ready, so the home screen opens the page. */
let first: Href | null = null;
export const setFirst = (to: Href | null) => { first = to; };
/** Works once. */
export function takeFirst(): Href | null { const to = first; first = null; return to; }
