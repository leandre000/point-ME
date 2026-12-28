/**
 * Reads the reports of the ZAP scan. A finding stops the pipeline when it is medium or worse and not in the list below.
 * node scripts/zap.mjs report.json ...
 */
import { readFileSync } from 'node:fs';

/** Known, with the reason. The number is ZAP's own for the rule. */
export const ACCEPTED = {
  10055: ['script-src unsafe-inline', 'style-src unsafe-inline'], // Next.js writes small scripts and styles into the page (docs/THREATS.md).
  10098: ['cross-domain misconfiguration'], // Vercel lets every website load our public style and script files. The API does not: see attack.mjs.
  10202: ['absence of anti-csrf tokens'], // Our forms are sent as JSON, and the server refuses every other website with 403: attack.mjs tries three.
};
const RISK = ['info', 'low', 'medium', 'high'];
export function findings(report) {
  return (report.site ?? []).flatMap((s) => (s.alerts ?? []).map((a) => ({
    rule: Number(a.pluginid), name: a.alert, risk: Number(a.riskcode), count: Number(a.count), where: a.instances?.[0] ? `${a.instances[0].method} ${a.instances[0].uri}` : s['@name'],
    accepted: (ACCEPTED[a.pluginid] ?? []).some((x) => a.alert.toLowerCase().includes(x)),
  })));
}
export const stops = (f) => f.risk >= 2 && !f.accepted;

if (process.argv[1]?.endsWith('zap.mjs')) {
  const all = process.argv.slice(2).flatMap((file) => findings(JSON.parse(readFileSync(file, 'utf8'))));
  if (process.argv.length < 3) throw new Error('Name at least one report.');
  for (const f of all.sort((a, b) => b.risk - a.risk)) console.log(`${stops(f) ? 'STOP' : 'ok  '} ${RISK[f.risk]}: ${f.name} (${f.rule}), ${f.count}x${f.accepted ? ', known' : ''}. ${f.where}`);
  const bad = all.filter(stops).length;
  console.log(bad ? `${bad} to fix` : 'Nothing medium or worse that is new');
  process.exit(bad ? 1 : 0);
}
