import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, REFLEKS, mulberry32, refleksDelays, refleksScore } from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Pea, type PeaEmote } from '../../pea/Pea';
import { sfx } from '../../lib/sfx';
import './refleks.css';

const DUR = GAMES.refleks.durationMs;

type Phase = 'pre' | 'ready' | 'wait' | 'lit' | 'hit' | 'falstart' | 'late' | 'done';
type Kind = 'hit' | 'falstart' | 'late';

interface AttemptResult {
  ms: number;
  kind: Kind;
}

const MESSAGE: Record<Phase, string> = {
  pre: '',
  ready: 'Przygotuj się…',
  wait: 'Czekaj…',
  lit: 'TERAZ!',
  hit: '',
  falstart: 'Falstart!',
  late: 'Za późno!',
  done: 'Koniec!',
};

/**
 * Refleks: w losowym (z seeda) momencie zapala się świetlik → tap. 5 prób, między nimi 3 s przerwy;
 * wynik = średni czas reakcji w ms (mniej = lepiej). Falstart/brak reakcji = kara. Po piątej wynik idzie od razu.
 * Czas mierzony z `event.timeStamp` (ten sam zegar co performance.now) od klatki zapalenia.
 */
export function Refleks({ seed, startAt, onFinish }: MiniGameProps) {
  const delays = useMemo(() => refleksDelays(mulberry32(seed)), [seed]);
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('refleks', onFinish);
  const [phase, setPhase] = useState<Phase>('pre');
  const [results, setResults] = useState<AttemptResult[]>([]);

  const phaseRef = useRef<Phase>('pre');
  const resultsRef = useRef<AttemptResult[]>([]);
  const litAt = useRef(0);
  const timer = useRef(0);
  const fly = useRef<HTMLDivElement>(null);

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  /** Naraz czeka najwyżej jedno zdarzenie. */
  const later = (fn: () => void, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, ms);
  };

  const stage = useGameClock(startAt, DUR, () => {
    window.clearTimeout(timer.current);
    go('done');
    while (resultsRef.current.length < REFLEKS.attempts) resultsRef.current = [...resultsRef.current, { ms: REFLEKS.penaltyMs, kind: 'late' }];
    finish(refleksScore(resultsRef.current.map((r) => r.ms)));
  });

  const beginAttempt = () => {
    litAt.current = 0;
    go('wait');
    later(() => {
      go('lit');
      sfx.play('tick');
      later(() => record(REFLEKS.penaltyMs, 'late'), REFLEKS.timeoutMs);
    }, delays[resultsRef.current.length]);
  };

  const record = (ms: number, kind: Kind) => {
    resultsRef.current = [...resultsRef.current, { ms: Math.round(ms), kind }];
    setResults(resultsRef.current);
    go(kind);
    if (kind === 'hit') {
      const r = fly.current?.getBoundingClientRect();
      if (r) shell.current?.good(r.left + r.width / 2, r.top + r.height / 2, { count: ms < 300 ? 22 : 12 });
    } else shell.current?.bad();
    if (resultsRef.current.length >= REFLEKS.attempts)
      later(() => {
        go('done');
        finish(refleksScore(resultsRef.current.map((r) => r.ms)));
      }, 900);
    else
      later(() => {
        go('ready');
        later(beginAttempt, REFLEKS.pauseMs - 1200);
      }, 1200);
  };

  useEffect(() => {
    if (stage === 'run') beginAttempt();
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const press = (timeStamp: number) => {
    const p = phaseRef.current;
    if (p === 'wait') {
      record(REFLEKS.penaltyMs, 'falstart');
    } else if (p === 'lit') {
      const rt = timeStamp - litAt.current;
      if (!litAt.current || rt < REFLEKS.minHumanMs) record(REFLEKS.penaltyMs, 'falstart');
      else record(rt, 'hit');
    }
  };

  // klawiatura: spacja / Enter
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return;
      e.preventDefault();
      pressRef.current(e.timeStamp);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // znacznik czasu pierwszej klatki, w której zapalony świetlik jest już narysowany
  useEffect(() => {
    if (phase !== 'lit') return;
    const id = requestAnimationFrame((t) => {
      if (phaseRef.current === 'lit') litAt.current = t;
    });
    return () => cancelAnimationFrame(id);
  }, [phase]);

  const last = results[results.length - 1];
  const emote: PeaEmote =
    phase === 'hit' ? (last && last.ms < 320 ? 'happy' : 'smug') : phase === 'falstart' || phase === 'late' ? 'sad' : phase === 'lit' ? 'shocked' : 'calm';
  const message = phase === 'hit' && last ? `${last.ms} ms` : MESSAGE[phase];

  return (
    <GameShell
      ref={shell}
      startAt={startAt}
      durationMs={DUR}
      stage={stage}
      goal={{ value: results.length / REFLEKS.attempts, label: `${results.length}/${REFLEKS.attempts}` }}
      score={results.length ? refleksScore(results.map((r) => r.ms)) : '—'}
      scoreLabel="średnio ms"
    >
      <div
        className={`refleks refleks--${phase}`}
        onPointerDown={(e) => {
          e.preventDefault();
          press(e.timeStamp);
        }}
        role="button"
        aria-label="Pole gry Refleks — tapnij, gdy świetlik się zapali"
      >
        <div className="refleks__hud">
          {Array.from({ length: REFLEKS.attempts }, (_, i) => {
            const r = results[i];
            const current = i === results.length && stage === 'run' && phase !== 'done';
            return (
              <div key={i} className={`refleks__slot ${current ? 'is-current' : ''} ${r ? `is-${r.kind}` : ''}`}>
                <span className="refleks__slot-label">{i + 1}</span>
                <span className="refleks__slot-value num t-display">{r ? (r.kind === 'hit' ? r.ms : `+${r.ms}`) : '—'}</span>
              </div>
            );
          })}
        </div>

        <div className="refleks__stage">
          <div ref={fly} className="refleks__fly">
            <span className="refleks__halo" />
            <svg viewBox="0 0 100 100" className="refleks__fly-svg" aria-hidden="true">
              <ellipse cx="34" cy="38" rx="16" ry="9" transform="rotate(-30 34 38)" className="refleks__wing" />
              <ellipse cx="66" cy="38" rx="16" ry="9" transform="rotate(30 66 38)" className="refleks__wing" />
              <ellipse cx="50" cy="60" rx="15" ry="19" className="refleks__belly" />
              <circle cx="50" cy="36" r="10" className="refleks__head" />
              <path d="M46 27 42 18M54 27l4-9" stroke="#0E0D12" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>
          <div className="refleks__msg t-display t-on-dark">{message}</div>
        </div>

        <div className="refleks__pea">
          <Pea size={70} emote={emote} gaze={{ x: 0, y: -1 }} replayKey={results.length} />
        </div>
      </div>
    </GameShell>
  );
}
