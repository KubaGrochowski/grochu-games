import { useEffect, useState } from 'react';
import { WIN_REWARD } from '@grochu/shared';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { CheckIcon, FireflyIcon, SwordsIcon } from '../ui/icons';
import { Pea } from '../pea/Pea';
import { equippedEmote } from '../pea/emote';
import { sfx } from '../lib/sfx';
import { useReducedMotion } from '../lib/motion';
import { useBattle } from './useBattle';
import { BOTS } from './bot';
import { useServerNow } from './useNow';
import { TIMING, type BattlePlayer, type BattleState, type Reward } from './types';

/** Kamienie podium: [kolejność na ekranie] = 2. miejsce · 1. · 3. */
const SLOTS = [
  { idx: 1, delay: 0.9 },
  { idx: 0, delay: 1.5 },
  { idx: 2, delay: 0.3 },
];
/** Wysokość kamienia wg miejsca — przy remisie kamienie są równe. */
const HEIGHTS = [92, 64, 46];

/** Korona ze świetlików nad zwycięzcą (rysowana w kodzie). */
function FireflyCrown() {
  const reduced = useReducedMotion();
  const dots = [-34, -18, 0, 18, 34];
  return (
    <svg className="crown" viewBox="-50 -30 100 40" aria-hidden="true">
      {dots.map((x, i) => (
        <motion.g
          key={x}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: reduced ? 1 : [0.5, 1, 0.5], scale: 1 }}
          transition={{ opacity: { repeat: reduced ? 0 : Infinity, duration: 1.4, delay: i * 0.2 }, scale: { delay: 2 + i * 0.08, type: 'spring' } }}
        >
          <circle cx={x} cy={-Math.cos((x / 34) * 1.1) * 14 + 4} r={7} fill="rgba(242,209,107,0.35)" />
          <circle cx={x} cy={-Math.cos((x / 34) * 1.1) * 14 + 4} r={3.4} fill="#fff4c8" />
        </motion.g>
      ))}
    </svg>
  );
}

function Stone({ p, h, delay, rank }: { p?: BattlePlayer; h: number; delay: number; rank: number }) {
  const reduced = useReducedMotion();
  const winner = p?.place === 1;
  // zwycięzca pokazuje minę z Szafy; zwykły „Spokój” zastępuje radość
  const mine = equippedEmote(p?.look, 'happy');
  useEffect(() => {
    if (!p || reduced) return;
    const t = window.setTimeout(() => sfx.play(winner ? 'sparkle' : 'pop'), delay * 1000 + 250);
    return () => window.clearTimeout(t);
  }, [p?.id, delay, winner, reduced]);
  return (
    <div className="podium__col">
      {p && (
        <motion.div
          className="podium__pea"
          initial={reduced ? { opacity: 0 } : { y: -180, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 13, delay }}
        >
          {winner && <FireflyCrown />}
          <Pea size={winner ? 86 : 66} look={p.look} emote={winner ? (mine === 'calm' ? 'happy' : mine) : 'sad'} replayKey={winner ? 1 : 0} special="podium" />
          <span className="podium__nick t-on-dark">{p.nick}</span>
          <span className="podium__pts num">{p.points} pkt</span>
        </motion.div>
      )}
      <div className="podium__stone" style={{ height: h }}>
        <span className="podium__num t-display">{rank}</span>
      </div>
    </div>
  );
}

/** Licznik Świetlików wbiegający od 0. */
function CountUp({ to, delay }: { to: number; delay: number }) {
  const v = useMotionValue(0);
  const txt = useTransform(v, (x) => `+${Math.round(x)}`);
  useEffect(() => {
    const c = animate(v, to, { duration: 1.2, delay, ease: 'easeOut' });
    return () => c.stop();
  }, [to, delay, v]);
  return <motion.span className="num">{txt}</motion.span>;
}

function RewardBox({ r }: { r: Reward }) {
  if (r.left) return <p className="reward__note">Wyjście przed końcem bitwy — bez Świetlików.</p>;
  if (!r.total && !r.capped)
    return <p className="reward__note">{r.full === false ? 'Bitwa nie trwała 5 rund — bez Świetlików.' : `${WIN_REWARD} Świetlików zgarnia zwycięzca. Może rewanż?`}</p>;
  return (
    <div className="reward">
      <div className="reward__total">
        <FireflyIcon size={34} />
        <CountUp to={r.total} delay={2.2} />
        <span className="reward__label">Świetlików</span>
      </div>
      {r.halved && <p className="reward__note">11. bitwa dziś w tym samym składzie — nagroda o połowę.</p>}
      {r.capped && <p className="reward__note">Dzienny limit 600 Świetlików osiągnięty.</p>}
    </div>
  );
}

/** Koniec bitwy (spec 1.4, scena 7): podium, Świetliki, „Rewanż” / „Do ogródka”. */
export function Podium({ b, myId }: { b: BattleState; myId: string }) {
  const { rematch, goHome } = useBattle();
  const now = useServerNow(500);
  const reduced = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const players = b.players
    .filter((p) => p.status === 'accepted' || p.status === 'left')
    .sort((a, c) => (a.place ?? 9) - (c.place ?? 9) || c.points - a.points);
  const me = b.players.find((p) => p.id === myId);
  const stayers = b.players.filter((p) => p.status === 'accepted');
  const expired = !b.bot && !!b.finishedAt && now > b.finishedAt + TIMING.rematchMs;
  const gone = stayers.filter((p) => p.rematchVote === false);
  const possible = stayers.length - gone.length >= 2 && !expired && me?.status === 'accepted';
  const voted = me?.rematchVote === true;

  useEffect(() => {
    sfx.play(me?.place === 1 ? 'win' : 'lose');
  }, [me?.place]);

  return (
    <div className="bfinal">
      <h1 className="bfinal__title t-display t-on-dark">{me?.place === 1 ? 'Wygrana!' : 'Koniec bitwy'}</h1>
      <div className="podium">
        {SLOTS.map((s) => {
          const rank = players[s.idx]?.place ?? s.idx + 1;
          return <Stone key={s.idx} p={players[s.idx]} h={HEIGHTS[rank - 1] ?? 46} delay={s.delay} rank={rank} />;
        })}
      </div>
      {players.length > 3 && (
        <ol className="podium__rest" start={4}>
          {players.slice(3).map((p) => (
            <li key={p.id}>
              <span className="num">{p.place}.</span>
              <Pea size={26} idle={false} look={p.look} emote="sad" />
              <span>{p.nick}</span>
              <span className="num">{p.points} pkt</span>
            </li>
          ))}
        </ol>
      )}

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0.2 : 2 }}>
        <Panel title={b.bot ? 'Trening' : 'Nagroda'} pop={false}>
          {b.bot ? (
            <p className="reward__note">Bot: {BOTS[b.bot].label.toLowerCase()}. Bitwa z botem nie liczy się do rankingu i nie daje Świetlików.</p>
          ) : me?.reward ? <RewardBox r={me.reward} /> : <p className="reward__note">Liczę Świetliki…</p>}

          {!b.bot && <div className="rematch">
            <div className="rematch__peas">
              {stayers.map((p) => (
                <span
                  key={p.id}
                  className={`rematch__pea rematch__pea--${p.rematchVote === true ? 'yes' : p.rematchVote === false ? 'no' : 'wait'}`}
                  title={p.nick}
                >
                  <Pea size={28} idle={false} look={p.look} emote={p.rematchVote ? 'angry' : p.rematchVote === false ? 'sleep' : 'calm'} />
                  {p.rematchVote && (
                    <span className="rematch__tick">
                      <CheckIcon size={12} />
                    </span>
                  )}
                </span>
              ))}
            </div>
            <p className="rematch__info">
              {expired
                ? 'Czas na rewanż minął.'
                : gone.length
                  ? `${gone.map((p) => p.nick).join(', ')} ${gone.length > 1 ? 'wracają' : 'wraca'} do ogródka.`
                  : voted
                    ? 'Czekam, aż reszta kliknie „Rewanż”…'
                    : 'Rewanż ruszy, gdy wszyscy klikną.'}
            </p>
          </div>}

          <div className="bfinal__actions">
            <Button variant="light" onClick={goHome}>
              Do ogródka
            </Button>
            <Button
              icon={<SwordsIcon size={20} />}
              disabled={!possible || voted || busy}
              onClick={async () => {
                setBusy(true);
                setErr(null);
                try {
                  await rematch(true);
                  sfx.play('ding');
                } catch (e) {
                  setErr((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {voted ? 'Czekam…' : 'Rewanż'}
            </Button>
          </div>
          {err && <p className="auth__error">{err}</p>}
        </Panel>
      </motion.div>
    </div>
  );
}
