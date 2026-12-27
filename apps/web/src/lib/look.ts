import 'server-only';
import { colors, readLook, themes, type Shade, type ThemeName } from '@pointme/shared';
import { cookies } from 'next/headers';

const values = (theme: ThemeName, shade: Shade) => `color-scheme:${shade};--c-logo:${shade === 'dark' ? colors.hivis : colors.pine};${Object.entries(themes[theme][shade]).map(([role, colour]) => `--c-${role}:${colour}`).join(';')}`;
/** The chosen colours, sent with the page itself. Nothing has to run first, so the wrong ones never show. */
export async function lookCss(): Promise<string> {
  const { theme, mode } = readLook((await cookies()).get('pm_look')?.value);
  if (mode !== 'system') return `:root{${values(theme, mode)}}`;
  return `:root{${values(theme, 'light')}}@media (prefers-color-scheme:dark){:root{${values(theme, 'dark')}}}`;
}
