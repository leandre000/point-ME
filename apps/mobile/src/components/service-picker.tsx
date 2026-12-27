import { CATEGORIES, getCategory, GROUPS, searchServices, space, type Category, type CategoryId } from '@pointme/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { Icon } from './icon';
import { Chip, Field, T } from './ui';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } as const;

/** Every service, with a search that reads all three languages. `needs` marks the ones staff check first, for workers. */
export function ServicePicker({ chosen, onPick, needs = false }: { chosen: readonly CategoryId[]; onPick: (id: CategoryId) => void; needs?: boolean }) {
  const ink = useColors();
  const { t, locale } = useSession();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const found = searchServices(query);
  const chips = (list: readonly Category[]) => <View style={wrap}>{list.map((c) => <Chip key={c.id} label={c.label[locale]} hint={needs && c.needs !== 'open' ? `${c.label[locale]}. ${t(c.needs === 'licence' ? 'needsLicence' : 'needsId')}` : undefined} icon={needs && c.needs !== 'open' ? 'idCard' : c.id} on={chosen.includes(c.id)} onPress={() => onPick(c.id)} />)}</View>;
  return (
    <View style={{ gap: space.md }}>
      <Field label={t('findService')} value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" />
      {query.trim() ? <>{found.length ? null : <T live>{t('noService', { other: getCategory('other').label[locale] })}</T>}{chips(found.length ? found.slice(0, 8) : [getCategory('other')])}</> : <>
        <View style={{ gap: space.sm }}><T v="small">{t('commonServices')}</T>{chips(CATEGORIES.filter((c) => c.common))}</View>
        <View>{GROUPS.map((g) => {
          const list = CATEGORIES.filter((c) => c.group === g.id); const picked = list.filter((c) => chosen.includes(c.id)).length; const on = open === g.id;
          return <View key={g.id} style={{ borderTopWidth: 1, borderColor: ink.line }}><Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : g.id)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}><T v="strong" style={{ flex: 1 }}>{g.label[locale]}{picked ? ` (${picked})` : ''}</T><View style={{ transform: [{ rotate: on ? '90deg' : '0deg' }] }}><Icon name="caret" size="sm" color={ink.quiet} /></View></Pressable>{on ? <View style={{ paddingBottom: space.md }}>{chips(list)}</View> : null}</View>;
        })}</View></>}
    </View>
  );
}

/** Shows the chosen service, and the whole list only when someone wants another. */
export function ServiceField({ value, onChange }: { value: CategoryId; onChange: (id: CategoryId) => void }) {
  const { t, locale } = useSession();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: space.sm }}><T v="strong">{t('kindOfWork')}</T>
      <View style={wrap}><Chip label={getCategory(value).label[locale]} icon={getCategory(value).id} on onPress={() => setOpen(!open)} /><Chip label={t(open ? 'close' : 'change')} hint={`${t(open ? 'close' : 'change')}: ${t('kindOfWork')}`} on={false} onPress={() => setOpen(!open)} /></View>
      {open ? <ServicePicker chosen={[value]} onPick={(id) => { onChange(id); setOpen(false); }} /> : null}
    </View>
  );
}
