import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '../lib/motion';
import { sfx } from '../lib/sfx';

type Stage = '3' | '2' | '1' | 'GO' | null;

const GO_HOLD_MS = 700;

function stageAt(remaining: number): Stage {
  if (remaining > 3000) return null;
  if (remaining > 2000) return '3';
  if (remaining > 1000) return '2';
  if (remaining > 0) return '1';
  if (remaining > -GO_HOLD_MS) return 'GO';
  return null;
}

interface Props {
  /** Moment „GO!” (Date.now() w ms). Cyfry 3-2-1 pojawiają się w 3 sekundach przed nim. */
  startAt: number;
  onDone?: () => void;
}

/**
 * Odliczanie 3-2-1-GO zsynchronizowane z `startAt` (ten sam zegar u wszystkich graczy).
 * Cyfry pojawiają się z rozbłyskiem poświaty i powoli gasną; „GO!” w --pea z falą światła.
 */
export function Countdown({ startAt, onDone }: Props) {
  const [stage, setStage] = useState<Stage>(() => stageAt(startAt - Date.now()));
  const reduced = useReducedMotion();
  const done = useRef(false);
  const doneCb = useRef(onDone);
  doneCb.current = onDone;

  useEffect(() => {
    done.current = false;
    let raf = 0;
    let last: Stage = null;
    const tick = () => {
      const remaining = startAt - Date.now();
      const s = stageAt(remaining);
      if (s !== last) {
        last = s;
        setStage(s);
        if (s === 'GO') sfx.play('go');
        else if (s) sfx.play('tick');
      }
      if (remaining <= -GO_HOLD_MS) {
        if (!done.current) {
          done.current = true;
          doneCb.current?.();
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [startAt]);

  return (
    <div className="countdown" aria-live="assertive">
      <AnimatePresence>
        {stage && (
          <motion.div
            key={stage}
            className={`countdown__item ${stage === 'GO' ? 'countdown__item--go' : ''}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.7 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            // krótko — sprężyna gasłaby ~1 s i zasłaniała początek gry
            exit={{ opacity: 0, scale: reduced ? 1 : 0.85, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          >
            <span className="countdown__flash" />
            <span className="countdown__text t-display">{stage === 'GO' ? 'GO!' : stage}</span>
            {stage === 'GO' && !reduced && <span className="countdown__wave" />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
