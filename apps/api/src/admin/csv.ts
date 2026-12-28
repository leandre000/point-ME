/** One cell. A sheet would run a text that starts like a formula, so that text gets a mark in front. */
const cell = (v: unknown): string => {
  const s = v === null || v === undefined ? '' : String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) && typeof v === 'string' ? `'${s}` : s).replaceAll('"', '""')}"`;
};
export function csv(rows: readonly object[]): string {
  if (!rows[0]) return '';
  const names = Object.keys(rows[0]);
  return [names.map(cell).join(','), ...rows.map((r) => names.map((n) => cell((r as Record<string, unknown>)[n])).join(','))].join('\r\n');
}
