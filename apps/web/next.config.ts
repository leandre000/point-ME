import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

/** Next.js adds small inline scripts, so script-src allows them. Everything else is limited to us and the map tiles. */
const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "media-src 'self' blob:", "font-src 'self'", "connect-src 'self' https://tiles.openfreemap.org", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
if (process.env.NODE_ENV === 'production') securityHeaders.push({ key: 'Content-Security-Policy', value: csp });

/** The release that is running. The live check waits until it sees its own. */
const version = (process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7);
securityHeaders.push({ key: 'X-Version', value: version });

const config: NextConfig = {
  env: { PUBLIC_VERSION: version },
  poweredByHeader: false,
  transpilePackages: ['@pointme/shared'],
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
};
export default config;
