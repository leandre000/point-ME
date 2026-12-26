import 'server-only';
import { LOCALES, type Locale } from '@pointme/shared';
import { cookies, headers } from 'next/headers';

const known = (l: string | undefined): l is Locale => LOCALES.includes(l as Locale);
/** The person's own choice first, then the browser's language, then English. */
export async function pageLocale(): Promise<Locale> {
  const asked = (await headers()).get('x-pm-lang') ?? undefined; // From `?lang=`, see proxy.ts.
  if (known(asked)) return asked;
  const chosen = (await cookies()).get('pm_lang')?.value;
  if (known(chosen)) return chosen;
  const accepted = ((await headers()).get('accept-language') ?? '').split(',').map((l) => l.trim().slice(0, 2).toLowerCase());
  return accepted.find(known) ?? 'en';
}
