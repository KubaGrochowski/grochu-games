import { useEffect } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { useReducedMotion } from '../lib/motion';
import { sfx } from '../lib/sfx';

interface Props {
  onPress: () => void;
}

/** Duże skrzyżowane miecze — rysowane w kodzie, bez zapożyczonych grafik. */
function Swords({ clash }: { clash: ReturnType<typeof useAnimationControls> }) {
  const blade = (
    <g>
      <path d="M8 6 L30 28" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
      <path d="M8 6 L30 28" stroke="var(--ui-gray-1)" strokeWidth={1.6} strokeLinecap="round" opacity={0.9} />
      <path d="M26 33 L35 24" stroke="#fff" strokeWidth={4.5} strokeLinecap="round" />
      <path d="M32 31 L39 38" stroke="var(--pea)" strokeWidth={5} strokeLinecap="round" />
      <circle cx="40" cy="39" r="2.6" fill="#fff" />
    </g>
  );
  return (
    <svg className="battle__swords" viewBox="0 0 46 46" aria-hidden="true">
      <motion.g initial={{ rotate: 0, x: 0 }} animate={clash} custom={-1} style={{ originX: '50%', originY: '60%' }}>
        {blade}
      </motion.g>
      <motion.g initial={{ rotate: 0, x: 0 }} animate={clash} custom={1} style={{ originX: '50%', originY: '60%' }}>
        <g transform="translate(46 0) scale(-1 1)">{blade}</g>
      </motion.g>
    </svg>
  );
}

/** Przycisk BATTLE: pulsuje poświatą, miecze co ~5 s „ścierają się” z iskrą. */
export function BattleButton({ onPress }: Props) {
  const clash = useAnimationControls();
  const spark = useAnimationControls();
  const bounce = useAnimationControls();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      void clash.start((dir: number) => ({
        rotate: [0, dir * 14, dir * -6, 0],
        transition: { duration: 0.55, times: [0, 0.35, 0.6, 1] },
      }));
      void spark.start({ opacity: [0, 1, 0], scale: [0.4, 1.8, 2.4], transition: { duration: 0.5, delay: 0.16 } });
    }, 5000);
    return () => window.clearInterval(id);
  }, [clash, spark, reduced]);

  return (
    <motion.button
      type="button"
      className="battle"
      animate={bounce}
      onPointerDown={() => sfx.play('pop')}
      onClick={() => {
        sfx.play('ding');
        if (!reduced) void bounce.start({ scale: [1, 1.12, 0.96, 1], transition: { duration: 0.45 } });
        onPress();
      }}
    >
      <span style={{ position: 'relative' }}>
        <Swords clash={clash} />
        <motion.span className="battle__spark" animate={spark} />
      </span>
      <span className="battle__label">BATTLE</span>
    </motion.button>
  );
}
