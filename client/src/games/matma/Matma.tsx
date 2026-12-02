import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, matmaTasks } from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Pea, type PeaEmote } from '../../pea/Pea';
import './matma.css';

const DUR = GAMES.matma.durationMs;
/** Po pomyłce chwilę widać poprawny wynik, przyciski są zablokowane. */
const WRONG_MS = 700;

/**
 * Matma: 100 różnych działań z seeda, coraz trudniejsze; wybierasz jeden z dwóch wyników.
 * Pomyłka = −1 punkt (nigdy poniżej 0) i chwila przerwy — inaczej opłacałoby się klikać na ślepo.
 */
export function Matma({ seed, startAt, onFinish }: MiniGameProps) {
  const tasks = useMemo(() => matmaTasks(seed), [seed]);
  const shell = useRef<ShellHandle>(null);
  const eq = useRef<HTMLDivElement>(null);
  const finish = useFinishOnce('matma', onFinish);
  const scoreRef = useRef(0);
  const idx = useRef(0);
  const wrong = useRef<number | null>(null);
  const timer = useRef(0);
  const [view, setView] = useState<{ i: number; score: number; wrong: number | null }>({ i: 0, score: 0, wrong: null });
  const [emote, setEmote] = useState<PeaEmote>('calm');
  const stage = useGameClock(startAt, DUR, () => finish(scoreRef.current));
  const sync = () => setView({ i: idx.current, score: scoreRef.current, wrong: wrong.current });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const next = () => {
    idx.current = (idx.current + 1) % tasks.length;
    wrong.current = null;
    sync();
  };

  const choose = (side: number) => {
    if (stage !== 'run' || wrong.current != null) return;
    const t = tasks[idx.current];
    if (t.options[side] === t.answer) {
      scoreRef.current += 1;
      const r = eq.current?.getBoundingClientRect();
      if (r) shell.current?.good(r.left + r.width / 2, r.top - 45); // nad działaniem, żeby nie zasłaniać następnego
      setEmote('happy');
      next();
    } else {
      scoreRef.current = Math.max(0, scoreRef.current - 1);
      wrong.current = side;
      shell.current?.bad();
      setEmote('sad');
      sync();
      timer.current = window.setTimeout(next, WRONG_MS);
    }
  };

  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const side = e.key === 'ArrowLeft' || e.key === '1' ? 0 : e.key === 'ArrowRight' || e.key === '2' ? 1 : -1;
      if (side >= 0 && !e.repeat) chooseRef.current(side);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const task = tasks[view.i];
  return (
    <GameShell ref={shell} startAt={startAt} durationMs={DUR} stage={stage} score={view.score} scoreLabel="punkty">
      <div className="matma">
        <div className="matma__top">
          <Pea size={60} emote={emote} replayKey={view.score} gaze={{ x: 0, y: 1 }} />
          {/* przed startem działanie ukryte — nikt nie liczy na zapas */}
          <div ref={eq} className="matma__eq num t-display t-on-dark">
            {stage === 'pre' ? '? + ?' : task.text}
          </div>
        </div>
        <div className="matma__opts">
          {task.options.map((n, side) => (
            <button
              key={side}
              type="button"
              className={`matma__opt num t-display ${view.wrong == null ? '' : n === task.answer ? 'is-right' : 'is-wrong'}`}
              disabled={stage !== 'run'}
              onPointerDown={(e) => {
                e.preventDefault();
                choose(side);
              }}
            >
              {stage === 'pre' ? '?' : n}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
