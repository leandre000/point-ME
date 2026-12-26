import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { colors, KIGALI, radius } from '@pointme/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { locate } from '@/lib/device';
import { useSession } from '@/lib/session';
import { Button, Notice, T } from './ui';

export type Spot = { lat: number; lng: number };
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';
/** Tap the map or use the phone's position. The caller always gets a place the person has seen. */
export function PlacePicker({ value, onChange, label, hint }: { value: Spot | null; onChange: (s: Spot) => void; label: string; hint: string }) {
  const { t } = useSession();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const mine = async () => { setBusy(true); setFailed(false); try { onChange(await locate()); } catch { setFailed(true); } finally { setBusy(false); } };
  const at = value ?? KIGALI;
  return (
    <View style={{ gap: 12 }}><T v="strong">{label}</T>
      <View style={{ height: 240, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.line }}>
        <Map style={{ flex: 1 }} mapStyle={MAP_STYLE} onPress={(e) => { const [lng, lat] = e.nativeEvent.lngLat; onChange({ lat, lng }); }}>
          <Camera center={[at.lng, at.lat]} zoom={value ? 15 : 12} />
          {value ? <Marker id="place" lngLat={[value.lng, value.lat]}><View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.signal, borderWidth: 4, borderColor: colors.white }} /></Marker> : null}
        </Map>
      </View>
      <Button title={t('useMyLocation')} icon="crosshair" tone="line" busy={busy} onPress={() => void mine()} />
      {failed ? <Notice>{t('noLocation')}</Notice> : null}<T v="small">{hint}</T>
    </View>
  );
}
