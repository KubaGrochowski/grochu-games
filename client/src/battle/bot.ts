/**
 * Bitwa z botem: w całości u gracza, nic nie trafia do bazy — więc nie liczy się do rankingu,
 * historii ani bilansu i nie daje Świetlików (wyniku liczonego u gracza nie da się sprawdzić).
 * Czyste funkcje stan → nowy stan; czas podaje `useBattle` (ten sam zegar co w zwykłej bitwie).
 */
import { GAMES, ITEMS, RACE, REFLEKS, SIMON_RUN, mulberry32, refleksDelays, type GameId } from '@grochu/shared';
import { MINI_GAMES } from '../games';
import type { PeaLook } from '../pea/Pea';
import { scoreRound } from './scoring';
import { TIMING, type BattlePlayer, type BattleState, type BotLevel } from './types';

export const BOT_ID = 'bot';

export const BOTS: Record<BotLevel, { label: string; nick: string; look: PeaLook }> = {
  easy: { label: 'Łatwy', nick: 'Bot Kiełek', look: { skin: 'skin_moss', head: 'hat_leaf', eyes: 'eyes_brown', emote: 'emote_happy' } },
  medium: { label: 'Średni', nick: 'Bot Wąsik', look: { skin: 'skin_moon', face: 'glasses_pixel', emote: 'emote_smug' } },
  hard: { label: 'Trudny', nick: 'Bot Kolec', look: { skin: 'skin_night', back: 'leaf_wings', eyes: 'eyes_hazel', emote: 'emote_angry' } },
};
export const BOT_LEVELS = Object.keys(BOTS) as BotLevel[];

/** Zakres wyników bota [najsłabszy, najlepszy]. Refleks: ms, mniej = lepiej. Celownik: w ile ms złapie 50. Simon: 8 = komplet. */
const SCORES: Record<GameId, Record<BotLevel, [number, number]>> = {
  refleks: { easy: [620, 440], medium: [420, 320], hard: [310, 240] },
  celownik: { easy: [100_000, 75_000], medium: [68_000, 50_000], hard: [46_000, 36_000] },
  simon: { easy: [4, 5], medium: [5, 7], hard: [6, 8] },
  matma: { easy: [6, 11], medium: [12, 18], hard: [19, 26] },
  ile: { easy: [3, 4], medium: [5, 6], hard: [7, 8] },
  stroop: { easy: [8, 14], medium: [15, 21], hard: [22, 29] },
  klikacz: { easy: [34, 50], medium: [52, 66], hard: [68, 86] },
  balans: { easy: [5000, 9000], medium: [10000, 19000], hard: [20000, 50000] },
  rzut: { easy: [2, 6], medium: [7, 12], hard: [13, 20] },
};

/** Wynik bota wynika z seeda rundy: w trakcie gry nic nie trzeba pamiętać. */
export function botScore(game: GameId, level: BotLevel, seed: number): number {
  const rng = mulberry32(seed ^ 0x5eedb07);
  const [lo, hi] = SCORES[game][level];
  return encodeBot(game, Math.round(lo + rng() * (hi - lo)), rng());
}

/** Wyścigi zapisują w wyniku czas (patrz RACE i SIMON_RUN). */
export function encodeBot(game: GameId, v: number, luck: number): number {
  if (game === 'celownik') return RACE.win - v;
  if (game === 'simon' && v >= SIMON_RUN.to) return SIMON_RUN.win - Math.round(38_000 + luck * 18_000);
  return v;
}

/** Po ilu ms od startu bot ma swój wynik — gry kończą się, gdy ktoś skończy, a nie równo z zegarem. */
export function botPlayMs(game: GameId, score: number, seed: number): number {
  const late = 150 + (seed % 600);
  if (game === 'celownik') return RACE.win - score;
  if (game === 'simon' && score > SIMON_RUN.to) return SIMON_RUN.win - score;
  if (game === 'balans') return Math.min(GAMES.balans.durationMs, score) + late;
  if (game === 'rzut') return 36_000 + (seed % 14_000);
  if (game === 'refleks')
    return refleksDelays(mulberry32(seed)).reduce((a, d) => a + d + score, 0) + (REFLEKS.attempts - 1) * REFLEKS.pauseMs + 900 + late;
  return GAMES[game].durationMs + late;
}

/** Ktoś wygrał wyścig po `ms` — ile świetlików ma wtedy bot, który sam dobiegłby z wynikiem `score`. */
export const botCaught = (score: number, ms: number) => Math.min(RACE.goal - 1, Math.floor((RACE.goal * ms) / (RACE.win - score)));

const copy = (b: BattleState) => JSON.parse(JSON.stringify(b)) as BattleState;

function addRound(b: BattleState, spinAt: number) {
  const all = Object.keys(MINI_GAMES) as GameId[];
  const fresh = all.filter((g) => !b.rounds.some((r) => r.gameId === g));
  const pool = fresh.length ? fresh : all;
  const gameId = pool[Math.floor(Math.random() * pool.length)];
  const startAt = spinAt + TIMING.spinMs + TIMING.instructionsMs + TIMING.countdownMs;
  b.round = b.rounds.length + 1;
  b.rounds.push({
    round: b.round,
    gameId,
    seed: (Math.random() * 2 ** 32) >>> 0,
    spinAt,
    startAt,
    endAt: startAt + GAMES[gameId].durationMs + 3000,
    finalizedAt: null,
    scores: [],
  });
}

export function newBotBattle(me: Pick<BattlePlayer, 'id' | 'nick' | 'tag' | 'look'>, level: BotLevel, now: number): BattleState {
  const player = (p: typeof me): BattlePlayer => ({
    ...p,
    status: 'accepted',
    points: 0,
    place: null,
    reward: null,
    rematchVote: null,
    emote: null,
  });
  const b: BattleState = {
    id: `bot-${now}`,
    bot: level,
    status: 'playing',
    hostId: me.id,
    round: 0,
    expiresAt: now,
    finishedAt: null,
    rematchOf: null,
    rematchId: null,
    now,
    players: [player(me), player({ id: BOT_ID, nick: BOTS[level].nick, tag: '', look: BOTS[level].look })],
    rounds: [],
  };
  addRound(b, now + TIMING.introMs);
  return b;
}

/** Popycha bitwę do chwili `now`. Nic się nie zmieniło = ten sam obiekt (ekran się nie przerysowuje). */
export function tickBot(b: BattleState, now: number): BattleState {
  // bot czasem odpowiada miną, gdy na ekranie są wyniki poprzedniej rundy
  const prev = [...b.rounds].reverse().find((r) => r.finalizedAt);
  const bot = b.players.find((p) => p.id === BOT_ID)!;
  if (prev && prev.seed % 5 < 3) {
    const at = prev.finalizedAt! + 1200 + (prev.seed % 1500);
    if (now >= at && now < prev.finalizedAt! + TIMING.resultsMs && (bot.emote?.at ?? 0) < prev.finalizedAt!) {
      const won = prev.scores.find((s) => s.userId === BOT_ID)?.place === 1;
      const moods = won ? ['happy', 'smug'] : ['sad', 'angry', 'shocked'];
      const item = ITEMS.find((i) => i.slot === 'emote' && i.anim === moods[prev.seed % moods.length]);
      if (item) {
        const next = copy(b);
        next.players.find((p) => p.id === BOT_ID)!.emote = { item: item.id, at: now };
        return next;
      }
    }
  }

  if (b.status !== 'playing') return b;
  const cur = b.rounds[b.round - 1];
  let score = botScore(cur.gameId, b.bot!, cur.seed);
  const human = cur.scores.find((s) => s.userId !== BOT_ID);
  // gracz skończył pierwszy → na bota się nie czeka
  const botDone = !!human || now >= cur.startAt + botPlayMs(cur.gameId, score, cur.seed);
  if (cur.gameId === 'celownik' && human?.score != null) score = human.score > RACE.goal ? (human.score >= score ? botCaught(score, RACE.win - human.score) : score) : score;
  const add = botDone && !cur.scores.some((s) => s.userId === BOT_ID);
  const mine = !!human;
  const close = now >= cur.endAt || (botDone && mine);
  if (!add && !close) return b;

  const next = copy(b);
  const r = next.rounds[next.round - 1];
  if (add) r.scores.push({ userId: BOT_ID, score, place: null, points: 0 });
  if (close) {
    scoreRound(r, next.rounds, next.players, now);
    if (next.round < TIMING.rounds) addRound(next, now + TIMING.resultsMs);
    else {
      for (const p of next.players) p.place = 1 + next.players.filter((q) => q.points > p.points).length;
      next.status = 'finished';
      next.finishedAt = now;
    }
  }
  return next;
}

export function submitToBot(b: BattleState, round: number, score: number, now: number): BattleState {
  const r = b.rounds[round - 1];
  if (!r || r.finalizedAt || r.scores.some((s) => s.userId === b.hostId)) return b;
  const next = copy(b);
  next.rounds[round - 1].scores.push({ userId: b.hostId, score, place: null, points: 0 });
  return tickBot(next, now);
}

export function emoteToBot(b: BattleState, item: string, now: number): BattleState {
  const next = copy(b);
  next.players.find((p) => p.id === b.hostId)!.emote = { item, at: now };
  return next;
}
