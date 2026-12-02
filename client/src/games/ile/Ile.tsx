import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, ILE, ileRounds } from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Keypad } from '../kit/Keypad';
import { sfx } from '../../lib/sfx';
import './ile.css';

const DUR = GAMES.ile.durationMs;
const READY_MS = 350;
/** Przed pierwszą rundą dłużej — najpierw musi zniknąć „GO!”. */
const FIRST_READY_MS = 1100;
const FEEDBACK_MS = 700;

type Step = 'ready' | 'show' | 'ask' | 'feedback';

/**
 * Ile ich?: świetliki widać przez 1 s, potem wpisujesz, ile ich było (najwyżej 10).
 * Rundy lecą do końca czasu. Wynik = ile razy trafione dokładnie.
 */
export function Ile({ seed, startAt, onFinish }: MiniGameProps) {
  const rounds = useMemo(() => ileRounds(seed), [seed]);
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('ile', onFinish);
  const scoreRef = useRef(0);
  const [round, setRound] = useState(0);
  const [step, setStep] = useState<Step>('ready');
  const [typed, setTyped] = useState('');
  const [score, setScore] = useState(0);
  const stage = useGameClock(startAt, DUR, () => finish(scoreRef.current));

  useEffect(() => {
    if (stage !== 'run') return;
    let t = 0;
    if (step === 'ready') t = window.setTimeout(() => setStep('show'), round === 0 ? FIRST_READY_MS : READY_MS);
    if (step === 'show') {
      sfx.play('tick');
      t = window.setTimeout(() => setStep('ask'), ILE.showMs);
    }
    if (step === 'feedback')
      t = window.setTimeout(() => {
        setRound((round + 1) % rounds.length);
        setTyped('');
        setStep('ready');
      }, FEEDBACK_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, step, round]);

  const asking = stage === 'run' && step === 'ask';
  const count = rounds[round].length;
  const ok = () => {
    if (!asking || !typed) return;
    if (Number(typed) === count) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      const r = shell.current?.rect();
      if (r) shell.current?.good(r.left + r.width / 2, r.top + r.height / 4, { count: 20 });
    } else shell.current?.bad();
    setStep('feedback');
  };

  const miss = step === 'feedback' ? Math.abs(Number(typed) - count) : 0;
  return (
    <GameShell
      ref={shell}
      startAt={startAt}
      durationMs={DUR}
      stage={stage}
      score={score}
      scoreLabel="trafione"
    >
      <div className="ile">
        <div className="ile__sky">
          {stage === 'run' &&
            (step === 'show' || step === 'feedback') &&
            rounds[round].map((p, i) => (
              <span key={i} className={`ile__fly ${step === 'feedback' ? 'is-dim' : ''}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} />
            ))}
          {stage === 'run' && step === 'ready' && <p className="ile__msg t-display t-on-dark">Uwaga…</p>}
          {step === 'ask' && <p className="ile__msg t-display t-on-dark">Ile ich było?</p>}
          {step === 'feedback' && (
            <p className="ile__msg ile__msg--big num t-display t-on-dark">
              {count}
              <small>{miss === 0 ? 'Idealnie!' : `pomyłka o ${miss}`}</small>
            </p>
          )}
        </div>
        <div className="ile__ans num t-display">{typed || '?'}</div>
        <Keypad
          disabled={!asking}
          onDigit={(d) => asking && setTyped((t) => (t.length < 2 ? t + d : t))}
          onBack={() => asking && setTyped((t) => t.slice(0, -1))}
          onOk={ok}
        />
      </div>
    </GameShell>
  );
}
