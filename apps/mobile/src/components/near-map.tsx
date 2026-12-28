import { Camera, Map, Marker, type CameraRef, type MapRef } from '@maplibre/maplibre-react-native';
import { distanceKm, edgesOf, groupPins, MAP_WAIT_MS, nextInGroup, PIN_ZOOM, radius, space, type IconName, type Pin, type PinGroup } from '@pointme/shared';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors, useMapStyle } from '@/lib/look';
import { useSession } from '@/lib/session';
import { Icon } from './icon';
import { Button, font } from './ui';

export interface NearPin extends Pin { icon: IconName; label: string }
export interface Around { lat: number; lng: number; km: number }
interface Props { pins: readonly NearPin[]; chosen: string | null; onChoose: (id: string) => void; me: { lat: number; lng: number }; meLabel: string; /** The area searched instead of the one around `me`. */ around: Around | null; onArea: (a: Around | null) => void; onFail: () => void }

/** Jobs or people around a place. In the page it only takes taps, so a finger on it still scrolls. The whole screen moves and zooms. */
export function NearMap(p: Props) {
  const { t } = useSession();
  const c = useColors();
  const [full, setFull] = useState(false);
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ height: 300, borderRadius: radius.md, overflow: 'hidden' }}><Inside {...p} still /></View>
      <Button title={t('fullMap')} icon="pin" tone="line" onPress={() => setFull(true)} />
      <Modal visible={full} animationType="slide" onRequestClose={() => setFull(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bar }}><Inside {...p} onChoose={(id) => { p.onChoose(id); setFull(false); }} onClose={() => setFull(false)} /></SafeAreaView>
      </Modal>
    </View>
  );
}

function Inside({ pins, chosen, onChoose, me, meLabel, around, onArea, onFail, still = false, onClose }: Props & { still?: boolean; onClose?: () => void }) {
  const c = useColors();
  const { t } = useSession();
  const mapStyle = useMapStyle();
  const map = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const [zoom, setZoom] = useState(13);
  const [moved, setMoved] = useState(false);
  const failed = useRef(onFail);
  useEffect(() => { failed.current = onFail; }, [onFail]);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { wait.current = setTimeout(() => failed.current(), MAP_WAIT_MS); return () => clearTimeout(wait.current); }, []);
  // Every pin is in view at first. The phone's position and the jobs can arrive after the map did.
  const [ready, setReady] = useState(false);
  const key = JSON.stringify([me.lat, me.lng, around, ...pins.map((p) => p.id)]);
  const latest = useRef({ me, pins, moved, around });
  useEffect(() => { latest.current = { me, pins, moved, around }; });
  useEffect(() => {
    const l = latest.current;
    if (!ready || l.moved) return;
    const from = l.around ?? l.me;
    if (l.pins.length) camera.current?.fitBounds(edgesOf([from, ...l.pins]), { padding: { top: 50, bottom: 50, left: 50, right: 50 }, duration: 0 });
    else camera.current?.easeTo({ center: [from.lng, from.lat], zoom: 13, duration: 0 });
  }, [ready, key]);
  const tap = (g: PinGroup<NearPin>) => {
    if (g.pins.length > 1 && zoom < PIN_ZOOM - 0.5) camera.current?.easeTo({ center: [g.lng, g.lat], zoom: Math.min(PIN_ZOOM, zoom + 2), duration: 300 });
    else onChoose(nextInGroup(g, chosen));
  };
  const search = async () => {
    if (!map.current) return;
    const [[lng, lat], [west, south, east, north]] = await Promise.all([map.current.getCenter(), map.current.getBounds()]);
    setMoved(false);
    onArea({ lat, lng, km: Math.min(20, Math.max(1, Math.round(distanceKm({ lat: south, lng: west }, { lat: north, lng: east }) / 2))) });
    onClose?.();
  };
  const back = () => { camera.current?.easeTo({ center: [me.lng, me.lat], zoom: 13, duration: 300 }); setMoved(false); onArea(null); };
  return (
    <View style={{ flex: 1, backgroundColor: c.line }}>
      <Map ref={map} style={{ flex: 1 }} mapStyle={mapStyle} logo={false} attributionPosition={{ bottom: 8, right: 8 }} dragPan={!still} touchZoom={!still} doubleTapZoom={!still} touchRotate={false} touchPitch={false}
        onDidFinishLoadingMap={() => { clearTimeout(wait.current); setReady(true); }} onDidFailLoadingMap={() => { clearTimeout(wait.current); onFail(); }}
        onRegionDidChange={(e) => { setZoom(e.nativeEvent.zoom); if (e.nativeEvent.userInteraction) setMoved(true); }}>
        <Camera ref={camera} initialViewState={{ center: [me.lng, me.lat], zoom: 13 }} />
        <Marker id="me" lngLat={[me.lng, me.lat]}><View accessible accessibilityLabel={meLabel} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#1D6FE0', borderWidth: 4, borderColor: '#FFFFFF' }} /></Marker>
        {groupPins(pins, zoom).map((g) => { const on = g.pins.some((x) => x.id === chosen); const one = g.pins.length === 1; return (
          <Marker key={`${g.id}${on}`} id={g.id} lngLat={[g.lng, g.lat]} onPress={() => tap(g)}>
            <Pressable accessibilityRole="button" accessibilityLabel={one ? g.pins[0]!.label : t('pinGroup', { n: g.pins.length })} accessibilityState={{ selected: on }} onPress={() => tap(g)} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: on ? c.action : c.surface, backgroundColor: on ? c.surface : c.action }}>
              {one ? <Icon name={g.pins[0]!.icon} size="sm" color={on ? c.accent : c.onAction} /> : <Text style={{ fontFamily: font.bold, fontSize: 16, color: on ? c.accent : c.onAction }}>{g.pins.length}</Text>}
            </Pressable>
          </Marker>); })}
      </Map>
      {still ? null : <View style={{ padding: space.md, gap: space.sm, backgroundColor: c.background }}>
        {moved ? <Button title={t('searchArea')} icon="search" tone="main" onPress={() => void search()} /> : null}
        <Button title={t('backToMe')} icon="crosshair" tone="line" onPress={back} /><Button title={t('closeMap')} tone="line" onPress={onClose ?? (() => undefined)} />
      </View>}
    </View>
  );
}
