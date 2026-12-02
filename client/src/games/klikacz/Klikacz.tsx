import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GAMES, KLIKACZ } from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Pea } from '../../pea/Pea';
import { sfx } from '../../lib/sfx';
import { useReducedMotion } from '../../lib/motion';
import './klikacz.css';

const DUR = GAMES.klikacz.durationMs;
/** Przy tylu kliknięciach groszek świeci pełnią światła. */
const FULL = 110;

/**
 * Klikacz: tapuj groszka przez 10 s — każde kliknięcie „ładuje” jego światło (poświata rośnie),
 * co 25 kliknięć rozbłysk. Wynik = liczba kliknięć (z limitem tempa przeciw autoklikerom).
 */
export function Klikacz({ startAt, onFinish }: MiniGameProps) {
  const reduced = useReducedMotion();
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('klikacz', onFinish);
  const [count, setCount] = useState(0);
  const countRef = useRef(0);
  const last = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  const stage = useGameClock(startAt, DUR, () => finish(countRef.current));

  const tap = (e: React.PointerEvent) => {
    e.preventDefault();
    if (stage !== 'run') return;
    if (e.timeStamp - last.current < KLIKACZ.minGapMs) return;
    last.current = e.timeStamp;
    const n = ++countRef.current;
    setCount(n);
    if (!reduced)
      body.current?.animate([{ transform: 'scale(1.08, 0.9)' }, { transform: 'scale(0.97, 1.04)' }, { transform: 'scale(1)' }], {
        duration: 140,
        easing: 'ease-out',
      });
    if (n % 25 === 0) shell.current?.good(e.clientX, e.clientY, { count: 26, speed: 4.5 });
    else {
      shell.current?.good(e.clientX, e.clientY, { count: 3, speed: 2.2, life: 600, sound: false });
      sfx.play('clack');
    }
  };

  const level = Math.min(1, count / FULL);

  return (
    <GameShell ref={shell} startAt={startAt} durationMs={DUR} stage={stage} score={count} scoreLabel="kliknięć" className="klikacz">
      <div className="klikacz__stage" onPointerDown={tap} role="button" aria-label="Tapuj groszka">
        <div className="klikacz__aura" style={{ opacity: 0.15 + level * 0.85, transform: `scale(${0.6 + level * 0.9})` }} />
        <div ref={body} className="klikacz__pea">
          <Pea size={150} emote={stage === 'end' ? 'happy' : count > 0 ? 'angry' : 'calm'} idle={stage !== 'run'} />
        </div>
        <div className="klikacz__meter" aria-hidden="true">
          <div className="klikacz__meter-fill" style={{ transform: `scaleY(${level})` }} />
        </div>
        <AnimatePresence>
          {count > 0 && count % 25 === 0 && (
            <motion.span
              key={count}
              className="klikacz__milestone t-display"
              initial={{ y: 10, opacity: 0, scale: 0.6 }}
              animate={{ y: -30, opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 14 }}
            >
              {count}!
            </motion.span>
          )}
        </AnimatePresence>
        {stage === 'pre' || count === 0 ? <p className="klikacz__hint t-on-dark">Tapuj groszka!</p> : null}
      </div>
    </GameShell>
  );
}
