/** Data, odliczanie do 18:00 i północ — zawsze polskie, także gdy komputer stoi w innej strefie. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCountdown, formatDay, nextMidnight, nextRefresh, warsaw, warsawMs } from '../src/index.ts';

const left = (iso: string) => formatCountdown(nextRefresh(Date.parse(iso)) - Date.parse(iso));

test('odliczanie do 18:00: przed, po i przez północ', () => {
  assert.equal(left('2026-12-02T16:32:00+01:00'), '1 h 28 min');
  assert.equal(left('2026-12-02T17:00:00+01:00'), '1 h');
  assert.equal(left('2026-12-02T17:00:01+01:00'), '59 min 59 s');
  assert.equal(left('2026-12-02T17:59:55+01:00'), '5 s');
  assert.equal(left('2026-12-02T18:00:00+01:00'), '24 h');
  assert.equal(left('2026-12-02T18:30:00+01:00'), '23 h 30 min');
  assert.equal(left('2026-12-02T23:59:00+01:00'), '18 h 1 min');
  assert.equal(left('2026-12-03T00:01:00+01:00'), '17 h 59 min');
  assert.equal(left('2026-12-31T23:00:00+01:00'), '19 h');
});

test('zmiana czasu: 18:00 i północ dalej polskie', () => {
  // 25.10.2026 o 3:00 zegarek cofa się na 2:00; 28.03.2027 przeskakuje z 2:00 na 3:00
  assert.equal(left('2026-10-24T18:00:00+02:00'), '25 h');
  assert.equal(left('2027-03-27T18:00:00+01:00'), '23 h');
  assert.equal(nextMidnight(Date.parse('2026-10-25T12:00:00+01:00')), Date.parse('2026-10-26T00:00:00+01:00'));
  assert.equal(warsawMs('2026-07-01', 18), Date.parse('2026-07-01T16:00:00Z'));
});

test('data zmienia się o polskiej północy', () => {
  assert.equal(warsaw(Date.parse('2026-12-02T22:59:59Z')).date, '2026-12-02');
  assert.equal(warsaw(Date.parse('2026-12-02T23:00:00Z')).date, '2026-12-03');
  assert.equal(formatDay('2026-12-03'), 'czwartek, 3 grudnia');
});
