import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GAMES, RACE, formatScore } from '@grochu/shared';
import { MINI_GAMES } from '../games';
import { Countdown } from '../games/Countdown';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { TimedBar } from '../ui/TimedBar';
import { CheckIcon } from '../ui/icons';
import { useToast } from '../ui/Toast';
import { Pea } from '../pea/Pea';
import { equippedEmote } from '../pea/emote';
import { sfx } from '../lib/sfx';
import { useAuth } from '../auth/useAuth';
import { useBattle } from './useBattle';
import { serverNow, toLocal } from './clock';
import { TIMING, type BattleRound, type BattleState } from './types';
import { RoundResults } from './RoundResults';
import { Podium } from './Podium';
import { Roulette } from './Roulette';
import { GameIcon } from '../games/GameIcon';
import './battle.css';

type Phase =
  | { kind: 'intro' }
  | { kind: 'spin'; round: BattleRound }
  | { kind: 'instr'; round: BattleRound }
  | { kind: 'play'; round: BattleRound }
  | { kind: 'results'; round: BattleRound }
  | { kind: 'final' };

/** Faza wynika wyłącznie z czasów ustalonych przez bazę — u wszystkich ta sama. */
function phaseOf(b: BattleState, now: number): Phase {
  if (b.status === 'finished') {
    const last = [...b.rounds].reverse().find((r) => r.finalizedAt);
    if (last?.finalizedAt && now < last.finalizedAt + TIMING.resultsMs) return { kind: 'results', round: last };
    return { kind: 'final' };
  }
  const cur = b.rounds[b.round - 1];
  const prev = b.rounds[b.round - 2];
  if (!cur) return { kind: 'intro' };
  if (now < cur.spinAt) return prev ? { kind: 'results', round: prev } : { kind: 'intro' };
  if (now < cur.spinAt + TIMING.spinMs) return { kind: 'spin', round: cur };
  if (now < cur.startAt - TIMING.countdownMs) return { kind: 'instr', round: cur };
  return { kind: 'play', round: cur };
}

const keyOf = (p: Phase) => (p.kind === 'intro' || p.kind === 'final' ? p.kind : `${p.kind}-${p.round.round}`);

/** Bieżąca faza. Sprawdzana 10×/s, ale ekran przerysowuje się dopiero, gdy faza się zmieni — inaczej minigry by się cięły. */
function usePhase(b: BattleState | null): Phase | null {
  const [, setKey] = useState('');
  useEffect(() => {
    if (!b) return;
    const check = () => setKey(keyOf(phaseOf(b, serverNow())));
    check();
    const iv = window.setInterval(check, 100);
    return () => window.clearInterval(iv);
  }, [b]);
  return b && phaseOf(b, serverNow());
}

const fmt = (score: number | null, gameId: BattleRound['gameId']) =>
  score == null ? 'brak wyniku' : formatScore(gameId, score);

function Hud({ b, onLeave }: { b: BattleState; onLeave: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const players = b.players.filter((p) => p.status === 'accepted' || p.status === 'left');
  return (
    <header className="bhud">
      <span className="bhud__round t-display t-on-dark">
        Runda{' '}
        <span className="num">
          {Math.max(1, b.round)}/{TIMING.rounds}
        </span>
      </span>
      <div className="bhud__players">
        {players.map((p) => (
          <span key={p.id} className={`bhud__p ${p.status === 'left' ? 'is-left' : ''}`} title={p.nick}>
            <Pea size={24} idle={false} look={p.look} emote={p.status === 'left' ? 'sleep' : 'calm'} />
            <span className="bhud__pts num">{p.points}</span>
          </span>
        ))}
      </div>
      {confirm ? (
        <span className="bhud__confirm">
          <Button size="sm" onClick={onLeave}>
            Wyjdź
          </Button>
          <Button size="sm" variant="light" onClick={() => setConfirm(false)}>
            Zostań
          </Button>
        </span>
      ) : (
        <Button size="sm" variant="light" aria-label="Opuść bitwę" onClick={() => setConfirm(true)}>
          ✕
        </Button>
      )}
    </header>
  );
}

function Intro({ b }: { b: BattleState }) {
  const players = b.players.filter((p) => p.status === 'accepted');
  return (
    <div className="bcenter">
      <motion.h1
        className="bintro__title t-display t-on-forest"
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
      >
        BITWA!
      </motion.h1>
      <div className="bintro__peas">
        {players.map((p, i) => (
          <motion.div
            key={p.id}
            className="bintro__pea"
            initial={{ y: -120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 13, delay: 0.25 + i * 0.18 }}
          >
            <Pea size={72} look={p.look} emote={equippedEmote(p.look, i % 2 ? 'angry' : 'smug')} />
            <span className="bintro__nick t-on-dark">{p.nick}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function Instr({ round }: { round: BattleRound }) {
  const g = GAMES[round.gameId];
  const from = round.spinAt + TIMING.spinMs;
  return (
    <div className="bcenter">
      <Panel title={g.name}>
        <div className="gt__intro">
          <span className="binstr__icon">
            <GameIcon id={g.id} size={48} />
          </span>
          <p>{g.instructions}</p>
          {/* pełny chwilę przed odliczaniem — żeby było widać, że doszedł do końca */}
          <TimedBar startAt={toLocal(from)} durationMs={round.startAt - TIMING.countdownMs - from - 200} />
        </div>
      </Panel>
    </div>
  );
}

function Play({ b, round, myId, show }: { b: BattleState; round: BattleRound; myId: string; show: (t: string) => void }) {
  const { submit } = useBattle();
  const [local, setLocal] = useState<number | null>(null);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), Math.max(0, round.endAt - serverNow()));
    return () => window.clearTimeout(t);
  }, [round.endAt]);
  const game = MINI_GAMES[round.gameId];
  const mine = round.scores.find((s) => s.userId === myId);
  const done = local != null || (mine && mine.score != null) || late;
  const players = b.players.filter((p) => p.status === 'accepted' || p.status === 'left');

  // czas startu ustalony raz — korekta zegara w trakcie rundy nie może przestawić trwającej gry
  const [startLocal] = useState(() => toLocal(round.startAt));
  const onFinish = (score: number) => {
    setLocal(score);
    submit(round.round, score).catch((e: Error) => {
      sfx.play('thud');
      show(e.message);
    });
  };
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  // wyścig skończony przez kogoś innego
  const stop = round.gameId === 'celownik' && round.scores.some((s) => s.userId !== myId && s.score != null && s.score > RACE.goal);
  // ten sam element przez całą rundę: wieści o innych graczach nie przerysowują minigry
  const Game = game?.Component;
  const board = useMemo(
    () => Game && <Game seed={round.seed} startAt={startLocal} onFinish={(s) => finishRef.current(s)} stop={stop} />,
    [Game, round.seed, startLocal, stop],
  );
  if (!board) return <div className="bcenter t-on-dark">Ta minigra jeszcze nie istnieje w tej wersji gry.</div>;

  return (
    <div className="bplay">
      {board}
      <Countdown key={`${b.id}-${round.round}-cd`} startAt={startLocal} />
      <AnimatePresence>
        {done && (
          <motion.div className="bwait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
            <Panel title="Czekam na innych">
              <div className="bwait__body">
                <p className="bwait__mine">
                  Twój wynik: <b className="num">{fmt(local ?? mine?.score ?? null, round.gameId)}</b>
                </p>
                <ul className="bwait__list">
                  {players.map((p) => {
                    const s = round.scores.find((x) => x.userId === p.id && x.score != null) || (p.id === myId && local != null);
                    return (
                      <li key={p.id} className={s ? 'is-done' : ''}>
                        <Pea size={30} idle={false} look={p.look} emote={s ? 'happy' : p.status === 'left' ? 'sleep' : 'calm'} />
                        <span className="bwait__nick">{p.nick}</span>
                        {s ? <CheckIcon size={18} /> : <span className="bwait__dots">gra…</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Panel>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Ekran bitwy — pełny ekran nad ogródkiem; faza liczona z czasów bazy. */
export function BattleScreen() {
  const { battle, leave } = useBattle();
  const { session } = useAuth();
  const phase = usePhase(battle);
  const [toast, show] = useToast();
  if (!battle || !session || !phase) return null;
  const myId = session.user.id;
  const key = keyOf(phase);

  return (
    <div className="bscreen">
      {phase.kind !== 'final' && <Hud b={battle} onLeave={() => void leave()} />}
      <main className="bscreen__main">
        <AnimatePresence mode="wait">
          <motion.div
            key={key}
            className="bscreen__phase"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            {phase.kind === 'intro' && <Intro b={battle} />}
            {phase.kind === 'spin' && (
              <Roulette
                gameId={phase.round.gameId}
                seed={phase.round.seed}
                spinAt={toLocal(phase.round.spinAt)}
                played={battle.rounds.filter((r) => r.round < phase.round.round).map((r) => r.gameId)}
                peas={battle.players.filter((p) => p.status === 'accepted')}
              />
            )}
            {phase.kind === 'instr' && <Instr round={phase.round} />}
            {phase.kind === 'play' && <Play b={battle} round={phase.round} myId={myId} show={show} />}
            {phase.kind === 'results' && <RoundResults b={battle} round={phase.round} myId={myId} />}
            {phase.kind === 'final' && <Podium b={battle} myId={myId} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <div className="brotate t-display" role="status">
        <Pea size={72} emote="sleep" />
        Obróć telefon pionowo — bitwa trwa!
      </div>
      {toast}
    </div>
  );
}
