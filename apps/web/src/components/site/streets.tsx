import type { CategoryId } from '@pointme/shared';
import { Icon } from '@/components/icon';

const PINS: Array<{ icon: CategoryId; x: number; y: number }> = [
  { icon: 'electrical', x: 205, y: 120 }, { icon: 'hair', x: 455, y: 96 }, { icon: 'laundry', x: 96, y: 300 },
  { icon: 'plumbing', x: 330, y: 268 }, { icon: 'phones', x: 520, y: 330 }, { icon: 'gardening', x: 214, y: 452 }, { icon: 'moving', x: 424, y: 486 },
];
/** Hills, streets and the people on them. A drawing, not a real map. The pins are in the page itself, then drop into place. */
export const Streets = () => (
  <svg viewBox="0 0 620 600" className="h-auto w-full" aria-hidden="true">
    <g fill="none" stroke="var(--color-moss)" strokeLinecap="round">
      <g strokeWidth="3" opacity=".55"><path d="M20 210C120 190 150 250 250 214S400 120 470 170 560 250 610 226" /><path d="M36 400c90-40 150 20 230-20s90-90 170-70 90 60 170 40" /><path d="M150 40c10 90-50 130-20 220s80 90 60 180-30 80-20 130" /><path d="M400 20c-20 80 40 110 20 190s-90 100-60 190 70 90 60 180" /><path d="M250 214c30 60 10 110 16 166" /><path d="M470 170c30 50 20 90 36 140" /><path d="M60 520c80-30 150 10 230-14s150-60 290-10" /></g>
      <path strokeWidth="12" d="M-10 330C90 300 170 330 236 292S330 180 430 206 520 420 640 400" />
      <path strokeWidth="12" d="M300 -10C290 90 350 160 330 268S250 430 300 610" />
    </g>
    {PINS.map((p, i) => {
      const chosen = p.icon === 'plumbing';
      return (
        <g key={p.icon} className="pin" style={{ animationDelay: `${120 + i * 60}ms` }}>
          <g transform={`translate(${p.x} ${p.y}) scale(${chosen ? 1.5 : 1})`}>
            <path d="M0 0C-7-12-27-24-27-46a27 27 0 1 1 54 0C27-24 7-12 0 0Z" fill={chosen ? 'var(--color-hivis)' : '#fff'} />
            <g transform="translate(-15 -61)" className="text-pine-deep"><Icon name={p.icon} size={30} /></g>
          </g>
        </g>
      );
    })}
  </svg>
);
