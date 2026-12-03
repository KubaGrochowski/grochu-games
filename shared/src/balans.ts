/**
 * Balans na Liściu — sama fizyka, bez rysowania.
 * Stały krok 1/120 s i tylko + − × ÷ (patrz `dsin`), więc ten sam seed i te same tapnięcia
 * dają identyczny wynik na każdym telefonie, niezależnie od odświeżania ekranu.
 */
import { mulberry32 } from './rng.ts';
import { dsin, STEPS_PER_SEC } from './fixedstep.ts';

export const BALANS = {
  /** Minuta. */
  steps: 60 * STEPS_PER_SEC,
  /** Jak mocno groszek zsuwa się po przechylonym liściu. */
  g: 5,
  /** Tarcie groszka na krok. */
  friction: 0.98,
  /** Jak mocno ciężar groszka przechyla liść. */
  kPea: 2.8,
  /** O ile (ułamek) liść wiotczeje przez całą minutę. */
  tire: 0.35,
  /** Tłumienie i sprężystość łodygi. */
  damp: 3,
  spring: 4,
  /** Pełna siła wiatru i podmuchu (patrz `force`). */
  wind: 2.2,
  gust: 3,
  /** Ciężar ćmy na końcu liścia. */
  moth: 1.2,
  /** Tapnięcie i przytrzymanie. */
  impulse: 0.6,
  hold: 1.2,
  /** Liść nie przechyli się bardziej (rad). */
  maxTilt: 0.6,
  /** Ćma: zapowiedź i siedzenie (s). */
  mothWarn: 0.8,
  mothSit: 3,
} as const;

const SECS = BALANS.steps / STEPS_PER_SEC;
/** Siła wiatru w czasie: szybko rośnie przez pierwsze 20 s, potem powoli do samego końca. */
const force = (t: number) => (t < 20 ? 0.3 + 0.035 * t : 1 + 0.0125 * (t - 20));

export type Side = -1 | 1;

export interface BalansPlan {
  waves: { freq: number; phase: number; amp: number }[];
  /** Podmuchy (s). */
  gusts: { at: number; dur: number; power: number }[];
  /** `at` = chwila lądowania (s). */
  moths: { at: number; side: Side }[];
}

/** Wiatr, podmuchy i ćmy — wszystko z seeda. */
export function balansPlan(seed: number): BalansPlan {
  const rng = mulberry32(seed);
  const waves = [0.5, 0.3, 0.2].map((amp, i) => ({ amp, freq: 0.1 + i * 0.13 + rng() * 0.12, phase: rng() }));
  const gusts: BalansPlan['gusts'] = [];
  for (let t = 4 + rng() * 2; t < SECS - 1; t += 2.6 + rng() * 2)
    gusts.push({ at: t, dur: 0.8 + rng() * 0.5, power: (rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 0.4) });
  const n = rng() < 0.5 ? 9 : 10;
  const first = 6 + BALANS.mothWarn;
  const slot = (SECS - BALANS.mothSit - first) / n;
  const moths = Array.from({ length: n }, (_, i) => ({ at: first + slot * (i + rng() * 0.8), side: (rng() < 0.5 ? -1 : 1) as Side }));
  return { waves, gusts, moths };
}

/** Moment wiatru w chwili t (s): coraz mocniejszy. Dodatni = w prawo. */
export function balansWind(p: BalansPlan, t: number): number {
  let wave = 0;
  for (const s of p.waves) wave += s.amp * dsin((s.freq * t + s.phase) * 6.283185307179586);
  let gust = 0;
  for (const g of p.gusts) {
    const u = (t - g.at) / g.dur;
    if (u > 0 && u < 1) gust += g.power * 4 * u * (1 - u);
  }
  return force(t) * (wave * BALANS.wind + gust * BALANS.gust);
}

/** Ile waży teraz ćma (0–1): siada i wzbija się przez 0,2 s. */
export function mothWeight(at: number, t: number): number {
  const u = t - at;
  if (u <= 0 || u >= BALANS.mothSit) return 0;
  return Math.min(1, u / 0.2, (BALANS.mothSit - u) / 0.2);
}

export interface BalansState {
  plan: BalansPlan;
  step: number;
  /** Kąt i prędkość kątowa liścia (dodatni = prawy koniec w dół). */
  a: number;
  w: number;
  /** Groszek na liściu: −1…1. */
  x: number;
  v: number;
  hold: Side | 0;
  sumAbs: number;
  /** Krok, w którym groszek spadł. */
  fellAt: number | null;
}

export function newBalans(seed: number): BalansState {
  return { plan: balansPlan(seed), step: 0, a: 0, w: 0, x: 0, v: 0, hold: 0, sumAbs: 0, fellAt: null };
}

/** Liczy kolejne kroki aż do `toStep`. */
export function advanceBalans(s: BalansState, toStep: number) {
  const dt = 1 / STEPS_PER_SEC;
  const end = Math.min(toStep, BALANS.steps);
  while (s.step < end && s.fellAt == null) {
    const t = s.step * dt;
    let torque = balansWind(s.plan, t) + BALANS.kPea * (1 + (BALANS.tire * t) / SECS) * s.x - BALANS.damp * s.w - BALANS.spring * s.a;
    for (const m of s.plan.moths) torque += m.side * BALANS.moth * mothWeight(m.at, t);
    s.w += torque * dt;
    s.a += s.w * dt;
    if (s.a > BALANS.maxTilt || s.a < -BALANS.maxTilt) {
      s.a = s.a > 0 ? BALANS.maxTilt : -BALANS.maxTilt;
      s.w = 0;
    }
    s.v += (BALANS.g * dsin(s.a) + s.hold * BALANS.hold) * dt;
    s.v *= BALANS.friction;
    s.x += s.v * dt;
    s.step++;
    s.sumAbs += Math.abs(s.x);
    if (Math.abs(s.x) > 1) s.fellAt = s.step;
  }
}

/** Tapnięcie: pchnięcie groszka; palec na ekranie = dalej lekki nacisk w tę stronę. */
export function pressBalans(s: BalansState, side: Side) {
  if (s.fellAt != null || s.step >= BALANS.steps) return;
  s.v += side * BALANS.impulse;
  s.hold = side;
}

export function releaseBalans(s: BalansState) {
  s.hold = 0;
}

/** Spadł: czas w ms (do 59 999). Dotrwał: 60 000 + do 1000 za stanie blisko środka. */
export function balansScore(s: BalansState): number {
  if (s.fellAt != null) return Math.min(59_999, Math.floor((s.fellAt * 1000) / STEPS_PER_SEC));
  if (s.step < BALANS.steps) return Math.floor((s.step * 1000) / STEPS_PER_SEC);
  return 60_000 + Math.round((1 - s.sumAbs / BALANS.steps) * 1000);
}
