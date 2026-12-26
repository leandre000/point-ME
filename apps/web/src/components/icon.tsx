import { ICONS, type IconName, type IconShape } from '@pointme/shared';

/** Decorative by default. The text beside an icon carries the meaning. */
export function Icon({ name, size = 22, className = '' }: { name: IconName; size?: number; className?: string }) {
  const icon: IconShape = ICONS[name];
  return (
    <svg viewBox={`0 0 ${icon.box} ${icon.box}`} width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
      {icon.fill?.map((d) => <path key={d} d={d} fill="currentColor" />)}
      {icon.line?.map((d) => <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}
