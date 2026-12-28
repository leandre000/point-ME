'use client';
import { KIGALI, mapStyle, nearestArea, searchAreas, type MessageKey } from '@pointme/shared';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as GlMap } from 'maplibre-gl';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useT } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { Notice } from './ui';

export type Spot = { lat: number; lng: number };
/** The map changes its colours together with the page. The pins stay where they are. */
export function useMapTheme(map: { setStyle(style: string): unknown } | null) {
  const dark = useTheme() === 'dark';
  const drawn = useRef(dark);
  const now = useRef(dark);
  useEffect(() => { now.current = dark; if (map && drawn.current !== dark) { drawn.current = dark; map.setStyle(mapStyle(dark)); } }, [map, dark]);
  /** The style for a new map. */
  return useCallback(() => { drawn.current = now.current; return mapStyle(now.current); }, []);
}
export const loadGl = async () => { const gl = await import('maplibre-gl'); gl.setWorkerUrl(`/map-worker.mjs?v=${gl.getVersion()}`); return gl; }; // Copied there by scripts/map-worker.mjs.
export const gestureText = (t: (k: MessageKey) => string) => ({ 'CooperativeGesturesHandler.MobileHelpText': t('twoFingers'), 'CooperativeGesturesHandler.WindowsHelpText': t('ctrlScroll'), 'CooperativeGesturesHandler.MacHelpText': t('cmdScroll') });

/** Search a neighbourhood, tap the map or drag the pin. The words under the map say where the pin is. OpenFreeMap tiles: free, no key. */
export function MapPicker({ value, onChange, label }: { value: Spot | null; onChange: (s: Spot) => void; label: string }) {
  const { t } = useT();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const place = useRef<(s: Spot) => void>(() => undefined);
  const cb = useRef(onChange);
  const first = useRef(value);
  const words = useRef(t);
  const [query, setQuery] = useState('');
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState<GlMap | null>(null);
  const style = useMapTheme(live);
  useEffect(() => { cb.current = onChange; words.current = t; }, [onChange, t]);
  useEffect(() => {
    let stop = () => {};
    let gone = false;
    void loadGl().then((gl) => {
      if (gone || !box.current) return;
      const map = new gl.Map({ container: box.current, style: style(), center: [KIGALI.lng, KIGALI.lat], zoom: 12, cooperativeGestures: true, locale: gestureText(words.current) });
      setLive(map);
      map.addControl(new gl.NavigationControl({ showCompass: false }));
      const pin = new gl.Marker({ color: '#FF6A3D', draggable: true });
      pin.on('dragend', () => { const p = pin.getLngLat(); cb.current({ lat: p.lat, lng: p.lng }); });
      place.current = (s) => { pin.setLngLat([s.lng, s.lat]).addTo(map); map.easeTo({ center: [s.lng, s.lat], zoom: Math.max(map.getZoom(), 15) }); };
      // Without a mouse: arrow keys move the map, Enter puts the pin in the middle.
      map.getCanvas().addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const c = map.getCenter(); cb.current({ lat: c.lat, lng: c.lng }); } });
      if (first.current) place.current(first.current);
      map.on('click', (e) => cb.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      const frame = box.current;
      map.on('load', () => { frame.dataset['map'] = 'ready'; setFailed(false); }); // Fires once the first tiles are drawn. The browser tests wait for it.
      map.on('error', () => { if (!frame.dataset['map']) setFailed(true); });
      stop = () => map.remove();
    }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; stop(); };
  }, [style]);
  useEffect(() => { first.current = value; if (value) place.current(value); }, [value]);
  const near = value && nearestArea(value);
  const found = searchAreas(query);
  return (
    <div className="grid gap-3">
      <div className="grid gap-2"><label htmlFor={id} className="text-sm font-medium">{t('findArea')}</label><input id={id} type="search" className="field" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (found[0]) { onChange(found[0]); setQuery(''); } } }} placeholder="Remera" autoComplete="off" />
        {found.length > 0 && <ul className="flex flex-wrap gap-2">{found.map((a) => <li key={a.name}><button type="button" className="btn btn-line min-h-11 px-4" onClick={() => { onChange({ lat: a.lat, lng: a.lng }); setQuery(''); }}>{a.name}</button></li>)}</ul>}
        {query.trim().length > 1 && !found.length && <p role="status" className="text-sm text-quiet">{t('noArea')}</p>}</div>
      {failed && <Notice tone="info">{t('mapFailedPick')}</Notice>}
      <div ref={box} className="h-64 w-full overflow-hidden rounded-2xl bg-background" role="application" aria-label={label} />
      <p role="status" className={value ? 'font-medium' : 'sr-only'}>{value && t(near ? 'pinNear' : 'pinSet', { area: near ?? '' })}</p>
    </div>
  );
}
