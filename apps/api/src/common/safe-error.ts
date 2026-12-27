/**
 * What the log may keep of an error. A message can hold what somebody typed, above all from the database,
 * so quoted words, addresses and long numbers go, and a database error keeps only its code and its rule.
 */
export function safeError(e: unknown): { name: string; code?: string; rule?: string; message?: string; at?: string[] } {
  if (!(e instanceof Error)) return { name: 'NotAnError' };
  const { code, constraint } = e as { code?: unknown; constraint?: unknown };
  const at = (e.stack ?? '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('at ')).slice(0, 8);
  const known = { name: e.name, ...(typeof code === 'string' ? { code } : {}), ...(typeof constraint === 'string' ? { rule: constraint } : {}), at };
  if (e.name === 'QueryFailedError') return known;
  return { ...known, message: e.message.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '"…"').replace(/\S+@\S+/g, '…').replace(/\+?\d(?: ?\d){3,}/g, '#').slice(0, 200) };
}
