import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problemsIn } from './guard.mjs';

test('finds code that hides', () => {
  assert.equal(problemsIn('a.ts', `export default config;${' '.repeat(120)}start();`).length, 1);
  assert.equal(problemsIn('a.ts', `const a = 1;\n${' '.repeat(300)}start();`).length, 1);
  assert.equal(problemsIn('a.ts', 'const a = "\u202e";').length, 1);
  assert.equal(problemsIn('a.js', 'eval(text)').length, 1);
  assert.equal(problemsIn('a.js', String.raw`const x = "\x68\x65\x6c"`).length, 1);
  assert.equal(problemsIn('x/package.json', '{"scripts":{"postinstall":"node x"}}').length, 1);
  assert.equal(problemsIn('.vscode/tasks.json', '{"runOn":"folderOpen"}').length, 1);
});
test('leaves ordinary code alone', () => {
  assert.deepEqual(problemsIn('a.ts', 'const a = 1; // evaluate(this)\n    return a;'), []);
  assert.deepEqual(problemsIn('package.json', '{"scripts":{"build":"tsc"}}'), []);
});
