import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, SIMON_RUN, simonSequence, simonStepMs } from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Pea } from '../../pea/Pea';
import { sfx } from '../../lib/sfx';
import './simon.css';

const DUR = GAMES.simon.durationMs;
const COLORS = ['var(--firefly)', 'var(--pea)', 'var(--mist)', 'var(--rose)'];
const NAMES = ['żółty', 'zielony', 'niebieski', 'różowy'];
/** Klawisze 1–4 (kolejność jak na ekranie). */
const KEYS = ['1', '2', '3', '4'];

type Turn = 'wait' | 'show' | 'input' | 'ok' | 'bad';
/** Najpierw musi zniknąć „GO!”. */
const FIRST_MS = 700;
const TEXT: Record<Turn, string> = { wait: '', show: 'Patrz…', input: 'Powtórz!', ok: 'Dobrze!', bad: 'Od początku…' };

/**
 * Simon: grzybki świecą w kolejności z seeda, trzeba ją powtórzyć; zaczyna się od 4, każda udana runda = o jeden dłużej, do 8.
 * Pomyłka = od początku, z nową sekwencją. Wynik = najdłuższa powtórzona sekwencja; kto powtórzy 8, kończy od razu i liczy się czas.
 */
export function Simon({ seed, startAt, onFinish }: MiniGameProps) {
  const [attempt, setAttempt] = useState(0);
  const seq = useMemo(() => simonSequence(seed, attempt), [seed, attempt]);
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('simon', onFinish);
  /** Najdłuższa powtórzona sekwencja (0 = jeszcze żadna). */
  const best = useRef(0);
  const len = useRef<number>(SIMON_RUN.from);
  const [score, setScore] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [turn, setTurnState] = useState<Turn>('wait');
  const turnRef = useRef<Turn>('wait');
  const step = useRef(0);
  const timers = useRef<number[]>([]);
  const litTimer = useRef(0);
  const stage = useGameClock(startAt, DUR, () => finish(best.current));

  const setTurn = (t: Turn) => {
    turnRef.current = t;
    setTurnState(t);
  };
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    window.clearTimeout(litTimer.current);
  };

  const show = () => {
    const n = len.current;
    clear();
    setLit(null);
    setTurn('show');
    step.current = 0;
    const { on, gap } = simonStepMs(n);
    for (let i = 0; i < n; i++) {
      later(() => {
        setLit(seq[i]);
        sfx.note(seq[i]);
      }, i * (on + gap));
      later(() => setLit(null), i * (on + gap) + on);
    }
    later(() => setTurn('input'), n * (on + gap));
  };

  // pokaz po pomyłce startuje już z nową sekwencją
  const showRef = useRef(show);
  showRef.current = show;

  useEffect(() => {
    if (stage === 'run') later(show, FIRST_MS);
    else {
      setLit(null);
      setTurn('wait');
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const press = (i: number, x?: number, y?: number) => {
    if (stage !== 'run' || turnRef.current !== 'input') return;
    window.clearTimeout(litTimer.current);
    if (seq[step.current] !== i) {
      setLit(null);
      setTurn('bad');
      shell.current?.bad();
      len.current = SIMON_RUN.from;
      setAttempt((a) => a + 1);
      later(() => showRef.current(), 900);
      return;
    }
    setLit(i);
    litTimer.current = window.setTimeout(() => setLit(null), 180);
    sfx.note(i);
    step.current += 1;
    if (step.current >= len.current) {
      const done = len.current;
      len.current += 1;
      best.current = Math.max(best.current, done);
      setScore(best.current);
      setTurn('ok');
      const r = shell.current?.rect();
      shell.current?.good(x ?? (r ? r.left + r.width / 2 : 0), y ?? (r ? r.top + r.height / 2 : 0), { sound: false });
      if (done >= SIMON_RUN.to) finish(SIMON_RUN.win - (Date.now() - startAt));
      else later(show, 550);
    }
  };

  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = KEYS.indexOf(e.key);
      if (i >= 0 && !e.repeat) pressRef.current(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <GameShell ref={shell} startAt={startAt} durationMs={DUR} stage={stage} score={score} scoreLabel="najdłuższa">
      <div className="simon">
        <div className="simon__top">
          <Pea size={54} emote={turn === 'bad' ? 'sad' : turn === 'ok' ? 'happy' : turn === 'show' ? 'shocked' : 'calm'} gaze={{ x: 0, y: 1 }} />
          <p className="simon__text t-display t-on-dark" aria-live="polite">
            {TEXT[turn]}
          </p>
        </div>
        <div className={`simon__pads ${turn === 'input' ? 'is-active' : ''}`}>
          {COLORS.map((c, i) => (
            <button
              key={c}
              type="button"
              className={`simon__pad ${lit === i ? 'is-lit' : ''}`}
              style={{ ['--c' as string]: c }}
              aria-label={`Grzybek ${NAMES[i]}`}
              onPointerDown={(e) => {
                e.preventDefault();
                press(i, e.clientX, e.clientY);
              }}
            >
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <path d="M41 52 Q44 74 37 90 Q50 97 63 90 Q56 74 59 52 Z" fill="var(--text-dim)" stroke="var(--outline)" strokeWidth="4" />
                <path d="M8 56 Q10 14 50 14 Q90 14 92 56 Q50 68 8 56 Z" fill="var(--c)" stroke="var(--outline)" strokeWidth="4" />
                <circle cx="34" cy="36" r="6" fill="rgba(255,255,255,0.45)" />
                <circle cx="58" cy="28" r="4" fill="rgba(255,255,255,0.45)" />
                <circle cx="68" cy="45" r="5" fill="rgba(255,255,255,0.45)" />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
