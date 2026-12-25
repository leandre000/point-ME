'use client';
import { KIGALI } from '@pointme/shared';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';

export type Spot = { lat: number; lng: number };
/** OpenFreeMap tiles: free, no key, no per-load billing. */
export function MapPicker({ value, onChange }: { value: Spot | null; onChange: (s: Spot) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const place = useRef<(s: Spot) => void>(() => undefined);
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; }, [onChange]);
  useEffect(() => {
    let stop = () => {};
    let gone = false;
    void import('maplibre-gl').then((gl) => {
      if (gone || !box.current) return;
      const map = new gl.Map({ container: box.current, style: 'https://tiles.openfreemap.org/styles/positron', center: [KIGALI.lng, KIGALI.lat], zoom: 12 });
      map.addControl(new gl.NavigationControl({ showCompass: false }));
      const pin = new gl.Marker({ color: '#FF6A3D' });
      place.current = (s) => { pin.setLngLat([s.lng, s.lat]).addTo(map); map.easeTo({ center: [s.lng, s.lat], zoom: Math.max(map.getZoom(), 15) }); };
      map.on('click', (e) => cb.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      stop = () => map.remove();
    });
    return () => { gone = true; stop(); };
  }, []);
  useEffect(() => { if (value) place.current(value); }, [value]);
  return <div ref={box} className="h-64 w-full overflow-hidden rounded-2xl bg-mist" role="application" aria-label="Map. Click to set where help is needed." />;
}
