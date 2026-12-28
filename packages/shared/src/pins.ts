/** Clear colours by day, and by night a style whose words can still be read. Both are free and need no key. */
export const mapStyle = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'fiord' : 'liberty'}`;
/** After this long without a map, the list is the better answer. */
export const MAP_WAIT_MS = 12_000;

export interface Pin { id: string; lat: number; lng: number }
export interface PinGroup<P extends Pin> { id: string; lat: number; lng: number; pins: P[] }

/** Where a place lies on the whole world map, in screen points at this zoom. */
const point = (p: Pin, zoom: number): [number, number] => {
  const size = 512 * 2 ** zoom;
  const s = Math.sin((p.lat * Math.PI) / 180);
  return [((p.lng + 180) / 360) * size, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size];
};

/** Pins that would cover each other become one with a number. `apart` is the room one pin needs, in screen points. */
export function groupPins<P extends Pin>(pins: readonly P[], zoom: number, apart = 52): Array<PinGroup<P>> {
  const groups: Array<{ at: [number, number]; pins: P[] }> = [];
  for (const p of pins) {
    const [x, y] = point(p, zoom);
    const near = groups.find((g) => Math.abs(g.at[0] - x) < apart && Math.abs(g.at[1] - y) < apart);
    if (near) near.pins.push(p); else groups.push({ at: [x, y], pins: [p] });
  }
  return groups.map(({ pins: all }) => ({ id: all.map((p) => p.id).join(), pins: all, lat: all.reduce((s, p) => s + p.lat, 0) / all.length, lng: all.reduce((s, p) => s + p.lng, 0) / all.length }));
}

/** The corners [west, south, east, north] that hold every place, and never less than about two kilometres. */
export function edgesOf(places: ReadonlyArray<{ lat: number; lng: number }>): [number, number, number, number] {
  const side = (all: number[]): [number, number] => { const low = Math.min(...all), high = Math.max(...all), more = Math.max(0, 0.02 - (high - low)) / 2; return [low - more, high + more]; };
  const [south, north] = side(places.map((p) => p.lat)), [west, east] = side(places.map((p) => p.lng));
  return [west, south, east, north];
}

export const PIN_ZOOM = 17;
/** Places are rounded for strangers, so some pins never come apart. Each tap then goes on to the next one. */
export function nextInGroup<P extends Pin>(group: PinGroup<P>, chosen: string | null): string {
  const i = group.pins.findIndex((p) => p.id === chosen);
  return group.pins[(i + 1) % group.pins.length]!.id;
}

/** The person's own map app first, and a web page that works everywhere when there is none. */
export function directionLinks(to: { lat: number; lng: number }, phone: 'ios' | 'android' | 'other'): { app: string; web: string } {
  const at = `${to.lat},${to.lng}`;
  const web = `https://www.google.com/maps/dir/?api=1&destination=${at}`;
  return { web, app: phone === 'ios' ? `https://maps.apple.com/?daddr=${at}` : phone === 'android' ? `geo:${at}?q=${at}` : web };
}
