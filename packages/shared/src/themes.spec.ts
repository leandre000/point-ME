import { describe, expect, it } from 'vitest';
import { contrast, readLook, shadeOf, THEMES, themes, type Roles } from './themes.js';

/** What stands on what. Words need 4.5 to 1, icons and the borders of controls need 3 to 1 (WCAG 2.2 AA). */
const WORDS: Array<[keyof Roles, keyof Roles]> = [['text', 'background'], ['text', 'surface'], ['text', 'tint'], ['quiet', 'background'], ['quiet', 'surface'], ['onMain', 'main'], ['onAction', 'action'], ['accent', 'surface'], ['accent', 'background'], ['urgent', 'surface'], ['urgent', 'background'], ['urgent', 'urgentSoft'], ['info', 'infoSoft'], ['success', 'surface'], ['success', 'background'], ['background', 'text']];
const SHAPES: Array<[keyof Roles, keyof Roles]> = [['edge', 'surface'], ['edge', 'background'], ['accent', 'tint'], ['quiet', 'tint']];

describe('themes', () => {
  it('measures contrast as WCAG does', () => { expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21); expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1); });
  for (const name of THEMES) for (const shade of ['light', 'dark'] as const) it(`${name}, ${shade}: every word and icon can be read`, () => {
    const c = themes[name][shade];
    const weak = [...WORDS.map((p) => [...p, 4.5] as const), ...SHAPES.map((p) => [...p, 3] as const)].filter(([a, b, need]) => contrast(c[a], c[b]) < need).map(([a, b, need]) => `${a} on ${b}: ${contrast(c[a], c[b]).toFixed(2)}, needs ${need}`);
    expect(weak).toEqual([]);
  });
  it('keeps danger the same in every theme', () => { for (const shade of ['light', 'dark'] as const) expect(new Set(THEMES.map((n) => themes[n][shade].urgent + themes[n][shade].urgentSoft)).size).toBe(1); });
  it('reads a saved choice, and falls back for anything else', () => {
    expect(readLook('lake.dark')).toEqual({ theme: 'lake', mode: 'dark' });
    for (const bad of [null, '', 'gold.night', '<script>']) expect(readLook(bad)).toEqual({ theme: 'pine', mode: 'system' });
    expect([shadeOf('system', 'dark'), shadeOf('system', null), shadeOf('light', 'dark')]).toEqual(['dark', 'light', 'light']);
  });
});
