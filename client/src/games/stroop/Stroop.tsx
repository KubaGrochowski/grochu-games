import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, STROOP_COLORS, STROOP_PENALTY_MS, stroopTrials } from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Pea, type PeaEmote } from '../../pea/Pea';
import './stroop.css';

const DUR = GAMES.stroop.durationMs;

/**
 * Stroop: słowo mówi jeden kolor, a napisane jest innym — wybierz kolor czcionki.
 * Pomyłka = krótka blokada i następne słowo. Wynik = poprawne w 30 s.
 */
export function Stroop({ seed, startAt, onFinish }: MiniGameProps) {
  const trials = useMemo(() => stroopTrials(seed), [seed]);
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('stroop', onFinish);
  const scoreRef = useRef(0);
  const idx = useRef(0);
  const lock = useRef(false);
  const timer = useRef(0);
  const [view, setView] = useState({ i: 0, score: 0, locked: false });
  const [emote, setEmote] = useState<PeaEmote>('calm');
  const stage = useGameClock(startAt, DUR, () => finish(scoreRef.current));
  const sync = () => setView({ i: idx.current, score: scoreRef.current, locked: lock.current });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const next = () => {
    idx.current = (idx.current + 1) % trials.length;
    lock.current = false;
    sync();
  };

  const choose = (c: number, x?: number, y?: number) => {
    if (stage !== 'run' || lock.current) return;
    if (trials[idx.current].ink === c) {
      scoreRef.current += 1;
      const r = shell.current?.rect();
      shell.current?.good(x ?? (r ? r.left + r.width / 2 : 0), y ?? (r ? r.top + r.height / 3 : 0), { color: STROOP_COLORS[c].hex });
      setEmote('happy');
      next();
    } else {
      lock.current = true;
      shell.current?.bad();
      setEmote('sad');
      sync();
      timer.current = window.setTimeout(next, STROOP_PENALTY_MS);
    }
  };

  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const c = ['1', '2', '3', '4'].indexOf(e.key);
      if (c >= 0 && !e.repeat) chooseRef.current(c);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const t = trials[view.i];
  return (
    <GameShell ref={shell} startAt={startAt} durationMs={DUR} stage={stage} score={view.score} scoreLabel="dobrze">
      <div className="stroop">
        <div className="stroop__top">
          <Pea size={60} emote={emote} replayKey={view.score} gaze={{ x: 0, y: 1 }} />
          <p className="stroop__word t-display" style={{ color: stage === 'pre' ? undefined : STROOP_COLORS[t.ink].hex }}>
            {stage === 'pre' ? '…' : STROOP_COLORS[t.word].label}
          </p>
          <p className="stroop__hint">Jakim kolorem to napisano?</p>
        </div>
        <div className={`stroop__btns ${view.locked ? 'is-locked' : ''}`}>
          {STROOP_COLORS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className="stroop__btn t-display"
              style={{ background: c.hex }}
              onPointerDown={(e) => {
                e.preventDefault();
                choose(i, e.clientX, e.clientY);
              }}
            >
              {c.id}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
