/**
 * Rzut do Strąka — sama fizyka, bez rysowania (stały krok 1/120 s, patrz balans.ts).
 * Świat każdego rzutu: (0, 0) = ziemia pod procą, x w prawo, y w DÓŁ (w górę = ujemne), jednostki ≈ piksele.
 */
import { mulberry32 } from './rng.ts';
import { STEPS_PER_SEC } from './fixedstep.ts';

export const RZUT = {
  /** 30 s. */
  steps: 30 * STEPS_PER_SEC,
  throws: 5,
  /** Na wycelowanie (kroki); potem rzut przepada. */
  aimSteps: 6 * STEPS_PER_SEC,
  /** Pokazanie wyniku + przejazd do następnego strąka. */
  restSteps: Math.round(1.6 * STEPS_PER_SEC),
  gravity: 600,
  /** Najdłuższe i najkrótsze naciągnięcie. */
  maxPull: 120,
  minPull: 14,
  /** Prędkość na jednostkę naciągnięcia. */
  power: 4.4,
  /** Najmocniejszy wiatr (przyspieszenie poziome) w ostatnim rzucie. */
  maxWind: 150,
  /** Groszek w procy; promień groszka. */
  slingY: -62,
  radius: 12,
  /** Otwór strąka: wysokość, pół szerokości środka (3 pkt) i całości (1 pkt). */
  podY: -30,
  podInner: 14,
  podOuter: 35,
  /** Wylot poza ekran. */
  minX: -120,
  maxX: 420,
} as const;

export interface RzutTarget {
  /** Odległość strąka od procy. */
  dist: number;
  /** Przyspieszenie wiatru; dodatnie = w prawo. */
  wind: number;
}

/** 5 rzutów z seeda: strąk coraz dalej, wiatr od zera do mocnego. */
export function rzutTargets(seed: number): RzutTarget[] {
  const rng = mulberry32(seed);
  return Array.from({ length: RZUT.throws }, (_, i) => {
    const dist = Math.round(130 + i * 31 + (rng() - 0.5) * 22);
    const sign = rng() < 0.5 ? -1 : 1;
    const power = (i / (RZUT.throws - 1)) * (0.65 + rng() * 0.35);
    return { dist, wind: i === 0 ? 0 : Math.round(sign * power * RZUT.maxWind) };
  });
}

/** Siła wiatru pokazywana graczowi: 0–10. */
export const windLevel = (wind: number) => Math.round((Math.abs(wind) / RZUT.maxWind) * 10);

export type RzutPhase = 'aim' | 'fly' | 'rest' | 'over';
/** Jak skończył się rzut: środek, brzeg, ziemia, poza ekranem, nie strzelił. */
export type RzutEnd = 'inner' | 'edge' | 'ground' | 'out' | 'late';

export interface RzutState {
  targets: RzutTarget[];
  step: number;
  /** Numer rzutu od 0. */
  n: number;
  phase: RzutPhase;
  /** Krok, w którym zaczęła się faza. */
  since: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  points: number[];
  end: RzutEnd | null;
}

export function newRzut(seed: number): RzutState {
  return { targets: rzutTargets(seed), step: 0, n: 0, phase: 'aim', since: 0, x: 0, y: RZUT.slingY, vx: 0, vy: 0, points: [], end: null };
}

function finishThrow(s: RzutState, end: RzutEnd) {
  s.points.push(end === 'inner' ? 3 : end === 'edge' ? 1 : 0);
  s.end = end;
  s.phase = 'rest';
  s.since = s.step;
}

/** Jeden krok lotu; zwraca, jak się skończył (null = leci dalej). */
function flyStep(p: { x: number; y: number; vx: number; vy: number }, target: RzutTarget): RzutEnd | null {
  const dt = 1 / STEPS_PER_SEC;
  const x0 = p.x;
  const y0 = p.y;
  p.vx += target.wind * dt;
  p.vy += RZUT.gravity * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // wpada z góry przez otwór
  if (p.vy > 0 && y0 < RZUT.podY && p.y >= RZUT.podY) {
    const off = Math.abs(x0 + ((p.x - x0) * (RZUT.podY - y0)) / (p.y - y0) - target.dist);
    if (off <= RZUT.podInner) return 'inner';
    if (off <= RZUT.podOuter) return 'edge';
  }
  // uderza w bok strąka i odbija się
  const wall = RZUT.podOuter + RZUT.radius * 0.6;
  if (p.y > RZUT.podY && Math.abs(p.x - target.dist) < wall) {
    const side = x0 < target.dist ? -1 : 1;
    p.x = target.dist + side * wall;
    p.vx = side * Math.abs(p.vx) * 0.35;
  }
  if (p.y >= -RZUT.radius) {
    p.y = -RZUT.radius;
    return 'ground';
  }
  return p.x < RZUT.minX || p.x > RZUT.maxX ? 'out' : null;
}

export function advanceRzut(s: RzutState, toStep: number) {
  const end = Math.min(toStep, RZUT.steps);
  while (s.step < end && s.phase !== 'over') {
    s.step++;
    if (s.phase === 'aim') {
      if (s.step - s.since >= RZUT.aimSteps) finishThrow(s, 'late');
    } else if (s.phase === 'fly') {
      const hit = flyStep(s, s.targets[s.n]);
      if (hit) finishThrow(s, hit);
    } else if (s.step - s.since >= RZUT.restSteps) {
      if (s.points.length >= RZUT.throws) {
        s.phase = 'over';
        continue;
      }
      s.n++;
      s.phase = 'aim';
      s.since = s.step;
      s.x = 0;
      s.y = RZUT.slingY;
      s.vx = s.vy = 0;
      s.end = null;
    }
  }
}

/** Naciągnięcie palcem → prędkość (przycięte do `maxPull`, zaokrąglone, żeby powtórka była identyczna). */
export function pullVelocity(dx: number, dy: number): { vx: number; vy: number; px: number; py: number; len: number } {
  const raw = Math.sqrt(dx * dx + dy * dy);
  const k = raw > RZUT.maxPull ? RZUT.maxPull / raw : 1;
  const px = Math.round(dx * k * 10) / 10;
  const py = Math.round(dy * k * 10) / 10;
  return { px, py, len: Math.min(raw, RZUT.maxPull), vx: -px * RZUT.power, vy: -py * RZUT.power };
}

/** Puszczenie procy. Za krótkie naciągnięcie = nic się nie dzieje. */
export function shootRzut(s: RzutState, dx: number, dy: number): boolean {
  if (s.phase !== 'aim' || s.step >= RZUT.steps) return false;
  const p = pullVelocity(dx, dy);
  if (p.len < RZUT.minPull) return false;
  s.vx = p.vx;
  s.vy = p.vy;
  s.phase = 'fly';
  s.since = s.step;
  return true;
}

/** Cały tor lotu (punkt co krok) — do podglądu pierwszych 25%. */
export function rzutPath(target: RzutTarget, dx: number, dy: number): { x: number; y: number }[] {
  const { vx, vy } = pullVelocity(dx, dy);
  const p = { x: 0, y: RZUT.slingY as number, vx, vy };
  const out = [{ x: p.x, y: p.y }];
  for (let i = 0; i < 5 * STEPS_PER_SEC; i++) {
    const end = flyStep(p, target);
    out.push({ x: p.x, y: p.y });
    if (end) break;
  }
  return out;
}

export const rzutScore = (s: RzutState) => s.points.reduce((a, b) => a + b, 0);
