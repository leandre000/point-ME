import type { MetadataRoute } from 'next';
const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
export default function sitemap(): MetadataRoute.Sitemap { return ['', '/get', '/help', '/contact', '/plan', '/gold', '/privacy', '/terms', '/delete-account', '/security'].map((path) => ({ url: `${site}${path}`, alternates: { languages: Object.fromEntries(['rw', 'en', 'fr'].map((l) => [l, `${site}${path || '/'}?lang=${l}`])) } })); }
