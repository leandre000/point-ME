'use client';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';

/** Emil Kowalski's strong ease-out. Everything here explains the product once, so it may take longer than interface motion. */
const OUT = [0.23, 1, 0.32, 1] as const;

/** A new item arrives from below, because it was added at the end. Used for offers and messages that come in while you watch. */
export function Arrive({ children, className }: { children: React.ReactNode; className?: string }) {
  return <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user"><m.div className={className} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: OUT }}>{children}</m.div></MotionConfig></LazyMotion>;
}
