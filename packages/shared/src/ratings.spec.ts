import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from './domain.js';
import { isNewer } from './ratings.js';

const file = (name: string) => JSON.parse(readFileSync(new URL(`../../../apps/mobile/${name}`, import.meta.url), 'utf8'));

describe('the newest app', () => {
  it.each([['1.9.0', '1.10.0', true], ['1.19.0', '2.0.0', true], ['1.19.0', '1.19.1', true], ['1.19.0', '1.19.0', false], ['1.20.0', '1.19.9', false], ['1.19', '1.19.0', false]])('%s then %s: %s', (mine, latest, newer) => { expect(isNewer(mine, latest)).toBe(newer); });
  it('is the version that is built', () => { expect([file('app.json').expo.version, file('package.json').version]).toEqual([APP_VERSION, APP_VERSION]); });
});
