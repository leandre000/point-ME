export type Tab = 'home' | 'jobs' | 'alerts' | 'account';
/** Longer addresses first. Every page behind the sign-in belongs to exactly one tab. */
const PLACES: Array<[string, Tab]> = [
  ['/app/work/profile', 'account'], ['/app/work/details', 'account'], ['/app/work', 'jobs'], ['/app/jobs', 'jobs'],
  ['/app/alerts', 'alerts'], ['/app/account', 'account'], ['/app/verify', 'account'], ['/app/invite', 'account'], ['/plan', 'account'], ['/gold', 'account'], ['/admin', 'home'],
];
/** Home also holds what a client does: ask for help, search, and look at a person. */
export const tabOf = (path: string): Tab => PLACES.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? 'home';
