'use client';
import type { CategoryId, IconName } from '@pointme/shared';
import { AnimatePresence, domAnimation, LazyMotion, MotionConfig, useInView, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import Image, { type StaticImageData } from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';

/** Emil Kowalski's strong ease-out. Everything here explains the product once, so it may take longer than interface motion. */
const OUT = [0.23, 1, 0.32, 1] as const;

const PINS: Array<{ icon: CategoryId; x: number; y: number }> = [
  { icon: 'electrical', x: 205, y: 120 }, { icon: 'painting', x: 455, y: 96 }, { icon: 'carpentry', x: 96, y: 300 },
  { icon: 'plumbing', x: 330, y: 268 }, { icon: 'cleaning', x: 520, y: 330 }, { icon: 'gardening', x: 214, y: 452 }, { icon: 'moving', x: 424, y: 486 },
];
/** Hills, streets and the people on them. A drawing, not a real map. */
export function Streets() {
  const still = useReducedMotion();
  return (
    <LazyMotion features={domAnimation}>
      <svg viewBox="0 0 620 600" className="h-auto w-full" aria-hidden="true">
        <g fill="none" stroke="var(--color-moss)" strokeLinecap="round">
          <g strokeWidth="3" opacity=".55"><path d="M20 210C120 190 150 250 250 214S400 120 470 170 560 250 610 226" /><path d="M36 400c90-40 150 20 230-20s90-90 170-70 90 60 170 40" /><path d="M150 40c10 90-50 130-20 220s80 90 60 180-30 80-20 130" /><path d="M400 20c-20 80 40 110 20 190s-90 100-60 190 70 90 60 180" /><path d="M250 214c30 60 10 110 16 166" /><path d="M470 170c30 50 20 90 36 140" /><path d="M60 520c80-30 150 10 230-14s150-60 290-10" /></g>
          <path strokeWidth="12" d="M-10 330C90 300 170 330 236 292S330 180 430 206 520 420 640 400" />
          <path strokeWidth="12" d="M300 -10C290 90 350 160 330 268S250 430 300 610" />
        </g>
        {PINS.map((p, i) => {
          const chosen = p.icon === 'plumbing';
          return (
            <m.g key={p.icon} initial={still ? false : { opacity: 0, y: -46 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', duration: 0.7, bounce: 0.3, delay: 0.15 + i * 0.07 }}>
              <g transform={`translate(${p.x} ${p.y}) scale(${chosen ? 1.5 : 1})`}>
                <path d="M0 0C-7-12-27-24-27-46a27 27 0 1 1 54 0C27-24 7-12 0 0Z" fill={chosen ? 'var(--color-hivis)' : '#fff'} />
                <g transform="translate(-15 -61)" className="text-pine-deep"><Icon name={p.icon} size={30} /></g>
              </g>
            </m.g>
          );
        })}
      </svg>
    </LazyMotion>
  );
}

const Phone = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <div className={`relative aspect-[1080/2340] w-full overflow-hidden rounded-[2.4rem] border-[9px] border-pine-deep bg-mist ${className}`}><div className="absolute inset-x-0 top-3 bottom-0">{children}</div></div>;
export function PhoneShot({ src, alt, className, priority = false }: { src: StaticImageData; alt: string; className?: string; priority?: boolean }) {
  return <Phone className={className}><Image src={src} alt={alt} fill sizes="300px" className="object-cover object-top" priority={priority} /></Phone>;
}

function Step({ title, text, shot, alt, onSeen }: { title: string; text: string; shot: StaticImageData; alt: string; onSeen: () => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const here = useInView(ref, { margin: '-45% 0px -45% 0px' });
  useEffect(() => { if (here) onSeen(); }, [here, onSeen]);
  return (
    <li ref={ref} className="flex flex-col justify-center lg:min-h-[58vh]">
      <h3 className="text-3xl sm:text-4xl">{title}</h3><p className="mt-3 max-w-md text-lg text-slate">{text}</p>
      <PhoneShot src={shot} alt={alt} className="mt-8 max-w-[260px] lg:hidden" />
    </li>
  );
}
/** On a wide screen one phone stays in place and shows the step you are reading. On a phone each step has its own picture. */
export function Steps({ steps, shots, alts }: { steps: Array<[string, string]>; shots: StaticImageData[]; alts: string[] }) {
  const [at, setAt] = useState(0);
  const [seen] = useState(() => steps.map((_, i) => () => setAt(i)));
  return (
    <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user">
      <div className="grid gap-16 lg:grid-cols-[1.3fr_1fr]">
        <ol className="grid gap-20 lg:gap-0">{steps.map(([title, text], i) => <Step key={title} title={title} text={text} shot={shots[i]!} alt={alts[i]!} onSeen={seen[i]!} />)}</ol>
        <div className="hidden lg:block" aria-hidden="true"><div className="sticky top-[calc(50vh-300px)] mx-auto w-[277px]">
          <Phone><AnimatePresence initial={false}><m.div key={at} className="absolute inset-0" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: OUT }}><Image src={shots[at]!} alt="" fill sizes="300px" className="object-cover object-top" /></m.div></AnimatePresence></Phone>
        </div></div>
      </div>
    </MotionConfig></LazyMotion>
  );
}

/** A new item arrives from below, because it was added at the end. Used for offers and messages that come in while you watch. */
export function Arrive({ children, className }: { children: React.ReactNode; className?: string }) {
  return <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user"><m.div className={className} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: OUT }}>{children}</m.div></MotionConfig></LazyMotion>;
}
export type { IconName };
