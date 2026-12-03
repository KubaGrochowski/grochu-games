import { GAMES, roundPoints } from '@grochu/shared';
import type { BattlePlayer, BattleRound } from './types';

/**
 * Miejsca i punkty rundy — kopia `_finalize_round` z 0014_rules.sql dla bitew bez bazy (bot, demo).
 * Zmienia przekazane obiekty.
 */
export function scoreRound(r: BattleRound, rounds: BattleRound[], players: BattlePlayer[], now: number) {
  const lower = GAMES[r.gameId].scoreDirection === 'lower';
  for (const p of players) {
    if ((p.status === 'accepted' || p.status === 'left') && !r.scores.some((s) => s.userId === p.id))
      r.scores.push({ userId: p.id, score: null, place: null, points: 0 });
  }
  const scored = r.scores.filter((s) => s.score != null);
  const key = (s: { score: number | null }) => (lower ? s.score! : -s.score!);
  const points = roundPoints(r.scores.map((s) => (s.score == null ? null : key(s))));
  for (const [i, s] of r.scores.entries()) {
    s.place = s.score == null ? scored.length + 1 : 1 + scored.filter((o) => key(o) < key(s)).length;
    s.points = points[i];
  }
  r.scores.sort((a, b) => (a.place ?? 9) - (b.place ?? 9));
  r.finalizedAt = now;
  for (const p of players)
    p.points = rounds
      .flatMap((x) => x.scores)
      .filter((s) => s.userId === p.id)
      .reduce((a, s) => a + s.points, 0);
}
