import type { ReactNode } from 'react';
import { motion, type MotionStyle } from 'motion/react';
import { fadeOnly, popIn, useReducedMotion } from '../lib/motion';

export function Ribbon({ children }: { children: ReactNode }) {
  return (
    <div className="ribbon" role="presentation">
      <span className="ribbon__end ribbon__end--l" />
      <span className="ribbon__body">{children}</span>
      <span className="ribbon__end ribbon__end--r" />
    </div>
  );
}

interface PanelProps {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: MotionStyle;
  /** Animacja wejścia z „podskokiem” (0.8 → 1.05 → 1). */
  pop?: boolean;
}

/** Brzozowy panel z zieloną wstęgą-nagłówkiem. */
export function Panel({ title, children, className = '', style, pop = true }: PanelProps) {
  const reduced = useReducedMotion();
  const anim = !pop ? {} : reduced ? fadeOnly : popIn;
  return (
    <motion.section
      className={`panel ${title ? '' : 'panel--no-ribbon'} ${className}`}
      style={style}
      aria-label={typeof title === 'string' ? title : undefined}
      {...anim}
    >
      {title && <Ribbon>{title}</Ribbon>}
      {children}
    </motion.section>
  );
}
