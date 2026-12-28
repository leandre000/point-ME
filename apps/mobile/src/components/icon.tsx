import { ICONS, type IconName, type IconShape } from '@pointme/shared';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '@/lib/look';

/** The sizes for the whole app: beside small text, beside normal text, on its own, and to press. */
export const ICON = { sm: 18, md: 24, lg: 30, xl: 38 } as const;
/** Decorative by default. The text or label beside an icon carries the meaning. Lines keep one weight at every size. */
export function Icon({ name, size = 'md', color }: { name: IconName; size?: keyof typeof ICON; color?: string }) {
  const c = useColors();
  const icon: IconShape = ICONS[name];
  const px = ICON[size];
  const ink = color ?? c.text;
  return (
    <Svg width={px} height={px} viewBox={`0 0 ${icon.box} ${icon.box}`} accessible={false} importantForAccessibility="no">
      {icon.fill?.map((d) => <Path key={d} d={d} fill={ink} />)}
      {icon.line?.map((d) => <Path key={d} d={d} fill="none" stroke={ink} strokeWidth={(1.75 * icon.box) / px} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
}
/** A service on its soft tinted tile. */
export function IconTile({ name, size = 48 }: { name: IconName; size?: number }) {
  const c = useColors();
  return <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={size > 50 ? 'lg' : 'md'} color={c.accent} /></View>;
}
