import { SUPPORT_EMAIL, WEB_URL } from '@pointme/shared';

export const dynamic = 'force-dynamic';
/** The place where people who look for weak spots expect to find whom to write to (RFC 9116). It must name a day on which it ends. */
export function GET() {
  const until = new Date(Date.now() + 180 * 86_400_000).toISOString().replace(/\.\d+Z$/, 'Z');
  return new Response(`Contact: mailto:${SUPPORT_EMAIL}\nExpires: ${until}\nPreferred-Languages: en, fr, rw\nPolicy: ${WEB_URL}/security\nCanonical: ${WEB_URL}/.well-known/security.txt\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
