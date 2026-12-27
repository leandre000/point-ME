import { z } from 'zod';

/** What an app says when it fails: where, and the kind of error. Never what someone wrote, saw or searched for. */
const kind = z.string().max(500).transform((s) => /^[A-Za-z]{1,40}/.exec(s)?.[0] ?? 'Error');
export const maskPlace = (s: string) => s.split(/[?#]/)[0]!.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id').replace(/\d{4,}/g, '#').replace(/[^\w/:().#-]/g, '').slice(0, 120) || '/';
export const problemSchema = z.object({
  source: z.enum(['web', 'app']),
  what: kind,
  place: z.string().max(500).transform(maskPlace),
  requestId: z.uuid().nullish(),
  version: z.string().regex(/^[\w.-]{1,20}$/),
});
export type ProblemInput = z.infer<typeof problemSchema>;

let failed: string | null = null;
/** The last request the server could not answer, so a report from the app can be matched with the server's own. */
export const noteFailedRequest = (id: unknown) => { failed = typeof id === 'string' ? id : null; };
export const failedRequest = () => failed;
