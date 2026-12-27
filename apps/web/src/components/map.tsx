'use client';
import { KIGALI } from '@pointme/shared';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';

export type Spot = { lat: number; lng: number };
/** OpenFreeMap tiles: free, no key, no per-load billing. */
export function MapPicker({ value, onChange, label }: { value: Spot | null; onChange: (s: Spot) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const place = useRef<(s: Spot) => void>(() => undefined);
  const cb = useRef(onChange);
  const first = useRef(value);
  useEffect(() => { cb.current = onChange; }, [onChange]);
  useEffect(() => {
    let stop = () => {};
    let gone = false;
    void import('maplibre-gl').then((gl) => {
      if (gone || !box.current) return;
      gl.setWorkerUrl(`/map-worker.mjs?v=${gl.getVersion()}`); // Copied there by scripts/map-worker.mjs.
      const night = getComputedStyle(document.documentElement).colorScheme === 'dark';
      const map = new gl.Map({ container: box.current, style: `https://tiles.openfreemap.org/styles/${night ? 'dark' : 'positron'}`, center: [KIGALI.lng, KIGALI.lat], zoom: 12 });
      map.addControl(new gl.NavigationControl({ showCompass: false }));
      const pin = new gl.Marker({ color: '#FF6A3D' });
      place.current = (s) => { pin.setLngLat([s.lng, s.lat]).addTo(map); map.easeTo({ center: [s.lng, s.lat], zoom: Math.max(map.getZoom(), 15) }); };
      // Without a mouse: arrow keys move the map, Enter puts the pin in the middle.
      map.getCanvas().addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const c = map.getCenter(); cb.current({ lat: c.lat, lng: c.lng }); } });
      if (first.current) place.current(first.current);
      map.on('click', (e) => cb.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      const frame = box.current;
      map.on('load', () => { frame.dataset['map'] = 'ready'; }); // Fires once the first tiles are drawn. The browser tests wait for it.
      stop = () => map.remove();
    });
    return () => { gone = true; stop(); };
  }, []);
  useEffect(() => { first.current = value; if (value) place.current(value); }, [value]);
  return <div ref={box} className="h-64 w-full overflow-hidden rounded-2xl bg-background" role="application" aria-label={label} />;
}
