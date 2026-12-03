import { useEffect, useState } from 'react';
import { formatScore, type GameId } from '@grochu/shared';
import { MINI_GAMES } from '../games';
import { Countdown } from '../games/Countdown';
import { Panel } from '../ui/Panel';
import { TimedBar } from '../ui/TimedBar';
import { TIMING } from '../battle/types';
import { Button } from '../ui/Button';
import { Pea } from '../pea/Pea';
import { GameIcon } from '../games/GameIcon';
import '../battle/battle.css';
import './gametest.css';

type Phase = 'intro' | 'play' | 'result';

const INTRO_MS = TIMING.instructionsMs;
const COUNTDOWN_MS = 3000;

const GOALS: Record<GameId, [number, number]> = {
  refleks: [300, 450],
  celownik: [28, 16],
  simon: [6, 4],
  matma: [20, 12],
  ile: [8, 5],
  stroop: [22, 12],
  klikacz: [70, 45],
  balans: [25000, 12000],
  rzut: [10, 5],
};

function newSeed() {
  return (Math.random() * 2 ** 32) >>> 0;
}

/**
 * Offline'owy tester minigry: instrukcja (2–3 s) → odliczanie 3-2-1-GO → gra → wynik.
 * W bitwie (etap 7) seed i startAt przyjdą z serwera (`round:spin`).
 */
export function GameTest({ gameId }: { gameId: GameId }) {
  const game = MINI_GAMES[gameId];
  const [phase, setPhase] = useState<Phase>('intro');
  const [seed, setSeed] = useState(newSeed);
  const [startAt, setStartAt] = useState(0);
  const [introAt, setIntroAt] = useState(() => Date.now());
  const [score, setScore] = useState<number | null>(null);
  const [round, setRound] = useState(0);

  // instrukcja znika sama po 2,5 s
  useEffect(() => {
    if (phase !== 'intro') return;
    const t = window.setTimeout(() => {
      setStartAt(Date.now() + COUNTDOWN_MS);
      setPhase('play');
    }, INTRO_MS);
    return () => window.clearTimeout(t);
  }, [phase, round]);

  if (!game) {
    return (
      <div className="gt">
        <Panel title="Brak gry">
          <p>Minigra „{gameId}” jeszcze nie istnieje.</p>
          <Button onClick={() => (location.hash = '')}>Do ogródka</Button>
        </Panel>
      </div>
    );
  }

  const restart = (sameSeed: boolean) => {
    if (!sameSeed) setSeed(newSeed());
    setScore(null);
    setIntroAt(Date.now());
    setRound((r) => r + 1);
    setPhase('intro');
  };

  const Game = game.Component;
  // [świetnie, nieźle] — progi tylko do komentarza w testerze
  const [great, fine] = GOALS[gameId];
  const reached = (goal: number) => score != null && (game.scoreDirection === 'lower' ? score <= goal : score >= goal);
  const verdict = reached(great) ? 'Świetnie!' : reached(fine) ? 'Nieźle!' : 'Groszek zaspał…';

  return (
    <div className="gt">
      <header className="gt__bar">
        <Button variant="light" size="sm" onClick={() => (location.hash = '#/katalog')}>
          ← Katalog
        </Button>
        <span className="gt__title t-display t-on-dark">{game.name}</span>
        <code className="gt__seed">seed {seed}</code>
      </header>

      <div className="gt__arena">
        {phase === 'intro' && (
          <div className="gt__center">
            <Panel key={round} title={game.name}>
              <div className="gt__intro">
                <span className="binstr__icon">
                  <GameIcon id={gameId} size={48} />
                </span>
                <p>{game.instructions}</p>
                <p className="gt__meta">
                  {game.durationMs / 1000} s · {game.scoreDirection === 'lower' ? 'mniej = lepiej' : 'więcej = lepiej'}
                </p>
                <TimedBar startAt={introAt} durationMs={INTRO_MS - 150} />
              </div>
            </Panel>
          </div>
        )}

        {phase !== 'intro' && (
          <div className="gt__game">
            <Game
              key={`${round}-${seed}`}
              seed={seed}
              startAt={startAt}
              onFinish={(s) => {
                setScore(s);
                window.setTimeout(() => setPhase('result'), 700);
              }}
            />
            {phase === 'play' && <Countdown key={startAt} startAt={startAt} />}
          </div>
        )}

        {phase === 'result' && score != null && (
          <div className="gt__overlay">
            <Panel title="Wynik">
              <div className="gt__result">
                <Pea size={110} emote={reached(great) ? 'happy' : reached(fine) ? 'smug' : 'sad'} />
                <div className="gt__score t-display num">
                  {formatScore(gameId, score)}
                </div>
                <div className="gt__verdict">{verdict}</div>
                <div className="gt__actions">
                  <Button onClick={() => restart(false)}>Zagraj jeszcze raz</Button>
                  <Button variant="light" onClick={() => restart(true)}>
                    Ten sam seed
                  </Button>
                </div>
              </div>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
