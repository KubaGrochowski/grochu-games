/** Sklep w prawdziwym Postgresie (PGlite) ze wszystkimi migracjami. Uruchom: npm test */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { nextRefresh } from '../../shared/src/index.ts';

const dir = new URL('..', import.meta.url);
const db = new PGlite();
const ADA = '00000000-0000-0000-0000-00000000000a';
const OLEK = '00000000-0000-0000-0000-00000000000b';
const P = 'strączek';
let n = 0;

/** Podmienia zegar bazy. */
const clock = (iso: string) =>
  db.exec(`create or replace function public._shop_now() returns timestamptz language sql stable as $$ select '${iso}'::timestamptz $$`);
const gift = (date: string, type: string, amount: number) =>
  db.query('insert into daily_gifts (date, rewards) values ($1, $2) on conflict (date) do update set rewards = excluded.rewards', [date, JSON.stringify([{ type, amount }])]);
/** Wywołanie tak, jak robi to aplikacja: rola `authenticated` i id z tokenu. */
async function as(user: string, q: string, args: unknown[] = []): Promise<any> {
  await db.exec(`select set_config('test.uid', '${user}', false); set role authenticated`);
  try {
    const r = await db.query<any>(q, args);
    return r.rows[0]?.r;
  } finally {
    await db.exec('reset role');
  }
}
const shop = (u = ADA) => as(u, 'select shop_get() r');
const claim = (date: string, u = ADA) => as(u, 'select gift_claim($1) r', [date]);
const buy = (crate = P) => as(ADA, 'select crate_buy($1) r', [crate]);
const open = (id = `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, crate = P) => as(ADA, 'select open_crate($1, $2) r', [crate, id]);
const state = async (date: string) => (await shop()).gifts.find((g: any) => g.date === date)?.state;

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create publication supabase_realtime;`);
  const run = async (f: string) => db.exec(readFileSync(new URL(f, dir), 'utf8').replace(/create extension[^;]*;/gi, '--'));
  const files = readdirSync(new URL('migrations', dir)).sort();
  for (const f of files) await run(`migrations/${f}`).catch((e) => { throw new Error(`${f}: ${e.message}`); });
  await run('seed_items.sql');
  await run('migrations/0015_shop.sql'); // drugi raz: plik można uruchomić ponownie
  for (const [id, nick] of [[ADA, 'Ada'], [OLEK, 'Olek']]) {
    await db.query('insert into auth.users (id) values ($1)', [id]);
    await as(id, 'select create_profile($1) r', [nick]);
  }
});

test('dane startowe: dziś 300 Świetlików, jutro 1 i pojutrze 2 Strączki', async () => {
  const s = await shop();
  assert.deepEqual(s.gifts.map((g: any) => [g.rewards[0].type, g.rewards[0].amount, g.state]), [
    ['swietliki', 300, 'today'],
    ['straczek', 1, 'future'],
    ['straczek', 2, 'future'],
  ]);
  assert.equal(s.gifts[0].date, s.today);
  assert.equal(s.refreshAt, nextRefresh(s.now));
});

test('prezent: raz, tylko dziś, nagroda trafia na konto', async () => {
  await db.exec('delete from daily_gifts');
  await gift('2026-12-01', 'swietliki', 10);
  await gift('2026-12-02', 'swietliki', 300);
  await gift('2026-12-03', 'straczek', 2);
  await clock('2026-12-02T16:32:00+01:00');
  const { balance } = await shop();

  await assert.rejects(claim('2026-12-01'), /gift_not_today/);
  await assert.rejects(claim('2026-12-03'), /gift_not_today/);
  const r = await claim('2026-12-02');
  assert.equal(r.balance, balance + 300);
  await assert.rejects(claim('2026-12-02'), /gift_claimed/);
  assert.equal((await shop()).balance, balance + 300);
  assert.equal(await state('2026-12-01'), 'missed');
  assert.equal(await state('2026-12-02'), 'claimed');
  assert.equal((await shop(OLEK)).gifts[1].state, 'today', 'drugi gracz ma swój');
});

test('dzień zmienia się o północy w Polsce (nie w UTC)', async () => {
  await clock('2026-12-02T22:59:59Z');
  assert.equal((await shop()).today, '2026-12-02');
  await assert.rejects(claim('2026-12-03'), /gift_not_today/);
  await clock('2026-12-02T23:00:00Z');
  assert.equal(await state('2026-12-03'), 'today');
  assert.equal((await claim('2026-12-03')).crates[P], 2);
  await clock('2026-12-04T12:00:00+01:00');
  await assert.rejects(claim('2026-12-04'), /gift_missing/);
  await clock('2026-12-05T12:00:00+01:00');
  assert.equal(await state('2026-12-02'), undefined, 'widać tylko 2 dni wstecz');
});

test('odświeżenie o 18:00 — baza i aplikacja liczą tak samo', async () => {
  for (const t of ['2026-12-02T17:59:59+01:00', '2026-12-02T18:00:00+01:00', '2026-12-02T23:30:00+01:00', '2026-10-24T18:00:00+02:00', '2027-03-28T01:00:00+01:00']) {
    await clock(t);
    assert.equal((await shop()).refreshAt, nextRefresh(Date.parse(t)), t);
  }
});

test('skrzynki: kupno dodaje do zapasu, otwarcie go zużywa', async () => {
  await db.query('update profiles set swietliki = 200 where id = $1', [ADA]);
  await db.exec('delete from user_crates');
  await assert.rejects(open(), /no_crates/);

  assert.deepEqual(await buy(), { crates: { [P]: 1, złoty_strąk: 0 }, balance: 50 });
  await assert.rejects(buy(), /not_enough_swietliki/);
  await assert.rejects(buy('coś'), /crate_not_found/);

  const id = '00000000-0000-4000-8000-00000000ffff';
  const r = await open(id);
  assert.equal(r.crates[P], 0);
  assert.equal(r.balance, 50 + r.refund);
  assert.deepEqual(await open(id), r, 'ponowienie = ten sam wynik');
  await assert.rejects(open(), /no_crates/);

  await db.query("insert into user_crates values ($1, 'złoty_strąk', 1)", [ADA]);
  assert.equal((await open(undefined, 'złoty_strąk')).crates.złoty_strąk, 0);
});

test('klient nie zapisze niczego z pominięciem funkcji', async () => {
  for (const q of [
    `insert into gift_claims (user_id, date) values ('${ADA}', '2026-12-09')`,
    `delete from gift_claims`,
    `update user_crates set count = 99`,
    `insert into daily_gifts (date, rewards) values ('2026-12-09', '[]')`,
    `insert into admins values ('${ADA}')`,
    `select * from admins`,
    `select _grant_rewards('${ADA}', '[]')`,
    `select _add_crates('${ADA}', '${P}', 5)`,
  ])
    await assert.rejects(as(ADA, q), /permission denied/, q);
  assert.equal((await db.query('select * from gift_claims')).rows.length, 2);
  assert.equal(await as(OLEK, 'select count(*)::int r from gift_claims'), 0, 'cudzych nie widać');
});

test('panel admina: tylko admin, tylko dziś i później', async () => {
  const set = (date: string, rewards: unknown, u = ADA) => as(u, 'select admin_set_gift($1, $2) r', [date, rewards && JSON.stringify(rewards)]);
  const ok = [{ type: 'zloty_strak', amount: 1 }];
  await clock('2026-12-10T12:00:00+01:00');
  await assert.rejects(set('2026-12-11', ok), /not_admin/);
  await assert.rejects(as(ADA, 'select admin_gifts() r'), /not_admin/);

  await db.query('insert into admins values ($1)', [ADA]);
  assert.equal((await shop()).admin, true);
  assert.equal((await shop(OLEK)).admin, false);
  const list = await set('2026-12-11', ok);
  assert.equal(list.length, 14);
  assert.deepEqual(list[1], { date: '2026-12-11', rewards: ok });
  assert.equal((await set('2026-12-11', null))[1].rewards, null);
  await assert.rejects(set('2026-12-09', ok), /gift_past/);
  for (const bad of [[], [{ type: 'auto', amount: 1 }], [{ type: 'straczek', amount: 0 }], [{ type: 'straczek', amount: 51 }], [{ type: 'swietliki', amount: 1.5 }], [{ type: 'swietliki', amount: '5' }], [5], { type: 'straczek' }])
    await assert.rejects(set('2026-12-11', bad), /bad_gift/, JSON.stringify(bad));
});
