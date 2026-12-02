import { useEffect, useMemo, useRef, useState } from 'react';
import { CELOWNIK, GAMES, celownikSpots } from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Pea, type PeaEmote } from '../../pea/Pea';
import './celownik.css';

const DUR = GAMES.celownik.durationMs;

interface Fly {
  idx: number;
  life: number;
}

/**
 * Celownik: świetliki zapalają się w miejscach z seeda (ta sama kolejność u wszystkich), po 3 naraz,
 * i gasną coraz szybciej. Wynik = ile złapanych w 20 s.
 */
export function Celownik({ seed, startAt, onFinish }: MiniGameProps) {
  const spots = useMemo(() => celownikSpots(seed), [seed]);
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('celownik', onFinish);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [flies, setFlies] = useState<Fly[]>([]);
  const next = useRef(0);
  const timers = useRef(new Map<number, number>());
  const [emote, setEmote] = useState<PeaEmote>('calm');

  const stage = useGameClock(startAt, DUR, () => finish(scoreRef.current));

  const lifeNow = () => {
    const p = Math.min(1, Math.max(0, (Date.now() - startAt) / DUR));
    return Math.round(CELOWNIK.lifeStartMs + (CELOWNIK.lifeEndMs - CELOWNIK.lifeStartMs) * p);
  };

  const spawn = () => {
    if (Date.now() >= startAt + DUR) return;
    const idx = next.current++ % spots.length;
    const life = lifeNow();
    setFlies((f) => [...f, { idx, life }]);
    timers.current.set(
      idx,
      window.setTimeout(() => {
        timers.current.delete(idx);
        setFlies((f) => f.filter((x) => x.idx !== idx));
        spawn();
      }, life),
    );
  };

  useEffect(() => {
    if (stage !== 'run') return;
    const ts = [0, 350, 700].slice(0, CELOWNIK.together).map((d) => window.setTimeout(spawn, d));
    return () => ts.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  useEffect(() => {
    if (stage === 'end') setFlies([]);
  }, [stage]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const catchFly = (idx: number, x: number, y: number) => {
    const t = timers.current.get(idx);
    if (t == null || stage !== 'run') return;
    window.clearTimeout(t);
    timers.current.delete(idx);
    setFlies((f) => f.filter((q) => q.idx !== idx));
    scoreRef.current += 1;
    setScore(scoreRef.current);
    shell.current?.good(x, y, { count: 14 });
    setEmote(scoreRef.current % 5 === 0 ? 'happy' : 'smug');
    window.setTimeout(spawn, 120);
  };

  return (
    <GameShell ref={shell} startAt={startAt} durationMs={DUR} stage={stage} score={score} scoreLabel="złapane" className="celownik">
      {flies.map((f) => {
        const p = spots[f.idx];
        return (
          <button
            key={f.idx}
            type="button"
            className="celownik__fly needs-motion"
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, animationDuration: `${f.life}ms` }}
            aria-label="Świetlik"
            onPointerDown={(e) => {
              e.preventDefault();
              catchFly(f.idx, e.clientX, e.clientY);
            }}
          >
            <span className="celownik__core" />
          </button>
        );
      })}
      <div className="celownik__pea">
        <Pea size={54} emote={emote} replayKey={score} gaze={{ x: 0, y: -1 }} />
      </div>
    </GameShell>
  );
}
