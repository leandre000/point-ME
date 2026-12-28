import 'server-only';
import { colors, readLook, shadeOf, themes, type ThemeName } from '@pointme/shared';
import { cookies } from 'next/headers';

const values = (theme: ThemeName) => `color-scheme:${shadeOf(theme)};--c-logo:${theme === 'dark' ? colors.hivis : colors.pine};${Object.entries(themes[theme]).map(([role, colour]) => `--c-${role}:${colour}`).join(';')}`;
/** The chosen colours, sent with the page itself. Nothing has to run first, so the wrong ones never show. */
export async function lookCss(): Promise<string> { return `:root{${values(readLook((await cookies()).get('pm_look')?.value))}}`; }
