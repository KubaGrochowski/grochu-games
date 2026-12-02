import { useEffect, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { Pea } from '../../pea/Pea';
import { useReducedMotion } from '../../lib/motion';
import { sfx } from '../../lib/sfx';
import { useAuth } from '../../auth/useAuth';

interface Props {
  /** Zmiana wartości = groszek podskakuje (np. po wciśnięciu BATTLE). */
  rageKey: number;
}

/** Twój groszek (w tym, co nosi) — wściekły, nad przyciskiem BATTLE: drży, tupie, prycha parą. */
export function Mascot({ rageKey }: Props) {
  const { look } = useAuth();
  const reduced = useReducedMotion();
  const body = useAnimationControls();
  const puff = useAnimationControls();
  const [replay, setReplay] = useState(0);

  const jump = (hard: boolean) => {
    if (reduced) return;
    void body.start({
      y: hard ? [0, -26, 0, -8, 0] : [0, -10, 0],
      scaleY: hard ? [1, 1.08, 0.86, 1.03, 1] : [1, 1.04, 0.92, 1],
      scaleX: hard ? [1, 0.94, 1.14, 0.98, 1] : [1, 0.97, 1.06, 1],
      transition: { duration: hard ? 0.6 : 0.36 },
    });
    void puff.start({ opacity: [0, 1, 0], y: [0, -16], scale: [0.5, 1.2], transition: { duration: 0.7 } });
  };

  // co 4–8 s tupnięcie albo prychnięcie
  useEffect(() => {
    if (reduced) return;
    let t: number;
    const loop = () => {
      t = window.setTimeout(
        () => {
          if (Math.random() < 0.5) jump(false);
          else void puff.start({ opacity: [0, 1, 0], y: [0, -16], scale: [0.5, 1.2], transition: { duration: 0.7 } });
          loop();
        },
        4000 + Math.random() * 4000,
      );
    };
    loop();
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useEffect(() => {
    if (!rageKey) return;
    jump(true);
    setReplay((r) => r + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rageKey]);

  return (
    <div className="mascot">
      <motion.span className="mascot__puff mascot__puff--l" animate={puff} initial={{ opacity: 0 }} />
      <motion.span className="mascot__puff mascot__puff--r" animate={puff} initial={{ opacity: 0 }} />
      <motion.button
        type="button"
        className="mascot__btn"
        aria-label="Twój groszek"
        animate={body}
        style={{ originY: 1 }}
        onClick={() => {
          sfx.play('thud');
          jump(true);
          setReplay((r) => r + 1);
        }}
      >
        <span className={reduced ? 'mascot__still' : 'mascot__tremble'}>
          <Pea size={150} look={look} emote="angry" replayKey={replay} title="Twój groszek" />
        </span>
      </motion.button>
    </div>
  );
}
