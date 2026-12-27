/**
 * Stops code that hides. On 26 December 2026 someone added code far to the right of a normal line, where a review does not show it.
 * It reads the files Git knows, and runs before any package or script of the project does.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CODE = /\.(?:[cm]?[jt]sx?|json|ya?ml|sh|toml|html|css|md)$|(?:^|\/)(?:Dockerfile|\.npmrc|\.gitattributes|\.gitmodules)$/;
/** These run by themselves on somebody's computer or in the pipeline. */
const RUNS_ALONE = ['preinstall', 'install', 'postinstall', 'prepare', 'prepublish', 'preprepare', 'postprepare'];

export function problemsIn(path, text) {
  const found = [];
  text.split('\n').forEach((line, i) => {
    const at = `${path}:${i + 1}`;
    if (/\S[ \t]{60,}\S/.test(line) || /^[ \t]{200,}\S/.test(line)) found.push(`${at} has text far to the right, out of sight`);
    // Marks that change how a line reads, such as right-to-left overrides.
    if (/[\u202a-\u202e\u2066-\u2069\u200b\ufeff]/.test(i === 0 ? line.replace(/^\ufeff/, '') : line)) found.push(`${at} has an invisible character`);
    if (/\.(?:[cm]?[jt]sx?)$/.test(path) && /\beval\s*\(|new Function\s*\(|global\[['"]!['"]\]|\\x[0-9a-f]{2}\\x[0-9a-f]{2}\\x[0-9a-f]{2}/i.test(line)) found.push(`${at} runs or hides code as text`);
  });
  if (/(?:^|\/)package\.json$/.test(path)) for (const name of RUNS_ALONE) if (JSON.parse(text).scripts?.[name]) found.push(`${path} runs "${name}" by itself`);
  if (/(?:^|\/)\.vscode\/tasks\.json$/.test(path) && text.includes('folderOpen')) found.push(`${path} runs when somebody opens the folder`);
  return found;
}

if (process.argv[1]?.endsWith('guard.mjs')) {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter((f) => CODE.test(f) && !f.endsWith('guard.mjs') && !f.endsWith('guard.test.mjs'));
  const found = files.flatMap((f) => problemsIn(f, readFileSync(f, 'utf8')));
  for (const line of found) console.error(line);
  console.log(`${files.length} files read, ${found.length} problems`);
  if (found.length) process.exit(1);
}
