/**
 * The Kinyarwanda review sheet (docs/BLOCKERS.md, B6).
 *   node scripts/kinyarwanda.mjs export   writes docs/kinyarwanda-review.csv and keeps corrections already typed in it
 *   node scripts/kinyarwanda.mjs check    fails when a text is missing in a language or the sheet is out of date (CI)
 *   node scripts/kinyarwanda.mjs import   puts the approved corrections into the code. Add --dry to only look
 */
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const HEAD = ['key', 'where it appears', 'English', 'current Kinyarwanda', 'correction', 'approved'];
const LANGS = ['en', 'rw', 'fr'];
/** Words people may type in a search. They are never shown, so there is nothing to review. */
const HIDDEN = new Set(['keywords', 'words']);
/** The texts people see most: first screens, posting a job, choosing, working. They come first in the sheet. */
const MOST_SEEN = ['text.tagline', 'text.intro', 'site.lead', 'site.search', 'site.go', 'text.signIn', 'text.signInHint', 'text.emailCode', 'text.joinNew', 'text.forgotPassword', 'text.passwordHint', 'text.sendCode', 'text.needHelp', 'text.offerHelp', 'text.describe', 'text.ownWords', 'text.kindOfWork', 'text.when', 'text.wouldPay', 'text.guideHint', 'text.exactPlace', 'text.placeHint', 'text.post', 'text.asking',
  'text.statusOpen', 'text.offers', 'text.chooseWho', 'text.accept', 'text.confirmAccept', 'text.statusMatched', 'text.call', 'text.chat', 'text.done', 'text.bothConfirm', 'text.howWasIt', 'text.sendReview', 'text.jobsNear', 'text.offerSkills', 'text.offerSkillsHint', 'text.sendOffer', 'text.plan', 'text.alerts', 'text.waking', 'text.safety'];
const rank = (key) => { const i = MOST_SEEN.indexOf(key.replace(/^[^:]*:/, '')); return i < 0 ? MOST_SEEN.length : i; };
const slash = (p) => p.replaceAll('\\', '/');
const marks = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const plainString = (n) => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);
const bare = (n) => { while (n && (ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isParenthesizedExpression(n))) n = n.expression; return n; };
const nameOf = (p) => (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null);

/** Finds each text in one file: `[English, Kinyarwanda, French]`, and `{ en, rw, fr }` with anything inside. */
export function readTexts(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const rows = []; const problems = [];
  // Days and months moved to their own file. Their names on the sheet stay, so corrections already written still fit.
  const short = file.replace(/^.*?src\//, '').replace(/\.tsx?$/, '').replace(/^components\//, '').replace(/^say$/, 'i18n');
  const add = (path, nodes) => {
    const key = `${short}:${path.join('.')}`;
    const [en, rw, fr] = nodes.map((n) => n?.text ?? '');
    for (const [i, lang] of LANGS.entries()) if (!nodes[i]?.text.trim()) problems.push(`${key} has no ${lang} text`);
    for (const [lang, s] of [['rw', rw], ['fr', fr]]) if (s && marks(s) !== marks(en)) problems.push(`${key} (${lang}) must use the same {names} as the English`);
    rows.push({ key, en, rw, start: nodes[1]?.getStart(tree) ?? 0, end: nodes[1]?.getEnd() ?? 0, file });
  };
  // The three languages have the same shape, so they are walked side by side.
  const walk = (path, raw) => {
    const [a, b, c] = raw.map(bare);
    if (!a) return;
    if (plainString(a)) { add(path, [a, b && plainString(b) ? b : undefined, c && plainString(c) ? c : undefined]); return; }
    if (ts.isTemplateExpression(a)) { problems.push(`${short}:${path.join('.')} is built from pieces. Use {names} so it can be reviewed`); return; }
    if (ts.isArrayLiteralExpression(a)) {
      for (const n of [b, c]) if (!n || !ts.isArrayLiteralExpression(n) || n.elements.length !== a.elements.length) { problems.push(`${short}:${path.join('.')} has a different number of parts in one language`); return; }
      a.elements.forEach((e, i) => walk([...path, String(i + 1)], [e, b.elements[i], c.elements[i]]));
    } else if (ts.isObjectLiteralExpression(a)) for (const p of a.properties) {
      const name = nameOf(p); if (!name || !ts.isPropertyAssignment(p)) continue;
      const same = (n) => (n && ts.isObjectLiteralExpression(n) ? n.properties.find((q) => nameOf(q) === name)?.initializer : undefined);
      walk([...path, name], [p.initializer, same(b), same(c)]);
    }
  };
  const visit = (n, path) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) path = [...path, n.name.text];
    if (ts.isPropertyAssignment(n)) { const name = nameOf(n); if (name && HIDDEN.has(name)) return; if (name) path = [...path, name]; }
    if (ts.isObjectLiteralExpression(n)) {
      const by = Object.fromEntries(n.properties.filter(ts.isPropertyAssignment).map((p) => [nameOf(p), p.initializer]));
      if (by.en && by.rw && by.fr && !['LOCALE_NAMES', 'COLUMN'].includes(path[0])) { walk(path, [by.en, by.rw, by.fr]); return; }
      const id = by.id && plainString(bare(by.id)) ? bare(by.id).text : null; if (id) path = [...path, id];
    }
    // Only the two shared files write a text as a list of three.
    if (ts.isArrayLiteralExpression(n) && /shared\/src\/(i18n|help)\.ts$/.test(file) && n.elements.length === 3 && n.elements.every(plainString) && path.length > 1 && path[0] !== 'LOCALE_NAMES') { walk(path, [...n.elements]); return; }
    ts.forEachChild(n, (c) => visit(c, path));
  };
  visit(tree, []);
  return { rows, problems };
}

/** Words written straight into a screen are not translated. Staff pages are in English on purpose (D12). */
export function looseText(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX); const found = [];
  const NAMES = /PointMe|Google|RWF|Admin|MTN|MoMo/g;
  const visit = (n) => { if (ts.isJsxText(n) && /\p{L}{3,}/u.test(n.text.replace(NAMES, '').replace(/&\w+;/g, ''))) found.push(`${file}: "${n.text.trim().slice(0, 50)}" is written in the page, not in the language files`); ts.forEachChild(n, visit); };
  visit(tree); return found;
}

const cell = (s) => (/[",;\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
/** The mark at the start makes Excel read the accents correctly. */
export const toCsv = (rows) => `\uFEFF${[HEAD, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
/** Excel in French saves with semicolons, so both are read. */
export function fromCsv(raw) {
  const s = raw.replace(/^\uFEFF/, ''); const by = s.slice(0, s.indexOf('\n')).includes(';') ? ';' : ',';
  const rows = [[]]; let value = ''; let inside = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inside) { if (c !== '"') value += c; else if (s[i + 1] === '"') { value += '"'; i++; } else inside = false; }
    else if (c === '"') inside = true;
    else if (c === by) { rows.at(-1).push(value); value = ''; }
    else if (c === '\n') { rows.at(-1).push(value.replace(/\r$/, '')); value = ''; rows.push([]); }
    else value += c;
  }
  if (value || rows.at(-1).length) rows.at(-1).push(value);
  return rows.filter((r) => r.length > 1);
}

const YES = /^(yes|y|yego|oui|ok|x|1|true)$/i;
/** Decides what each approved line does. A line that cannot be trusted is reported and changes nothing. */
export function plan(sheet, texts) {
  const now = new Map(texts.map((r) => [r.key, r])); const changes = []; const problems = [];
  for (const [key = '', , , current = '', correction = '', approved = ''] of sheet.slice(1)) {
    const text = now.get(key); const fixed = correction.trim();
    if (!YES.test(approved.trim()) || !fixed) continue;
    if (!text) problems.push(`${key}: this text is no longer in the app`);
    else if (fixed === text.rw) continue;
    else if (current.trim() !== text.rw.trim()) problems.push(`${key}: the text in the app changed after this sheet was made. Export again`);
    else if (marks(fixed) !== marks(text.en)) problems.push(`${key}: keep ${marks(text.en) || 'no'} {names} exactly as in the English`);
    else if (/[<>`\\]|\$\{/.test(fixed)) problems.push(`${key}: remove the signs < > \` \\`);
    else changes.push({ ...text, fixed });
  }
  return { changes, problems };
}
/** Works from the end of the file, so earlier places do not move. */
export const apply = (source, changes) => changes.toSorted((a, b) => b.start - a.start).reduce((s, c) => `${s.slice(0, c.start)}'${c.fixed.replaceAll("'", '’')}'${s.slice(c.end)}`, source);

/** Which screens use a text, in words a reviewer understands. */
function places(files) {
  const pages = files.filter((f) => /^apps\/(web|mobile|api)\/src/.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);
  const screen = (f) => { const [, app, path] = f.match(/^apps\/(\w+)\/src\/(.*)\.tsx?$/); return `${{ web: 'website', mobile: 'phone app', api: 'message' }[app]}: ${path.replace(/^app\//, '').replace(/\/?(page|route)$/, '') || 'home'}`; };
  return (r) => {
    const [file, path] = r.key.split(':');
    if (file === 'catalog') return 'list of services';
    if (file === 'help') return 'help assistant and Help page';
    if (file !== 'i18n') return `website: ${file.replace(/^app\//, '').replace(/\/?(page|content)$/, '')}`;
    const key = path.replace(/^text\./, '');
    if (key.startsWith('error.')) return 'error message';
    const found = pages.filter(([, s]) => s.includes(`'${key}'`)).map(([f]) => screen(f));
    return found.length ? found.slice(0, 3).join(' | ') : 'shared';
  };
}

function main(mode, dry) {
  const sheetPath = 'docs/kinyarwanda-review.csv';
  const files = globSync(['packages/shared/src/**/*.ts', 'apps/{web,mobile,api}/src/**/*.{ts,tsx}']).map(slash).filter((f) => !/\.spec\.|\.d\.ts$/.test(f)).toSorted();
  const read = files.map((f) => readTexts(f, readFileSync(f, 'utf8')));
  const texts = read.flatMap((r) => r.rows).toSorted((a, b) => rank(a.key) - rank(b.key));
  const problems = [...read.flatMap((r) => r.problems), ...files.filter((f) => f.endsWith('.tsx') && !f.includes('/admin/') && !/\/components\/staff[/.]|\(tabs\)\/(support|reports)\.tsx/.test(f)).flatMap((f) => looseText(f, readFileSync(f, 'utf8')))];
  const seen = new Set(); for (const r of texts) { if (seen.has(r.key)) problems.push(`${r.key} is used twice`); seen.add(r.key); }
  const old = existsSync(sheetPath) ? fromCsv(readFileSync(sheetPath, 'utf8')) : [];
  const typed = new Map(old.slice(1).map((r) => [r[0], r]));
  const where = places(files);
  // A correction stays only while the text it corrects is the same.
  const sheet = toCsv(texts.map((r) => { const was = typed.get(r.key); const keep = was && was[3] === r.rw; return [r.key, where(r), r.en, r.rw, keep ? was[4] ?? '' : '', keep ? was[5] ?? '' : '']; }));
  if (mode === 'export') { writeFileSync(sheetPath, sheet); console.log(`${texts.length} texts written to ${sheetPath}`); }
  if (mode === 'check' && toCsv(old.slice(1)) !== sheet) problems.push('docs/kinyarwanda-review.csv is out of date. Run: node scripts/kinyarwanda.mjs export');
  if (mode === 'import') {
    const p = plan(old, texts); problems.push(...p.problems);
    for (const c of p.changes) console.log(`${c.key}\n  - ${c.rw}\n  + ${c.fixed}`);
    if (!dry) for (const f of new Set(p.changes.map((c) => c.file))) writeFileSync(f, apply(readFileSync(f, 'utf8'), p.changes.filter((c) => c.file === f)));
    console.log(`${p.changes.length} corrections ${dry ? 'would be' : 'were'} put into the code.${dry ? '' : ' Now run: node scripts/kinyarwanda.mjs export'}`);
  }
  if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; } else if (mode === 'check') console.log(`${texts.length} texts, each in ${LANGS.length} languages`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv[2], process.argv.includes('--dry'));
