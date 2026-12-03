import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { GAMES, type GameId } from '@grochu/shared';
import { ParticleLayer, type BurstOptions, type ParticleLayerHandle } from '../../fx/ParticleLayer';
import { sfx } from '../../lib/sfx';
import './kit.css';

export type Stage = 'pre' | 'run' | 'end';

/**
 * Zegar minigry: 'pre' do `startAt`, 'run' przez `durationMs`, potem 'end' i jednorazowo `onEnd()`.
 * Wszystko z Date.now() (startAt jest już przeliczony z zegara bazy).
 */
export function useGameClock(startAt: number, durationMs: number, onEnd: () => void): Stage {
  const stageOf = () => {
    const t = Date.now();
    return t < startAt ? 'pre' : t < startAt + durationMs ? 'run' : 'end';
  };
  const [stage, setStage] = useState<Stage>(stageOf);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const ended = useRef(false);

  useEffect(() => {
    const ts: number[] = [];
    const now = Date.now();
    if (now < startAt) ts.push(window.setTimeout(() => setStage('run'), startAt - now));
    ts.push(
      window.setTimeout(() => {
        setStage('end');
        if (!ended.current) {
          ended.current = true;
          onEndRef.current();
        }
      }, Math.max(0, startAt + durationMs - now)),
    );
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [startAt, durationMs]);

  return stage;
}

/** Wywołaj onFinish dokładnie raz, z wynikiem przyciętym do zakresu, który przyjmuje baza. */
export function useFinishOnce(gameId: GameId, onFinish: (score: number) => void) {
  const done = useRef(false);
  const ref = useRef(onFinish);
  ref.current = onFinish;
  return (score: number) => {
    if (done.current) return;
    done.current = true;
    const [lo, hi] = GAMES[gameId].scoreRange;
    ref.current(Math.min(hi, Math.max(lo, Math.round(score))));
  };
}

function TimeLeft({ startAt, durationMs }: { startAt: number; durationMs: number }) {
  const [s, setS] = useState(() => Math.ceil(durationMs / 1000));
  useEffect(() => {
    const iv = window.setInterval(() => {
      const left = Math.max(0, Math.min(durationMs, startAt + durationMs - Date.now()));
      setS(Math.ceil(left / 1000));
    }, 200);
    return () => window.clearInterval(iv);
  }, [startAt, durationMs]);
  return <span className={`gshell__secs num t-display ${s <= 5 ? 'is-low' : ''}`}>{s}</span>;
}

export interface ShellHandle {
  /** Trafienie: świetliki w punkcie (współrzędne ekranu, np. z eventu). */
  good: (clientX: number, clientY: number, opts?: BurstOptions & { sound?: boolean }) => void;
  /** Błąd: przygaszenie ekranu i drgnięcie. */
  bad: (sound?: boolean) => void;
  /** Prostokąt pola gry (do przeliczania pozycji). */
  rect: () => DOMRect | undefined;
}

interface Props {
  startAt: number;
  durationMs: number;
  stage: Stage;
  /** Gra bez zegara: zamiast czasu pasek postępu (0–1) i napis po lewej, np. „2/5”. */
  goal?: { value: number; label: string };
  /** Wynik na żywo (prawa kapsułka). */
  score?: ReactNode;
  scoreLabel?: string;
  /** Dodatkowy element w pasku (np. „runda 2/6”). */
  extra?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Obudowa każdej minigry: pasek czasu (animacja CSS, bez re-renderów), wynik, pole gry na tle nocy,
 * warstwa cząsteczek i feedback trafienia/błędu (spec 1.4, scena 9).
 */
export const GameShell = forwardRef<ShellHandle, Props>(function GameShell(
  { startAt, durationMs, stage, goal, score, scoreLabel, extra, className, children },
  ref,
) {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const particles = useRef<ParticleLayerHandle>(null);

  useImperativeHandle(ref, () => ({
    good(cx, cy, opts = {}) {
      const r = field.current?.getBoundingClientRect();
      if (r) particles.current?.burst(cx - r.left, cy - r.top, { count: 12, ...opts });
      if (opts.sound !== false) sfx.play('sparkle');
    },
    bad(sound = true) {
      const el = root.current;
      if (el) {
        el.classList.remove('is-bad');
        void el.offsetWidth; // restart animacji
        el.classList.add('is-bad');
      }
      if (sound) sfx.play('thud');
    },
    rect: () => field.current?.getBoundingClientRect(),
  }));

  // pasek czasu: jedna animacja CSS zsynchronizowana z startAt (ujemne opóźnienie = dogonienie)
  // liczone raz na start: zmiana opóźnienia w trakcie przesuwałaby trwającą animację
  const delay = useMemo(() => startAt - Date.now(), [startAt]);

  return (
    <div ref={root} className={`gshell gshell--${stage} ${className ?? ''}`} onAnimationEnd={(e) => e.target === e.currentTarget && e.currentTarget.classList.remove('is-bad')}>
      <div className="gshell__bar">
        {goal ? <span className="gshell__secs gshell__secs--goal num t-display">{goal.label}</span> : <TimeLeft startAt={startAt} durationMs={durationMs} />}
        <div className="gshell__track">
          {goal ? (
            <div className="gshell__fill gshell__fill--goal" style={{ transform: `scaleX(${goal.value})` }} />
          ) : (
            <div className="gshell__fill needs-motion" style={{ animationDuration: `${durationMs}ms`, animationDelay: `${delay}ms` }} />
          )}
        </div>
        {extra}
        {score != null && (
          <span className="gshell__score">
            <span className="gshell__score-val num t-display">{score}</span>
            <span className="gshell__score-label">{scoreLabel}</span>
          </span>
        )}
      </div>
      <div ref={field} className="gshell__field">
        {children}
        <ParticleLayer ref={particles} />
        <span className="gshell__dim" aria-hidden="true" />
      </div>
    </div>
  );
});
