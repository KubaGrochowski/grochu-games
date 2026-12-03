/**
 * Metadane minigier wspólne dla klienta i serwera.
 * Serwer używa `scoreRange`, żeby odrzucać nierealne wyniki (spec 1.10).
 */
export type GameId = 'refleks' | 'celownik' | 'simon' | 'matma' | 'ile' | 'stroop' | 'klikacz' | 'balans' | 'rzut';

export interface GameMeta {
  id: GameId;
  name: string;
  instructions: string;
  icon: string;
  durationMs: number;
  scoreDirection: 'higher' | 'lower';
  /** Realny zakres wyniku (włącznie). Wynik spoza zakresu = odrzucony. */
  scoreRange: [number, number];
  /** Jednostka do wyświetlania wyniku. */
  unit: string;
}

export const REFLEKS = {
  attempts: 5,
  /** Kara za falstart i za brak reakcji (ms). */
  penaltyMs: 1000,
  /** Po tylu ms bez kliknięcia próba liczy się jako kara. */
  timeoutMs: 1000,
  /** Szybciej niż to człowiek nie zareaguje — taki klik traktujemy jak falstart. */
  minHumanMs: 90,
  /** Po tylu zapala się świetlik — losowo co do milisekundy. */
  delayMinMs: 2000,
  delayMaxMs: 4000,
  /** Wynik próby i przygotowanie do następnej. */
  pauseMs: 3000,
} as const;

/** Świetliki: wyścig do 50. Kto dojdzie, ma wynik `win − czas w ms` (szybciej = więcej); reszta — liczbę złapanych. */
export const RACE = { goal: 50, win: 1_000_000, fastestMs: 12_000 } as const;
/** Simon: od 4 do 8. Kto powtórzy 8, ma wynik `win − czas w ms`; reszta — najdłuższą powtórzoną sekwencję. */
export const SIMON_RUN = { from: 4, to: 8, win: 100_000, fastestMs: 15_000 } as const;

export const GAMES: Record<GameId, GameMeta> = {
  refleks: {
    id: 'refleks',
    name: 'Refleks',
    instructions: 'Świetlik się zapali — tapnij! 5 prób, liczy się średnia.',
    icon: 'firefly',
    durationMs: 40_000, // zapas: 5 prób zawsze się mieści
    scoreDirection: 'lower',
    scoreRange: [REFLEKS.minHumanMs, REFLEKS.penaltyMs],
    unit: 'ms',
  },
  celownik: {
    id: 'celownik',
    name: 'Celownik',
    instructions: 'Złap 50 świetlików przed innymi!',
    icon: 'target',
    durationMs: 180_000, // bez limitu dla gracza; to tylko bezpiecznik, gdy nikt nie gra
    scoreDirection: 'higher',
    scoreRange: [0, RACE.win - RACE.fastestMs],
    unit: 'złapanych',
  },
  simon: {
    id: 'simon',
    name: 'Simon',
    instructions: 'Zapamiętaj i powtórz. Pomyłka = od początku.',
    icon: 'mushrooms',
    durationMs: 60_000,
    scoreDirection: 'higher',
    scoreRange: [0, SIMON_RUN.win - SIMON_RUN.fastestMs],
    unit: 'w sekwencji',
  },
  matma: {
    id: 'matma',
    name: 'Matma',
    instructions: 'Wybierz dobry wynik. Pomyłka = −1.',
    icon: 'stones',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 80],
    unit: 'pkt',
  },
  ile: {
    id: 'ile',
    name: 'Ile ich?',
    instructions: 'Policz świetliki, zanim zgasną.',
    icon: 'cluster',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 30],
    unit: 'trafionych',
  },
  stroop: {
    id: 'stroop',
    name: 'Stroop',
    instructions: 'Wybierz kolor liter, nie słowo.',
    icon: 'drops',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 80],
    unit: 'dobrze',
  },
  klikacz: {
    id: 'klikacz',
    name: 'Klikacz',
    instructions: 'Klikaj jak najszybciej!',
    icon: 'tendril',
    durationMs: 10_000,
    scoreDirection: 'higher',
    scoreRange: [0, 200],
    unit: 'klik.',
  },
  balans: {
    id: 'balans',
    name: 'Balans na Liściu',
    instructions: 'Tapaj na boki i nie spadnij!',
    icon: 'leaf',
    durationMs: 60_000,
    scoreDirection: 'higher',
    scoreRange: [0, 61_000],
    unit: 's',
  },
  rzut: {
    id: 'rzut',
    name: 'Rzut do Strąka',
    instructions: 'Naciągnij, puść, traf w strąk. 8 rzutów.',
    icon: 'sling',
    durationMs: 60_000,
    scoreDirection: 'higher',
    scoreRange: [0, 24],
    unit: 'pkt',
  },
};

const secs = (ms: number) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`;

/** Wynik do pokazania graczowi (wyścigi i Balans kodują w liczbie także czas). */
export function formatScore(id: GameId, score: number): string {
  if (id === 'celownik' && score > RACE.goal) return `${RACE.goal} w ${secs(RACE.win - score)}`;
  if (id === 'simon' && score > SIMON_RUN.to) return `${SIMON_RUN.to} w ${secs(SIMON_RUN.win - score)}`;
  if (id === 'balans') return score >= 60_000 ? `60 s +${score - 60_000}` : secs(score);
  return `${score} ${GAMES[id].unit}`;
}

/**
 * Punkty za rundę: 3 za każdego, kto ma gorszy wynik, i 1 za każdego z takim samym. Bez wyniku = 0.
 * `keys`: im mniej, tym lepiej; null = brak wyniku. To samo liczy `_finalize_round` w 0014_rules.sql.
 */
export function roundPoints(keys: (number | null)[]): number[] {
  return keys.map((k, i) =>
    k == null ? 0 : keys.reduce<number>((sum, o, j) => sum + (j === i ? 0 : o == null || o > k ? 3 : o === k ? 1 : 0), 0),
  );
}

/** Średnia z prób Refleksu, zaokrąglona i przycięta do realnego zakresu. */
export function refleksScore(attemptsMs: number[]): number {
  if (!attemptsMs.length) return REFLEKS.penaltyMs;
  const avg = attemptsMs.reduce((a, b) => a + b, 0) / attemptsMs.length;
  return Math.round(Math.min(REFLEKS.penaltyMs, Math.max(REFLEKS.minHumanMs, avg)));
}

/** Opóźnienia zapalenia świetlika w kolejnych próbach — z seeda, identyczne u wszystkich. */
export function refleksDelays(rng: () => number): number[] {
  return Array.from({ length: REFLEKS.attempts }, () =>
    Math.round(REFLEKS.delayMinMs + rng() * (REFLEKS.delayMaxMs - REFLEKS.delayMinMs)),
  );
}
