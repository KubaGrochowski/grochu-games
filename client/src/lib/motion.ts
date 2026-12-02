import { useReducedMotion as useMotionReduced } from 'motion/react';
import type { Transition } from 'motion/react';

/** Miękka sprężyna z specu (stiffness ~200, damping ~20). */
export const softSpring: Transition = { type: 'spring', stiffness: 200, damping: 20 };

/** Sprężyna do tapnięć — trochę żwawsza, ale wciąż miękka. */
export const tapSpring: Transition = { type: 'spring', stiffness: 420, damping: 18 };

/** Podskok paneli: 0.8 → 1.05 → 1. */
export const popIn = {
  initial: { scale: 0.8, opacity: 0 },
  animate: { scale: [0.8, 1.05, 1], opacity: 1 },
  exit: { scale: 0.9, opacity: 0 },
  transition: { duration: 0.42, times: [0, 0.65, 1], ease: [0.45, 0, 0.25, 1] },
} as const;

export const fadeOnly = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.18 },
} as const;

/** true, gdy użytkownik prosi o ograniczenie ruchu. */
export function useReducedMotion(): boolean {
  return useMotionReduced() ?? false;
}
