/** What was typed is searched as it is: % and _ mean themselves. */
export const like = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;
