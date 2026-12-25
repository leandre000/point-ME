// MapLibre draws tiles in a worker that it loads from a real file, and Next.js does not publish that file by itself.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const from = join(dirname(createRequire(import.meta.url).resolve('maplibre-gl/package.json')), 'dist/maplibre-gl-worker.mjs');
const to = join(import.meta.dirname, '../public');
mkdirSync(to, { recursive: true });
copyFileSync(from, join(to, 'map-worker.mjs'));
