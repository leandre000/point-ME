import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, fromCsv, looseText, plan, readTexts, toCsv } from './kinyarwanda.mjs';

const FILE = 'packages/shared/src/i18n.ts';
const CODE = `const text = {\n  hello: ['Hello {name}', 'Muraho {name}', 'Bonjour {name}'],\n  bye: ['Bye', 'Murabeho', 'Au revoir'],\n} as const;`;
const HEAD = ['key', 'where it appears', 'English', 'current Kinyarwanda', 'correction', 'approved'];
const line = (key, current, correction, approved) => [key, '', '', current, correction, approved];

test('finds lists, objects and what is inside them, but not search words', () => {
  assert.deepEqual(readTexts(FILE, CODE).rows.map((r) => [r.key, r.rw]), [['i18n:text.hello', 'Muraho {name}'], ['i18n:text.bye', 'Murabeho']]);
  const site = readTexts('apps/web/src/site.ts', `const s = { en: { a: 'A', list: [['q', 'w']] }, rw: { a: 'B', list: [['r', 't']] }, fr: { a: 'C', list: [['y', 'u']] } }; const c = [{ id: 'x', label: { en: 'E', rw: 'R', fr: 'F' }, keywords: ['a', 'b', 'c'] }];`);
  assert.deepEqual(site.rows.map((r) => [r.key, r.rw]), [['site:s.a', 'B'], ['site:s.list.1.1', 'r'], ['site:s.list.1.2', 't'], ['site:c.x.label', 'R']]);
  assert.deepEqual(site.problems, []);
});
test('fails on a missing text, a lost {name}, a missing part and words written in a page', () => {
  const problems = (s) => readTexts('apps/web/src/a.ts', s).problems.length;
  assert.equal(problems(`const a = { en: 'x', rw: '', fr: 'z' };`), 1);
  assert.equal(problems(`const a = { en: { k: 'x', m: 'y' }, rw: { k: 'x' }, fr: { k: 'x', m: 'y' } };`), 1);
  assert.equal(problems(`const a = { en: 'Hi {n}', rw: 'Hi', fr: 'Hi {n}' };`), 1);
  assert.equal(problems(`const a = { en: ['x', 'y'], rw: ['x'], fr: ['x', 'y'] };`), 1);
  assert.equal(looseText('a.tsx', 'const A = () => <p>Hello there</p>;').length, 1);
  assert.equal(looseText('a.tsx', 'const A = () => <p>PointMe {t("x")} / 5</p>;').length, 0);
});
test('a sheet survives being saved, also with semicolons as Excel does in French', () => {
  const rows = [['k', 'page', 'Say "hi", then go', 'Vuga', 'umurongo\nwa kabiri; yego', 'yes']];
  assert.deepEqual(fromCsv(toCsv(rows)), [HEAD, ...rows]);
  assert.deepEqual(fromCsv('\uFEFFkey;where\r\na;"b;c"\r\n'), [['key', 'where'], ['a', 'b;c']]);
});
test('puts in only what was approved, and nothing else moves', () => {
  const { rows } = readTexts(FILE, CODE);
  const p = plan([HEAD, line('i18n:text.hello', 'Muraho {name}', 'Mwiriwe {name}', 'Yego'), line('i18n:text.bye', 'Murabeho', "N'ejo", 'yes')], rows);
  assert.deepEqual(p.problems, []);
  assert.equal(apply(CODE, p.changes), CODE.replace('Muraho', 'Mwiriwe').replace('Murabeho', 'N’ejo'));
  assert.equal(plan([HEAD, line('i18n:text.bye', 'Murabeho', 'Turaza', ''), line('i18n:text.bye', 'Murabeho', '', 'yes')], rows).changes.length, 0);
});
test('refuses a correction it cannot trust', () => {
  const { rows } = readTexts(FILE, CODE);
  const p = plan([HEAD, line('i18n:text.hello', 'Muraho {name}', 'Mwiriwe', 'yes'), line('i18n:text.bye', 'an older text', 'Turaza', 'yes'), line('i18n:text.gone', 'x', 'y', 'yes'), line('i18n:text.bye', 'Murabeho', '<b>Turaza</b>', 'yes')], rows);
  assert.equal(p.changes.length, 0); assert.equal(p.problems.length, 4);
});
test('words we replaced do not come back (docs/kinyarwanda-words.md)', () => {
  const texts = ['i18n', 'help', 'catalog'].flatMap((f) => { const file = `packages/shared/src/${f}.ts`; return readTexts(file, readFileSync(file, 'utf8')).rows; });
  assert.ok(texts.length > 400);
  const old = /amaboko meza|gukanguka|ubumenyi|gafungwa|abakozi ba PointMe|itsinda ryacu/i;
  assert.deepEqual(texts.filter((r) => old.test(r.rw)).map((r) => r.key), []);
});
