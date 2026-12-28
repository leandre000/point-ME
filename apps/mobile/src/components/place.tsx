import { Camera, Map, ViewAnnotation } from '@maplibre/maplibre-react-native';
import { KIGALI, nearestArea, radius, searchAreas, space } from '@pointme/shared';
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { locate } from '@/lib/device';
import { useColors, useMapStyle } from '@/lib/look';
import { useSession } from '@/lib/session';
import { Button, Chip, Field, Notice, T } from './ui';

export type Spot = { lat: number; lng: number };
/** Search a neighbourhood, tap the map, drag the pin or use the phone's position. The words say where the pin is. */
export function PlacePicker({ value, onChange, label, hint }: { value: Spot | null; onChange: (s: Spot) => void; label: string; hint: string }) {
  const { t } = useSession();
  const c = useColors();
  const mapStyle = useMapStyle();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<'noLocation' | 'mapFailedPick' | null>(null);
  const [query, setQuery] = useState('');
  const [full, setFull] = useState(false);
  const mine = async () => { setBusy(true); setNote(null); try { onChange(await locate()); } catch { setNote('noLocation'); } finally { setBusy(false); } };
  const at = value ?? KIGALI;
  const near = value && nearestArea(value);
  const found = searchAreas(query);
  const words = value ? <T v="strong" live>{t(near ? 'pinNear' : 'pinSet', { area: near ?? '' })}</T> : null;
  // In the page a finger on the map scrolls the page. The whole screen has room to move and zoom.
  const map = (still: boolean) => (
    <Map style={{ flex: 1 }} mapStyle={mapStyle} logo={false} dragPan={!still} touchZoom={!still} touchRotate={false} touchPitch={false} onDidFailLoadingMap={() => setNote('mapFailedPick')} onPress={(e) => { const [lng, lat] = e.nativeEvent.lngLat; onChange({ lat, lng }); }}>
      <Camera center={[at.lng, at.lat]} zoom={value ? 15 : 12} />
      {value ? <ViewAnnotation id="place" lngLat={[value.lng, value.lat]} draggable onDragEnd={(e) => { const [lng, lat] = e.nativeEvent.lngLat; onChange({ lat, lng }); }}><View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.action, borderWidth: 5, borderColor: c.main }} /></ViewAnnotation> : null}
    </Map>
  );
  return (
    <View style={{ gap: 12 }}><T v="strong">{label}</T>
      <Field label={t('findArea')} value={query} onChangeText={setQuery} placeholder="Remera" autoCorrect={false} returnKeyType="search" onSubmitEditing={() => { if (found[0]) { onChange({ lat: found[0].lat, lng: found[0].lng }); setQuery(''); } }} />
      {found.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{found.map((a) => <Chip key={a.name} label={a.name} on={false} onPress={() => { onChange({ lat: a.lat, lng: a.lng }); setQuery(''); }} />)}</View> : query.trim().length > 1 ? <T v="small" live>{t('noArea')}</T> : null}
      <View style={{ height: 240, borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.line }}>{map(true)}</View>
      {words}
      <Button title={t('fullMap')} icon="pin" tone="line" onPress={() => setFull(true)} />
      <Button title={t('useMyLocation')} icon="crosshair" tone="line" busy={busy} onPress={() => void mine()} />
      {note ? <Notice>{t(note)}</Notice> : null}<T v="small">{hint}</T>
      <Modal visible={full} animationType="slide" onRequestClose={() => setFull(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bar }}><View style={{ flex: 1 }}>{full ? map(false) : null}</View><View style={{ padding: space.md, gap: space.sm, backgroundColor: c.background }}>{words}<Button title={t(value ? 'usePlace' : 'closeMap')} tone={value ? 'main' : 'line'} onPress={() => setFull(false)} /></View></SafeAreaView>
      </Modal>
    </View>
  );
}
