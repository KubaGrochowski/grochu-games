/** Ten sam seed + te same wejścia = identyczny wynik, niezależnie od liczby klatek na sekundę. Uruchom: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BALANS,
  RZUT,
  GAMES,
  advanceBalans,
  advanceRzut,
  balansPlan,
  balansScore,
  dsin,
  mulberry32,
  newBalans,
  newRzut,
  pressBalans,
  releaseBalans,
  rzutPath,
  rzutScore,
  rzutTargets,
  shootRzut,
  windLevel,
  REFLEKS,
  SIMON_RUN,
  formatScore,
  refleksDelays,
  roundPoints,
  simonSequence,
  type Side,
} from '../src/index.ts';

/** Jak często ekran popycha fizykę: co tyle kroków (120 Hz = 1, 60 Hz = 2, 30 Hz = 4, nierówno, zacięcie telefonu). */
const PACES: Record<string, (rng: () => number) => number> = {
  '120 Hz': () => 1,
  '60 Hz': () => 2,
  '30 Hz': () => 4,
  nierówno: (rng) => 1 + Math.floor(rng() * 9),
  zacięcia: (rng) => (rng() < 0.02 ? 240 : 2),
};

type Input = { step: number; run: () => void };

/** Klatki w podanym tempie; wejście najpierw dolicza fizykę do swojego kroku — dokładnie jak w grze. */
function drive(total: number, advance: (to: number) => void, inputs: Input[], pace: () => number) {
  let i = 0;
  for (let at = 0; at < total; ) {
    at = Math.min(total, at + pace());
    for (; i < inputs.length && inputs[i].step <= at; i++) {
      advance(inputs[i].step);
      inputs[i].run();
    }
    advance(at);
  }
}

function playBalans(seed: number, pace: (rng: () => number) => number) {
  const s = newBalans(seed);
  const rng = mulberry32(seed + 1);
  const inputs: Input[] = [];
  for (let step = 30; step < BALANS.steps; step += 20 + Math.floor(rng() * 60)) {
    const side: Side = rng() < 0.5 ? -1 : 1;
    inputs.push({ step, run: () => pressBalans(s, side) }, { step: step + 5 + Math.floor(rng() * 14), run: () => releaseBalans(s) });
  }
  const r = mulberry32(99);
  drive(BALANS.steps, (to) => advanceBalans(s, to), inputs, () => pace(r));
  return { score: balansScore(s), state: JSON.stringify(s) };
}

function playRzut(seed: number, pace: (rng: () => number) => number) {
  const s = newRzut(seed);
  const rng = mulberry32(seed + 2);
  const inputs: Input[] = [];
  for (let step = 60; step < RZUT.steps; step += 90 + Math.floor(rng() * 500)) {
    const dx = -40 - rng() * 60;
    const dy = 40 + rng() * 60;
    inputs.push({ step, run: () => void shootRzut(s, dx, dy) });
  }
  const r = mulberry32(99);
  drive(RZUT.steps, (to) => advanceRzut(s, to), inputs, () => pace(r));
  return { score: rzutScore(s), state: JSON.stringify(s) };
}

for (const [name, play] of Object.entries({ balans: playBalans, rzut: playRzut })) {
  test(`${name}: ten sam wynik i stan przy każdym tempie klatek`, () => {
    const scores = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const base = play(seed, PACES['120 Hz']);
      scores.add(base.score);
      for (const [pace, fn] of Object.entries(PACES)) assert.deepEqual(play(seed, fn), base, `seed ${seed}, ${pace}`);
      const [lo, hi] = GAMES[name as 'balans' | 'rzut'].scoreRange;
      assert.ok(Number.isInteger(base.score) && base.score >= lo && base.score <= hi, `zakres: ${base.score}`);
    }
    assert.ok(scores.size > 3, 'różne seedy dają różne wyniki');
  });
}

test('czas z fizyki zgadza się z metadanymi gry', () => {
  assert.equal((BALANS.steps / 120) * 1000, GAMES.balans.durationMs);
  assert.equal((RZUT.steps / 120) * 1000, GAMES.rzut.durationMs);
});

test('balans: ćmy i wynik zgodne z zasadami', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { moths } = balansPlan(seed);
    assert.ok(moths.length === 9 || moths.length === 10);
    for (const m of moths) assert.ok(m.at - BALANS.mothWarn >= 6 && m.at + BALANS.mothSit <= 60);
  }
  const s = newBalans(5);
  advanceBalans(s, BALANS.steps); // bez ruchu groszek spada
  assert.ok(s.fellAt != null && balansScore(s) < 60_000);
  const still = { ...newBalans(5), step: BALANS.steps, sumAbs: 0 };
  assert.equal(balansScore(still), 61_000);
});

test('rzut: strąk coraz dalej, wiatr 1–5, podgląd = prawdziwy lot', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const t = rzutTargets(seed);
    assert.equal(t.length, 8);
    for (const x of t) assert.ok(windLevel(x.wind) >= 1 && windLevel(x.wind) <= 5);
    for (let i = 1; i < 8; i++) assert.ok(t[i].dist > t[i - 1].dist);
    const s = newRzut(seed);
    const path = rzutPath(t[0], -50, 50);
    shootRzut(s, -50, 50);
    advanceRzut(s, path.length - 1);
    assert.equal(s.phase, 'rest');
    assert.deepEqual({ x: s.x, y: s.y }, path[path.length - 1]);
  }
});

test('rzut: kto nie strzela, dostaje 0; za krótkie naciągnięcie nie strzela', () => {
  const s = newRzut(3);
  assert.equal(shootRzut(s, -5, 5), false);
  advanceRzut(s, RZUT.steps);
  assert.equal(rzutScore(s), 0);
});

test('własny sinus zgadza się z Math.sin', () => {
  for (let x = -40; x < 40; x += 0.01) assert.ok(Math.abs(dsin(x) - Math.sin(x)) < 1e-7);
});

test('punkty: 3 za gorszych, 1 za remis (przykłady z ustaleń)', () => {
  const cases: [number[], number[]][] = [
    [[1, 2], [3, 0]],
    [[1, 1], [1, 1]],
    [[1, 2, 3], [6, 3, 0]],
    [[1, 1, 2], [4, 4, 0]],
    [[1, 2, 2], [6, 1, 1]],
    [[1, 1, 1], [2, 2, 2]],
    [[1, 2, 3, 4], [9, 6, 3, 0]],
    [[1, 1, 2, 3], [7, 7, 3, 0]],
    [[1, 2, 3, 3], [9, 6, 1, 1]],
    [[1, 1, 1, 1], [3, 3, 3, 3]],
    [[1, 2, 3, 4, 5], [12, 9, 6, 3, 0]],
    [[1, 1, 2, 3, 4], [10, 10, 6, 3, 0]],
    [[1, 1, 1, 1, 1], [4, 4, 4, 4, 4]],
  ];
  for (const [keys, points] of cases) assert.deepEqual(roundPoints(keys), points);
  assert.deepEqual(roundPoints([1, null, null]), [6, 0, 0]);
});

test('refleks i simon: plansze z seeda', () => {
  const delays = refleksDelays(mulberry32(7));
  assert.equal(delays.length, 5);
  for (let seed = 1; seed < 300; seed++) for (const d of refleksDelays(mulberry32(seed))) assert.ok(d >= 2000 && d <= 4000);
  const worst = 5 * (REFLEKS.delayMaxMs + REFLEKS.timeoutMs) + 4 * REFLEKS.pauseMs + 900;
  assert.ok(worst < GAMES.refleks.durationMs);
  assert.equal(simonSequence(5).length, SIMON_RUN.to);
  assert.notDeepEqual(simonSequence(5, 0), simonSequence(5, 1));
});

test('wyniki wyścigów pokazują czas', () => {
  assert.equal(formatScore('celownik', 1_000_000 - 41_230), '50 w 41,23 s');
  assert.equal(formatScore('celownik', 37), '37 złapanych');
  assert.equal(formatScore('simon', 100_000 - 38_200), '8 w 38,20 s');
  assert.equal(formatScore('balans', 60_900), '60 s +900');
});
