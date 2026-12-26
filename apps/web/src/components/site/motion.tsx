'use client';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';
import Image, { type StaticImageData } from 'next/image';

/** Emil Kowalski's strong ease-out. Everything here explains the product once, so it may take longer than interface motion. */
const OUT = [0.23, 1, 0.32, 1] as const;

const Phone = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <div className={`relative aspect-[1080/2340] w-full overflow-hidden rounded-[2.4rem] border-[9px] border-pine-deep bg-mist ${className}`}><div className="absolute inset-x-0 top-3 bottom-0">{children}</div></div>;
export function PhoneShot({ src, alt, className, priority = false }: { src: StaticImageData; alt: string; className?: string; priority?: boolean }) {
  return <Phone className={className}><Image src={src} alt={alt} fill sizes="300px" className="object-cover object-top" priority={priority} /></Phone>;
}

/** Three steps side by side, each with its own screen. They only move a little, so nothing is missing before the script loads. */
export function Steps({ steps, shots, alts }: { steps: Array<[string, string]>; shots: StaticImageData[]; alts: string[] }) {
  return (
    <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user">
      <ol className="grid gap-12 md:grid-cols-3 md:gap-8 lg:gap-14">{steps.map(([title, text], i) => (
        <m.li key={title} className="flex flex-col" initial={{ y: 24 }} whileInView={{ y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.5, ease: OUT, delay: i * 0.08 }}>
          <h3 className="text-2xl lg:text-3xl">{title}</h3><p className="mt-3 mb-8 max-w-md text-lg text-slate">{text}</p>
          <PhoneShot src={shots[i]!} alt={alts[i]!} className="mx-auto mt-auto max-w-[200px] md:mx-0 md:max-w-[260px]" />
        </m.li>))}</ol>
    </MotionConfig></LazyMotion>
  );
}

/** A new item arrives from below, because it was added at the end. Used for offers and messages that come in while you watch. */
export function Arrive({ children, className }: { children: React.ReactNode; className?: string }) {
  return <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user"><m.div className={className} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: OUT }}>{children}</m.div></MotionConfig></LazyMotion>;
}
