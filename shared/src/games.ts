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
  /** Tyle opóźnień z seeda — więcej prób i tak się nie zmieści w czasie gry. */
  maxAttempts: 20,
  /** Kara za falstart i za brak reakcji (ms). */
  penaltyMs: 1000,
  /** Po tylu ms bez kliknięcia próba liczy się jako kara. */
  timeoutMs: 1000,
  /** Szybciej niż to człowiek nie zareaguje — taki klik traktujemy jak falstart. */
  minHumanMs: 90,
  delayMinMs: 1200,
  delayMaxMs: 3500,
  /** Przerwa na pokazanie wyniku próby. */
  pauseMs: 1100,
} as const;

export const GAMES: Record<GameId, GameMeta> = {
  refleks: {
    id: 'refleks',
    name: 'Refleks',
    instructions: 'Czekaj, aż świetlik się zapali — wtedy tapnij jak najszybciej! Próby lecą do końca czasu, liczy się średnia. Za wcześnie = kara.',
    icon: 'firefly',
    durationMs: 20_000,
    scoreDirection: 'lower',
    scoreRange: [REFLEKS.minHumanMs, REFLEKS.penaltyMs],
    unit: 'ms',
  },
  celownik: {
    id: 'celownik',
    name: 'Celownik',
    instructions: 'Świetliki zapalają się w różnych miejscach i szybko gasną. Łap je, zanim znikną!',
    icon: 'target',
    durationMs: 20_000,
    scoreDirection: 'higher',
    scoreRange: [0, 120],
    unit: 'złapanych',
  },
  simon: {
    id: 'simon',
    name: 'Simon',
    instructions: 'Grzybki zaświecą po kolei. Powtórz sekwencję — zaczynasz od 4, potem coraz dłużej. Pomyłka = powtórka.',
    icon: 'mushrooms',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 40],
    unit: 'w sekwencji',
  },
  matma: {
    id: 'matma',
    name: 'Matma',
    instructions: 'Licz w pamięci i wybierz dobry wynik z dwóch. Dobrze = +1, pomyłka = −1.',
    icon: 'stones',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 80],
    unit: 'pkt',
  },
  ile: {
    id: 'ile',
    name: 'Ile ich?',
    instructions: 'Świetliki błysną na sekundę. Policz je i wpisz, ile ich było — najwyżej 10. Ile razy trafisz w 30 sekund?',
    icon: 'cluster',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 30],
    unit: 'trafionych',
  },
  stroop: {
    id: 'stroop',
    name: 'Stroop',
    instructions: 'Wybierz KOLOR, którym napisano słowo — nie to, co słowo mówi!',
    icon: 'drops',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 80],
    unit: 'dobrze',
  },
  klikacz: {
    id: 'klikacz',
    name: 'Klikacz',
    instructions: 'Tapuj groszka jak najszybciej — każde kliknięcie ładuje jego światło!',
    icon: 'tendril',
    durationMs: 10_000,
    scoreDirection: 'higher',
    scoreRange: [0, 200],
    unit: 'klik.',
  },
  balans: {
    id: 'balans',
    name: 'Balans na Liściu',
    instructions: 'Tapuj lewo/prawo i nie spadnij z liścia!',
    icon: 'leaf',
    durationMs: 25_000,
    scoreDirection: 'higher',
    scoreRange: [0, 26_000],
    unit: 's',
  },
  rzut: {
    id: 'rzut',
    name: 'Rzut do Strąka',
    instructions: 'Przeciągnij, wyceluj i puść — trafiaj do strąka!',
    icon: 'sling',
    durationMs: 30_000,
    scoreDirection: 'higher',
    scoreRange: [0, 15],
    unit: 'pkt',
  },
};

/** Wynik do pokazania graczowi. Balans: czas na liściu, a kto dotrwał — „25 s” i premia za stanie na środku. */
export function formatScore(id: GameId, score: number): string {
  if (id !== 'balans') return `${score} ${GAMES[id].unit}`.trim();
  return score >= 25_000 ? `25 s +${score - 25_000}` : `${(score / 1000).toFixed(2).replace('.', ',')} s`;
}

/** Średnia z prób Refleksu, zaokrąglona i przycięta do realnego zakresu. */
export function refleksScore(attemptsMs: number[]): number {
  if (!attemptsMs.length) return REFLEKS.penaltyMs;
  const avg = attemptsMs.reduce((a, b) => a + b, 0) / attemptsMs.length;
  return Math.round(Math.min(REFLEKS.penaltyMs, Math.max(REFLEKS.minHumanMs, avg)));
}

/** Opóźnienia zapalenia świetlika w kolejnych próbach — z seeda, identyczne u wszystkich. */
export function refleksDelays(rng: () => number): number[] {
  return Array.from({ length: REFLEKS.maxAttempts }, () =>
    Math.round(REFLEKS.delayMinMs + rng() * (REFLEKS.delayMaxMs - REFLEKS.delayMinMs)),
  );
}
