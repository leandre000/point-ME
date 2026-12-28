import 'server-only';
import { readLook, shadeOf, THEMES, themes, type ThemeName } from '@pointme/shared';
import { cookies } from 'next/headers';

const values = (theme: ThemeName) => `color-scheme:${shadeOf(theme)};${Object.entries(themes[theme]).map(([role, colour]) => `--c-${role}:${colour}`).join(';')}`;
/** Every theme, sent with each page. The name on the html element picks one, so the browser can change it without the server. */
export const lookCss = THEMES.map((theme) => `:root[data-theme=${theme}]{${values(theme)}}`).join('');
/** The choice kept in the cookie, so the first byte of a page has the right colours already. */
export const pageTheme = async (): Promise<ThemeName> => readLook((await cookies()).get('pm_look')?.value);
