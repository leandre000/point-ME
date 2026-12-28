import { getCategory, space, type CategoryId, type MeView } from '@pointme/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '@/lib/session';
import { Button, Card, Chip, T } from './ui';

export interface Filters { service?: CategoryId; km?: number; when?: 'now' | 'today' | 'flexible' }
/** Every part starts with "all", so a choice is taken back with one tap. */
export function JobFilters({ w, value, onChange }: { w: NonNullable<MeView['worker']>; value: Filters; onChange: (f: Filters) => void }) {
  const { t, locale } = useSession();
  const [open, setOpen] = useState(false);
  const n = Object.values(value).filter((x) => x !== undefined).length;
  const row = <K extends string | number>(title: string, chosen: K | undefined, options: ReadonlyArray<readonly [K | undefined, string]>, set: (k: K | undefined) => void) => (
    <View style={{ gap: space.sm }}><T v="strong">{title}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{options.map(([k, name]) => <Chip key={name} label={name} hint={`${title}: ${name}`} on={k === chosen} onPress={() => set(k)} />)}</View></View>
  );
  return (
    <><Button title={n ? `${t('filters')} (${n})` : t('filters')} icon="list" tone="line" onPress={() => setOpen(!open)} />
      {open ? <Card style={{ gap: space.md }}>
        {row(t('filterService'), value.service, [[undefined, t('allServices')], ...w.skills.map((s) => [s, getCategory(s).label[locale]] as const)], (service) => onChange({ ...value, service }))}
        {row(t('filterDistance'), value.km, [[undefined, t('anyDistance')], ...[1, 3, 5, 10].filter((k) => k < w.radiusKm).map((k) => [k, t('upToKm', { km: k })] as const)], (km) => onChange({ ...value, km }))}
        {row(t('filterTime'), value.when, [[undefined, t('anyTime')], ['now', t('now')], ['today', t('today')], ['flexible', t('flexible')]], (when) => onChange({ ...value, when }))}
        <Button title={t('close')} tone="line" onPress={() => setOpen(false)} />
      </Card> : null}</>
  );
}
