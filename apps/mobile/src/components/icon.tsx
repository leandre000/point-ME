import { colors, ICONS, type IconName, type IconShape } from '@pointme/shared';
import Svg, { Path } from 'react-native-svg';

/** Decorative by default. The text or label beside an icon carries the meaning. */
export function Icon({ name, size = 22, color = colors.ink }: { name: IconName; size?: number; color?: string }) {
  const icon: IconShape = ICONS[name];
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${icon.box} ${icon.box}`} accessible={false} importantForAccessibility="no">
      {icon.fill?.map((d) => <Path key={d} d={d} fill={color} />)}
      {icon.line?.map((d) => <Path key={d} d={d} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
}
