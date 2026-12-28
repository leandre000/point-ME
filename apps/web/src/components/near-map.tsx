'use client';
import { edgesOf, groupPins, ICONS, inServiceArea, MAP_WAIT_MS, nextInGroup, PIN_ZOOM, type IconName, type Pin, type PinGroup } from '@pointme/shared';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as GlMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';
import { gestureText, loadGl, useMapTheme } from './map';

export interface NearPin extends Pin { icon: IconName; label: string }
export interface Around { lat: number; lng: number; km: number }
interface Props { pins: readonly NearPin[]; chosen: string | null; onChoose: (id: string) => void; me: { lat: number; lng: number }; meLabel: string; onArea: (a: Around | null) => void; onFail: () => void }

const SVG = 'http://www.w3.org/2000/svg';
/** The same drawing as <Icon>, for a pin that lives outside React. */
function drawing(name: IconName): SVGElement {
  const { box, fill = [], line = [] } = ICONS[name] as { box: number; fill?: readonly string[]; line?: readonly string[] };
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${box} ${box}`); svg.setAttribute('width', '22'); svg.setAttribute('height', '22'); svg.setAttribute('aria-hidden', 'true');
  for (const [paths, style] of [[fill, 'fill:currentColor'], [line, 'fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round']] as const) for (const d of paths) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); p.setAttribute('style', style); svg.append(p); }
  return svg;
}

/** Jobs or people around a place. The list next to it says the same, so nothing is only on the map. */
export function NearMap({ pins, chosen, onChoose, me, meLabel, onArea, onFail }: Props) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<GlMap | null>(null);
  const style = useMapTheme(map);
  const [zoom, setZoom] = useState(13);
  const [moved, setMoved] = useState(false);
  const [full, setFull] = useState(false);
  const latest = useRef({ me, onFail, t });
  useEffect(() => { latest.current = { me, onFail, t }; }, [me, onFail, t]);
  const you = useRef<Marker | null>(null);

  useEffect(() => {
    let live: GlMap | null = null;
    let gone = false;
    const fail = () => { if (!gone) latest.current.onFail(); };
    const wait = setTimeout(fail, MAP_WAIT_MS);
    void loadGl().then((gl) => {
      if (gone || !box.current) return;
      const at = latest.current.me;
      live = new gl.Map({ container: box.current, style: style(), center: [at.lng, at.lat], zoom: 13, cooperativeGestures: true, locale: gestureText(latest.current.t) });
      live.addControl(new gl.NavigationControl({ showCompass: false }), 'bottom-right');
      const dot = document.createElement('div'); dot.className = 'pm-me'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', meLabel); dot.title = meLabel;
      you.current = new gl.Marker({ element: dot }).setLngLat([at.lng, at.lat]).addTo(live);
      live.on('zoomend', () => setZoom(live!.getZoom()));
      live.on('moveend', (e) => { if (e.originalEvent) setMoved(true); });
      live.on('load', () => { clearTimeout(wait); box.current!.dataset['map'] = 'ready'; });
      // A single missing tile is no reason to give up. Without the style there is no map at all.
      live.on('error', () => { if (!live!.isStyleLoaded() && !box.current?.dataset['map']) { clearTimeout(wait); fail(); } });
      setMap(live);
    }).catch(fail);
    return () => { gone = true; clearTimeout(wait); live?.remove(); };
  }, [meLabel, style]);

  const now = useRef({ chosen, onChoose });
  useEffect(() => { now.current = { chosen, onChoose }; }, [chosen, onChoose]);
  const drawn = useRef<Array<{ g: PinGroup<NearPin>; marker: Marker }>>([]);
  const paint = () => { for (const { g, marker } of drawn.current) { const on = g.pins.some((p) => p.id === now.current.chosen); const el = marker.getElement(); el.classList.toggle('pm-pin-on', on); el.setAttribute('aria-pressed', String(on)); } };
  // The jobs are asked for again and again. The pins are drawn anew only when they changed, so the keyboard keeps its place.
  const key = JSON.stringify(pins);
  const fitted = useRef(false);
  useEffect(() => {
    if (!map) return;
    const all = JSON.parse(key) as NearPin[];
    if (!fitted.current && all.length) { fitted.current = true; map.fitBounds(edgesOf([latest.current.me, ...all]), { padding: { top: 90, bottom: 90, left: 40, right: 60 }, maxZoom: 14, animate: false }); setZoom(map.getZoom()); }
    let gone = false;
    void loadGl().then((gl) => {
      if (gone) return;
      drawn.current = groupPins(all, zoom).map((g) => {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'pm-pin';
        el.setAttribute('aria-label', g.pins.length > 1 ? latest.current.t('pinGroup', { n: g.pins.length }) : g.pins[0]!.label);
        if (g.pins.length > 1) el.textContent = String(g.pins.length); else el.append(drawing(g.pins[0]!.icon));
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          if (g.pins.length > 1 && map.getZoom() < PIN_ZOOM - 0.5) map.easeTo({ center: [g.lng, g.lat], zoom: Math.min(PIN_ZOOM, map.getZoom() + 2) });
          else { now.current.onChoose(nextInGroup(g, now.current.chosen)); setFull(false); } // Its card is on the page.
        });
        return { g, marker: new gl.Marker({ element: el, anchor: 'center' }).setLngLat([g.lng, g.lat]).addTo(map) };
      });
      paint();
    });
    return () => { gone = true; for (const d of drawn.current) d.marker.remove(); drawn.current = []; };
  }, [map, key, zoom]);
  useEffect(paint, [chosen]);

  useEffect(() => {
    if (!map) return;
    map.resize();
    // Beside other content one finger scrolls the page, and two move the map. On the whole screen one finger is enough.
    if (full) map.cooperativeGestures.disable(); else map.cooperativeGestures.enable();
    if (!full) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    document.addEventListener('keydown', close); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', close); document.body.style.overflow = ''; };
  }, [map, full]);

  const search = () => { if (!map) return; const c = map.getCenter(); const km = c.distanceTo(map.getBounds().getNorthEast()) / 1000; setMoved(false); onArea({ lat: c.lat, lng: c.lng, km: Math.min(20, Math.max(1, Math.round(km))) }); };
  const back = () => {
    map?.easeTo({ center: [me.lng, me.lat], zoom: 13 }); setMoved(false); onArea(null);
    // The browser asks first. Without an answer the map stays at the saved place.
    navigator.geolocation?.getCurrentPosition(({ coords: c }) => {
      if (!inServiceArea({ lat: c.latitude, lng: c.longitude }) || !you.current) return;
      you.current.setLngLat([c.longitude, c.latitude]);
      const el = you.current.getElement(); el.setAttribute('aria-label', t('youAreHere')); el.title = t('youAreHere');
      map?.easeTo({ center: [c.longitude, c.latitude], zoom: 14 }); setMoved(true);
    }, () => undefined, { maximumAge: 60_000, timeout: 10_000 });
  };
  const small = 'btn btn-line min-h-11 bg-surface px-4 text-sm shadow-md';
  return (
    <div className={full ? 'fixed inset-0 z-50 bg-background' : 'relative h-[26rem] max-h-[70dvh] overflow-hidden rounded-2xl'}>
      <div ref={box} className="size-full bg-line" role="region" aria-label={t('viewMap')} />
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap gap-2 *:pointer-events-auto">
        <button type="button" className={small} onClick={() => setFull(!full)}>{t(full ? 'closeMap' : 'fullMap')}</button>
        {moved && <button type="button" className={small} onClick={search}><Icon name="search" size={18} />{t('searchArea')}</button>}
        <button type="button" className={small} onClick={back}><Icon name="crosshair" size={18} />{t('backToMe')}</button>
      </div>
    </div>
  );
}

/** One control with two choices. The list is always there for people who cannot use a map. */
export function ListOrMap({ value, onChange }: { value: 'list' | 'map'; onChange: (v: 'list' | 'map') => void }) {
  const { t } = useT();
  return <div role="group" aria-label={t('howToShow')} className="inline-flex max-w-full flex-wrap justify-self-start rounded-3xl border border-line bg-surface p-1">{([['list', 'viewList', 'list'], ['map', 'viewMap', 'pin']] as const).map(([k, name, icon]) => <button key={k} type="button" aria-pressed={k === value} onClick={() => onChange(k)} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-5 font-semibold ${k === value ? 'bg-action text-on-action' : ''}`}><Icon name={icon} size={18} />{t(name)}</button>)}</div>;
}
