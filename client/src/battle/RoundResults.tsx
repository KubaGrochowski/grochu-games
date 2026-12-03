import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { GAMES, formatScore } from '@grochu/shared';
import { Panel } from '../ui/Panel';
import { Pea, type PeaEmote } from '../pea/Pea';
import { sfx } from '../lib/sfx';
import { useReducedMotion } from '../lib/motion';
import { equippedEmote } from '../pea/emote';
import { useBattle } from './useBattle';
import { useServerNow } from './useNow';
import { EmoteBar } from './EmoteBar';
import { TIMING, type BattleRound, type BattleState } from './types';

const fmt = (score: number | null, gameId: BattleRound['gameId']) =>
  score == null ? 'brak wyniku' : formatScore(gameId, score);

/**
 * Koniec rundy (spec 1.4, scena 6): paski wypełniają się światłem do nowej sumy,
 * groszki przeskakują na swoje pozycje w tabeli, „+10/+6…” w kolorze świetlika.
 */
export function RoundResults({ b, round, myId }: { b: BattleState; round: BattleRound; myId: string }) {
  const { showEmote } = useBattle();
  const now = useServerNow(250);
  const me = b.players.find((p) => p.id === myId);
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(reduced);

  const rows = round.scores
    .map((s) => {
      const p = b.players.find((x) => x.id === s.userId);
      if (!p) return null;
      const before = b.rounds
        .filter((r) => r.round < round.round)
        .reduce((a, r) => a + (r.scores.find((x) => x.userId === s.userId)?.points ?? 0), 0);
      return { s, p, before, after: before + s.points };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

  const max = Math.max(10, ...rows.map((r) => r.after));
  // najpierw kolejność sprzed rundy, po chwili — nowa (groszki „przeskakują” na pozycje)
  const order = [...rows].sort((a, c) => (settled ? c.after - a.after : c.before - a.before) || (a.s.place ?? 9) - (c.s.place ?? 9));

  useEffect(() => {
    const mine = round.scores.find((s) => s.userId === myId);
    sfx.play(mine?.place === 1 && mine.points > 0 ? 'sparkle' : 'pop');
    if (reduced) return;
    const t = window.setTimeout(() => {
      setSettled(true);
      sfx.play('whoosh');
    }, 1300);
    return () => window.clearTimeout(t);
    // tylko raz na rundę (odpytywanie bazy podmienia obiekt `round`, ale nie jego treść)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.id, round.round]);

  // cudza mina = sprężynka (własna gra od razu przy tapnięciu)
  const lastEmote = Math.max(0, ...b.players.filter((p) => p.id !== myId).map((p) => p.emote?.at ?? 0));
  useEffect(() => {
    if (lastEmote && now - lastEmote < TIMING.emoteMs) sfx.play('boing');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastEmote]);

  return (
    <div className="bcenter">
      <Panel title={`Wyniki rundy ${round.round}`}>
        <p className="bres__game">{GAMES[round.gameId].name}</p>
        <ol className="bres">
          {order.map(({ s, p, before, after }, i) => {
            const shown = p.emote && now - p.emote.at < TIMING.emoteMs ? p.emote : null;
            const emote: PeaEmote = shown ? equippedEmote({ emote: shown.item }) : s.points === 0 ? 'sad' : s.place === 1 ? 'happy' : 'smug';
            return (
              <motion.li
                key={s.userId}
                layout
                className={`bres__row bres__row--bar ${s.userId === myId ? 'is-me' : ''}`}
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: settled ? 0 : 0.1 + i * 0.1, type: 'spring', stiffness: 220, damping: 22 }}
              >
                <motion.span
                  className="bres__light"
                  initial={{ width: `${(before / max) * 100}%` }}
                  animate={{ width: `${((settled ? after : before) / max) * 100}%` }}
                  transition={{ duration: 0.9, ease: [0.45, 0, 0.25, 1] }}
                />
                <span className="bres__place num">{settled ? i + 1 : s.place}</span>
                <motion.span
                  key={shown?.at ?? 'zwykla'}
                  className={`bres__pea ${shown ? 'is-emote' : ''}`}
                  initial={shown ? { scale: 0.6 } : false}
                  animate={{ scale: shown ? 1.1 : 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 12 }}
                >
                  <Pea size={34} idle={false} look={p.look} emote={emote} special={!shown && s.place === 1 && s.points > 0 ? 'win' : undefined} />
                </motion.span>
                <span className="bres__who">
                  <span className="friend__nick">{p.nick}</span>
                  <span className="bres__score">{fmt(s.score, round.gameId)}</span>
                </span>
                <motion.span
                  className="bres__pts num"
                  initial={{ scale: 0, y: 0 }}
                  animate={{ scale: 1, y: 0 }}
                  transition={{ delay: 0.4 + i * 0.1, type: 'spring', stiffness: 300, damping: 12 }}
                >
                  +{s.points}
                </motion.span>
                <span className="bres__total num">{settled ? after : before}</span>
              </motion.li>
            );
          })}
        </ol>
        {me?.status === 'accepted' && (
          <EmoteBar
            look={me.look}
            onEmote={(id) => {
              sfx.play('boing');
              showEmote(id).catch(() => undefined); // mina to tylko zabawa — bez komunikatu o błędzie
            }}
          />
        )}
        <p className="fpanel__hint">{b.status === 'finished' ? 'Ostatnia runda — za chwilę podium' : 'Następna runda za chwilę…'}</p>
      </Panel>
    </div>
  );
}
