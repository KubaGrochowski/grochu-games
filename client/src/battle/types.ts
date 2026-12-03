import type { GameId } from '@grochu/shared';
import type { PeaLook } from '../pea/Pea';

/** Stan bitwy z funkcji `battle_state` w bazie. Czasy = ms od epoki wg zegara BAZY. */
export type BattleStatus = 'inviting' | 'playing' | 'finished' | 'cancelled';
export type BattlePlayerStatus = 'invited' | 'accepted' | 'declined' | 'left';

export type BotLevel = 'easy' | 'medium' | 'hard';

export interface BattlePlayer {
  id: string;
  nick: string;
  tag: string;
  look: PeaLook;
  status: BattlePlayerStatus;
  points: number;
  place: number | null;
  /** Nagroda (Świetliki) — ustawiana przez bazę przy końcu bitwy. */
  reward: Reward | null;
  /** Głos na rewanż: true = chcę, false = wracam do ogródka, null = jeszcze nie wiem. */
  rematchVote: boolean | null;
  /** Ostatnia mina pokazana ręcznie w wynikach rundy (`show_emote`); `at` wg zegara bazy. Brak pola = baza bez 0009. */
  emote?: { item: string; at: number } | null;
}

export interface Reward {
  /** 50 za wygraną pełną bitwę, inaczej 0. */
  win?: number;
  halved?: boolean;
  capped?: boolean;
  full?: boolean;
  left?: boolean;
  total: number;
}

export interface RoundScore {
  userId: string;
  score: number | null;
  place: number | null;
  points: number;
}

export interface BattleRound {
  round: number;
  gameId: GameId;
  seed: number;
  spinAt: number;
  startAt: number;
  endAt: number;
  finalizedAt: number | null;
  scores: RoundScore[];
}

export interface BattleState {
  id: string;
  /** Bitwa z botem (`bot.ts`): tylko u gracza, bez bazy, rankingu i Świetlików. */
  bot?: BotLevel;
  status: BattleStatus;
  hostId: string;
  round: number;
  expiresAt: number;
  finishedAt: number | null;
  rematchOf: string | null;
  rematchId: string | null;
  now: number;
  players: BattlePlayer[];
  rounds: BattleRound[];
}

/** Oś rundy — te same liczby co w 0004_battles.sql i 0012_loading.sql. */
export const TIMING = {
  introMs: 2500,
  spinMs: 3000,
  /** Ładowanie minigry: opis i pasek. W bitwie długość paska wynika z czasów bazy. */
  instructionsMs: 8000,
  countdownMs: 3000,
  resultsMs: 5000,
  /** Jak długo groszek trzyma minę pokazaną ręcznie. */
  emoteMs: 2500,
  inviteMs: 30_000,
  /** Okno na rewanż po końcu bitwy (jak w 0005_rewards.sql). */
  rematchMs: 120_000,
  rounds: 5,
} as const;

export const POINTS = [10, 6, 4, 2, 1];
