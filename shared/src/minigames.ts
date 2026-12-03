/**
 * Plansze minigier generowane z seeda (mulberry32) — u wszystkich graczy identyczne.
 * Tylko czyste funkcje: klient rysuje, baza sprawdza zakres wyniku (GAMES.scoreRange).
 */
import { mulberry32, randInt } from './rng.ts';
import { SIMON_RUN } from './games.ts';

export interface Pt {
  /** 0..1 w poziomie i pionie pola gry */
  x: number;
  y: number;
}

/** Punkty z minimalnym odstępem (losowanie z odrzucaniem). */
function scatter(rng: () => number, n: number, minDist: number, avoid: Pt[] = [], margin = 0.1): Pt[] {
  const out: Pt[] = [];
  for (let tries = 0; out.length < n && tries < n * 200; tries++) {
    const p = { x: margin + rng() * (1 - 2 * margin), y: margin + rng() * (1 - 2 * margin) };
    if ([...out, ...avoid].every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= minDist)) out.push(p);
  }
  while (out.length < n) out.push({ x: margin + rng() * (1 - 2 * margin), y: margin + rng() * (1 - 2 * margin) });
  return out;
}

// ── Celownik ─────────────────────────────────────────────────────────
export const CELOWNIK = {
  /** Ile świetlików naraz w polu. */
  together: 3,
  /** Czas życia świetlika: od 1700 ms na starcie do 900 ms przy pięćdziesiątym. */
  lifeStartMs: 1700,
  lifeEndMs: 900,
  count: 400,
} as const;

/** Kolejne miejsca pojawiania się świetlików (każdy daleko od 2 poprzednich). */
export function celownikSpots(seed: number): Pt[] {
  const rng = mulberry32(seed);
  const out: Pt[] = [];
  for (let i = 0; i < CELOWNIK.count; i++) out.push(scatter(rng, 1, 0.22, out.slice(-2), 0.1)[0]);
  return out;
}

// ── Simon ────────────────────────────────────────────────────────────
export const SIMON = { pads: 4 } as const;

/** Sekwencja grzybków na dane podejście (bez trzech takich samych z rzędu). Po pomyłce jest nowa, u wszystkich ta sama. */
export function simonSequence(seed: number, attempt = 0): number[] {
  const rng = mulberry32((seed + attempt * 7919) >>> 0);
  const out: number[] = [];
  while (out.length < SIMON_RUN.to) {
    const v = randInt(rng, 0, SIMON.pads - 1);
    if (out.length >= 2 && out[out.length - 1] === v && out[out.length - 2] === v) continue;
    out.push(v);
  }
  return out;
}

/** Tempo pokazu: krok i przerwa skracają się z długością sekwencji. */
export function simonStepMs(len: number): { on: number; gap: number } {
  const on = Math.max(260, 460 - len * 18);
  return { on, gap: Math.max(90, 160 - len * 6) };
}

// ── Matma ────────────────────────────────────────────────────────────
export interface MathTask {
  text: string;
  answer: number;
  /** Dwa wyniki do wyboru (kolejność z seeda); dokładnie jeden jest dobry. */
  options: [number, number];
}

/** Ile różnych działań ma plansza. */
export const MATMA_TASKS = 100;

/** Zły wynik „prawie dobry”: o 1, 2 albo 10 obok, przy mnożeniu o jeden czynnik. */
function decoy(rng: () => number, answer: number, step: number): number {
  const deltas = [1, -1, 2, -2, step, -step];
  const ok = deltas.map((d) => answer + d).filter((n) => n >= 0 && n !== answer);
  return ok[randInt(rng, 0, ok.length - 1)];
}

/** 100 różnych działań, coraz trudniejszych (a + b i b + a to to samo działanie); wynik zawsze 0–99. */
export function matmaTasks(seed: number): MathTask[] {
  const rng = mulberry32(seed);
  const out: MathTask[] = [];
  const seen = new Set<string>();
  while (out.length < MATMA_TASKS) {
    const i = out.length;
    const lvl = i < 5 ? 0 : i < 12 ? 1 : i < 20 ? 2 : 3;
    const kind = lvl === 0 ? 0 : lvl === 1 ? randInt(rng, 0, 1) : lvl === 2 ? randInt(rng, 0, 2) : randInt(rng, 1, 3);
    let a: number, b: number, answer: number, op: string;
    let step = 10;
    if (kind === 0) {
      a = randInt(rng, 1, lvl === 0 ? 9 : 20);
      b = randInt(rng, 1, lvl === 0 ? 9 : 20);
      op = '+';
      answer = a + b;
    } else if (kind === 1) {
      a = randInt(rng, 5, lvl < 2 ? 20 : 60);
      b = randInt(rng, 1, a);
      op = '−';
      answer = a - b;
    } else if (kind === 2) {
      a = randInt(rng, 2, 9);
      b = randInt(rng, 2, lvl < 3 ? 5 : 9);
      op = '×';
      answer = a * b;
      step = a;
    } else {
      a = randInt(rng, 11, 59);
      b = randInt(rng, 11, 99 - a);
      op = '+';
      answer = a + b;
    }
    const key = op === '−' ? `${a}−${b}` : `${Math.min(a, b)}${op}${Math.max(a, b)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const bad = decoy(rng, answer, step);
    out.push({ text: `${a} ${op} ${b}`, answer, options: rng() < 0.5 ? [answer, bad] : [bad, answer] });
  }
  return out;
}

// ── Ile ich? ─────────────────────────────────────────────────────────
export const ILE = {
  /** Więcej rund i tak się nie zmieści w czasie gry. */
  maxRounds: 24,
  showMs: 1000,
  /** Najmniej i najwięcej świetlików w kolejnych rundach; dalej obowiązuje ostatni zakres. */
  ranges: [
    [3, 5],
    [4, 6],
    [4, 8],
    [5, 9],
    [5, 10],
  ] as const,
} as const;

export function ileRounds(seed: number): Pt[][] {
  const rng = mulberry32(seed);
  return Array.from({ length: ILE.maxRounds }, (_, i) => {
    const [lo, hi] = ILE.ranges[Math.min(i, ILE.ranges.length - 1)];
    return scatter(rng, randInt(rng, lo, hi), 0.14, [], 0.1);
  });
}

// ── Stroop ───────────────────────────────────────────────────────────
export const STROOP_COLORS = [
  { id: 'czerwony', label: 'CZERWONY', hex: '#FF5A5F' },
  { id: 'niebieski', label: 'NIEBIESKI', hex: '#6E9FD1' },
  { id: 'zielony', label: 'ZIELONY', hex: '#8FBF5A' },
  { id: 'żółty', label: 'ŻÓŁTY', hex: '#F2D16B' },
] as const;

export interface StroopTrial {
  word: number;
  ink: number;
}

/** ~80% prób „niezgodnych” (słowo ≠ kolor); ten sam kolor nie dwa razy z rzędu. */
export function stroopTrials(seed: number, n = 120): StroopTrial[] {
  const rng = mulberry32(seed);
  const out: StroopTrial[] = [];
  let lastInk = -1;
  while (out.length < n) {
    const ink = randInt(rng, 0, 3);
    if (ink === lastInk) continue;
    const word = rng() < 0.8 ? (ink + randInt(rng, 1, 3)) % 4 : ink;
    out.push({ word, ink });
    lastInk = ink;
  }
  return out;
}

export const STROOP_PENALTY_MS = 600;

// ── Klikacz ──────────────────────────────────────────────────────────
export const KLIKACZ = {
  /** Kliknięcia szybsze niż to (ms) nie liczą się — ochrona przed autoklikerem. */
  minGapMs: 30,
} as const;
