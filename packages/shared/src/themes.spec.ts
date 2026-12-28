import { describe, expect, it } from 'vitest';
import { barShade, contrast, readLook, shadeOf, THEMES, themes, type Roles } from './themes.js';

/** What stands on what. Words need 4.5 to 1, icons and the borders of controls need 3 to 1 (WCAG 2.2 AA). */
const WORDS: Array<[keyof Roles, keyof Roles]> = [['text', 'background'], ['text', 'surface'], ['text', 'tint'], ['quiet', 'background'], ['quiet', 'surface'], ['onMain', 'main'], ['onGold', 'gold'], ['onAction', 'action'], ['accent', 'surface'], ['accent', 'background'], ['urgent', 'surface'], ['urgent', 'background'], ['urgent', 'urgentSoft'], ['info', 'infoSoft'], ['success', 'surface'], ['success', 'background'], ['background', 'text'], ['onBar', 'bar'], ['barQuiet', 'bar']];
const SHAPES: Array<[keyof Roles, keyof Roles]> = [['edge', 'surface'], ['edge', 'background'], ['accent', 'tint'], ['quiet', 'tint'], ['barMark', 'bar'], ['barLogo', 'bar']];

describe('themes', () => {
  it('measures contrast as WCAG does', () => { expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21); expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1); });
  for (const name of THEMES) it(`${name}: every word and icon can be read`, () => {
    const c = themes[name];
    const weak = [...WORDS.map((p) => [...p, 4.5] as const), ...SHAPES.map((p) => [...p, 3] as const)].filter(([a, b, need]) => contrast(c[a], c[b]) < need).map(([a, b, need]) => `${a} on ${b}: ${contrast(c[a], c[b]).toFixed(2)}, needs ${need}`);
    expect(weak).toEqual([]);
  });
  it('tells the three apart at first sight: their bars differ, and only Dark has a dark page', () => {
    expect(new Set(THEMES.map((x) => themes[x].bar)).size).toBe(3);
    expect(themes.green.bar).toBe('#0B3B2E');
    expect(contrast(themes.green.bar, themes.white.bar)).toBeGreaterThan(7);
  });
  it('keeps danger the same in both light themes', () => { expect(themes.white.urgent + themes.white.urgentSoft).toBe(themes.green.urgent + themes.green.urgentSoft); });
  it('reads a saved choice, and starts with White for anyone new or anything unknown', () => {
    for (const name of THEMES) expect(readLook(name)).toBe(name);
    for (const bad of [null, undefined, '', 'gold.night', '<script>']) expect(readLook(bad)).toBe('white');
    expect(THEMES.map((x) => [x, shadeOf(x), barShade(x)])).toEqual([['white', 'light', 'light'], ['dark', 'dark', 'dark'], ['green', 'light', 'dark']]);
  });
  it('moves people who saved Lake or Clay to White, and lets the others keep what they see', () => {
    for (const old of ['lake.light', 'lake.dark', 'lake.system', 'clay.light', 'clay.dark', 'clay.system', 'pine.system']) expect(readLook(old), old).toBe('white');
    expect([readLook('pine.dark'), readLook('pine.light')]).toEqual(['dark', 'green']);
  });
});
