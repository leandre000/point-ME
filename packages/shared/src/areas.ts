import { plain } from './catalog.js';
import { distanceKm } from './domain.js';

/**
 * Neighbourhoods of Kigali, (c) OpenStreetMap contributors (ODbL), read once on 28 December 2026. Kept here so that nobody's
 * search for a place leaves PointMe. A name without a place in the open data has the middle of its bus stops.
 */
const LIST: ReadonlyArray<readonly [string, number, number]> = [
  ['Batsinda', -1.9045, 30.0793], ['Biryogo', -1.9655, 30.0625], ['Bumbogo', -1.8784, 30.157], ['Busanza', -1.9991, 30.1456], ['Butamwa', -2.0286, 30.0245],
  ['Gacuriro', -1.9255, 30.0963], ['Gahanga', -2.024, 30.1068], ['Gatsata', -1.8964, 30.0569], ['Giporoso', -1.9615, 30.1205], ['Gishushu', -1.9534, 30.1019],
  ['Gisozi', -1.9204, 30.0609], ['Gitega', -1.9596, 30.0594], ['Kabeza', -1.9711, 30.1254], ['Kabuga', -1.9792, 30.2266], ['Kacyiru', -1.9369, 30.0788],
  ['Kagarama', -1.9929, 30.1148], ['Kagugu', -1.913, 30.0857], ['Kanombe', -1.9617, 30.1465], ['Kanyinya', -1.9156, 30.0026], ['Karuruma', -1.9033, 30.0518],
  ['Kibagabaga', -1.9343, 30.1179], ['Kicukiro', -1.9854, 30.1036], ['Kimicanga', -1.947, 30.0757], ['Kimihurura', -1.9528, 30.0818], ['Kimironko', -1.9426, 30.1382],
  ['Kimisagara', -1.9511, 30.0469], ['Kinamba', -1.9325, 30.0626], ['Kinyinya', -1.918, 30.1124], ['Kiyovu', -1.9497, 30.0659], ['Masaka', -1.9963, 30.192],
  ['Muhima', -1.9377, 30.0563], ['Murindi', -1.9717, 30.1764], ['Ndera', -1.9346, 30.174], ['Nyabugogo', -1.9418, 30.0449], ['Nyacyonga', -1.8682, 30.0847],
  ['Nyamirambo', -1.9639, 30.0599], ['Nyanza', -2.0004, 30.0946], ['Nyarugenge', -1.9509, 30.0589], ['Remera', -1.9575, 30.1209], ['Rubirizi', -1.9794, 30.1339],
  ['Rugando', -1.9579, 30.0957], ['Rwandex', -1.9692, 30.0874], ['Samuduha', -1.9831, 30.1324], ['Zindiro', -1.9288, 30.1385],
];
export interface Area { name: string; lat: number; lng: number }
export const AREAS: readonly Area[] = LIST.map(([name, lat, lng]) => ({ name, lat, lng }));

const NEAR_KM = 1.5;
/** The neighbourhood in words, or nothing when no known one is close. */
export function nearestArea(p: { lat: number; lng: number }): string | null {
  const [best] = AREAS.map((a) => ({ name: a.name, km: distanceKm(a, p) })).sort((a, b) => a.km - b.km);
  return best && best.km <= NEAR_KM ? best.name : null;
}
/** The start of a name first, then any part of it. */
export function searchAreas(query: string): Area[] {
  const q = plain(query);
  if (q.length < 2) return [];
  const at = (a: Area) => plain(a.name).indexOf(q);
  return AREAS.filter((a) => at(a) >= 0).sort((a, b) => Number(at(a) > 0) - Number(at(b) > 0)).slice(0, 5);
}
