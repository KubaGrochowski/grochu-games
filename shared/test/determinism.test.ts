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
    assert.ok(moths.length === 3 || moths.length === 4);
    for (const m of moths) assert.ok(m.at - BALANS.mothWarn >= 6 && m.at + BALANS.mothSit <= 25);
  }
  const s = newBalans(5);
  advanceBalans(s, BALANS.steps); // bez ruchu groszek spada
  assert.ok(s.fellAt != null && balansScore(s) < 25_000);
  const still = { ...newBalans(5), step: BALANS.steps, sumAbs: 0 };
  assert.equal(balansScore(still), 26_000);
});

test('rzut: strąk coraz dalej, wiatr od zera, podgląd = prawdziwy lot', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const t = rzutTargets(seed);
    assert.equal(t.length, 5);
    assert.equal(t[0].wind, 0);
    for (let i = 1; i < 5; i++) assert.ok(t[i].dist > t[i - 1].dist);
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
  advanceRzut(s, RZUT.aimSteps);
  assert.equal(s.end, 'late');
  advanceRzut(s, RZUT.steps);
  assert.equal(rzutScore(s), 0);
});

test('własny sinus zgadza się z Math.sin', () => {
  for (let x = -40; x < 40; x += 0.01) assert.ok(Math.abs(dsin(x) - Math.sin(x)) < 1e-7);
});
