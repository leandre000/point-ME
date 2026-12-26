import type { MetadataRoute } from 'next';
/** Lets an iPhone or a computer add PointMe to its home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'PointMe', short_name: 'PointMe', description: 'Skilled people near you in Kigali.', start_url: '/app', scope: '/', display: 'standalone', background_color: '#0B3B2E', theme_color: '#0B3B2E', icons: [{ src: '/app/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
}
