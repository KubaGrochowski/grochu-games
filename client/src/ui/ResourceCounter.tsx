import { useEffect, useRef, type ReactNode } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { PlusIcon } from './icons';
import { useReducedMotion } from '../lib/motion';
import { sfx } from '../lib/sfx';

interface Props {
  icon: ReactNode;
  value: number;
  label: string;
  onPlus?: () => void;
}

/** Kapsułka zasobu: ikona, liczba (podskakuje przy zmianie), zielony „+”. */
export function ResourceCounter({ icon, value, label, onPlus }: Props) {
  const controls = useAnimationControls();
  const prev = useRef(value);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (prev.current !== value && !reduced) {
      void controls.start({ scale: [1, 1.25, 0.95, 1], transition: { duration: 0.45 } });
    }
    prev.current = value;
  }, [value, controls, reduced]);

  return (
    <div className="counter" aria-label={`${label}: ${value}`}>
      <motion.span animate={controls} style={{ display: 'grid' }}>
        {icon}
      </motion.span>
      <motion.span className="counter__value num" animate={controls}>
        {value.toLocaleString('pl-PL')}
      </motion.span>
      {onPlus && (
        <button
          type="button"
          className="counter__plus"
          aria-label={`Zdobądź więcej: ${label}`}
          onClick={() => {
            sfx.play('pop');
            onPlus();
          }}
        >
          <PlusIcon size={16} />
        </button>
      )}
    </div>
  );
}
