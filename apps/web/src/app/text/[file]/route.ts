import { LOCALES, textsOf, type Locale } from '@pointme/shared';

/** Every text of one language, as a script the browser can keep. The address has the release in it, so a new release is a new file. */
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => LOCALES.map((l) => ({ file: `${l}.js` }));
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const l = (await params).file.slice(0, -3) as Locale;
  const kept = process.env.VERCEL_GIT_COMMIT_SHA ? 'public, max-age=31536000, immutable' : 'no-cache';
  return new Response(`(globalThis.pmText??={}).${l}=${JSON.stringify(textsOf(l))}`, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': kept } });
}
