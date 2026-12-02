-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — Skrzynki (etap 12). Uruchom w Supabase → SQL Editor.
-- Można uruchomić ponownie bez szkody.
--
-- Cena, szanse, losowanie, duplikaty i pity — wyłącznie tutaj. Klient podaje
-- tylko, którą skrzynkę otwiera. Wynik jest zapisany, zanim ruszy animacja.
-- ═══════════════════════════════════════════════════════════════════

-- Cennik i szanse w % (spec 1.7) — te same liczby co shared/src/crates.ts
create table if not exists public.crates (
  id        text primary key,
  price     integer not null check (price > 0),
  common    smallint not null check (common >= 0),
  rare      smallint not null check (rare >= 0),
  epic      smallint not null check (epic >= 0),
  legendary smallint not null check (legendary >= 0),
  check (common + rare + epic + legendary = 100)
);
alter table public.crates enable row level security;
drop policy if exists "cennik skrzynek jest jawny" on public.crates;
create policy "cennik skrzynek jest jawny" on public.crates for select to authenticated using (true);
grant select on public.crates to authenticated;

insert into public.crates (id, price, common, rare, epic, legendary) values
  ('strączek',    150, 65, 27,  7, 1),
  ('złoty_strąk', 450, 30, 45, 20, 5)
on conflict (id) do update set
  price = excluded.price, common = excluded.common, rare = excluded.rare,
  epic = excluded.epic, legendary = excluded.legendary;

alter table public.crate_opens
  add column if not exists price  integer not null default 0,
  add column if not exists refund integer not null default 0,
  add column if not exists pity   boolean not null default false;

-- Losowa liczba 0..n-1 z kryptograficznego generatora. gen_random_uuid() bierze bity
-- z pg_strong_random; pierwsze 32 bity UUID v4 są w całości losowe. Odrzucanie końcówki
-- zakresu = każda liczba równie prawdopodobna.
create or replace function public._crypto_int(p_n integer)
returns integer
language plpgsql volatile set search_path = public
as $$
declare
  v bigint;
  v_max bigint := (4294967296 / p_n) * p_n;
begin
  loop
    v := ('x' || lpad(substr(gen_random_uuid()::text, 1, 8), 16, '0'))::bit(64)::bigint;
    exit when v < v_max;
  end loop;
  return (v % p_n)::integer;
end;
$$;

-- Kup i otwórz skrzynkę. p_open = klucz wymyślony przez klienta: ponowienie tego samego
-- żądania (zerwane połączenie) zwraca ten sam wynik i nie pobiera opłaty drugi raz.
create or replace function public.open_crate(p_crate text, p_open uuid)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_me      profiles;
  v_crate   crates;
  v_old     crate_opens;
  v_roll    integer;
  v_rarity  item_rarity;
  v_pity    boolean := false;
  v_pool    text[];
  v_item    text;
  v_new     integer;
  v_refund  integer := 0;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_open is null then raise exception 'bad_request' using errcode = 'P0001'; end if;

  -- blokada profilu: równoległe otwarcia idą po kolei, saldo nie zejdzie poniżej zera
  select * into v_me from profiles where id = v_uid for update;
  if not found then raise exception 'profile_not_found' using errcode = 'P0001'; end if;

  select * into v_old from crate_opens where id = p_open;
  if found then
    if v_old.user_id <> v_uid or v_old.crate <> p_crate then
      raise exception 'bad_request' using errcode = 'P0001';
    end if;
    return jsonb_build_object(
      'crate', v_old.crate, 'itemId', v_old.item_id, 'duplicate', v_old.was_duplicate,
      'refund', v_old.refund, 'pity', v_old.pity,
      'balance', v_me.swietliki, 'pityCounter', v_me.pity_counter);
  end if;

  select * into v_crate from crates where id = p_crate;
  if not found then raise exception 'crate_not_found' using errcode = 'P0001'; end if;
  if (select count(*) from crate_opens where user_id = v_uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'crates_too_fast' using errcode = 'P0001';
  end if;
  if v_me.swietliki < v_crate.price then raise exception 'not_enough_swietliki' using errcode = 'P0001'; end if;

  v_roll := _crypto_int(100);
  v_rarity := case
    when v_roll < v_crate.legendary then 'legendary'
    when v_roll < v_crate.legendary + v_crate.epic then 'epic'
    when v_roll < v_crate.legendary + v_crate.epic + v_crate.rare then 'rare'
    else 'common'
  end::item_rarity;

  -- pity: po 20 skrzynkach bez epickiego+ następna daje co najmniej epicki
  if v_me.pity_counter >= 20 and v_rarity in ('common', 'rare') then
    v_rarity := 'epic';
    v_pity := true;
  end if;

  select array_agg(id order by id) into v_pool from items where rarity = v_rarity and p_crate = any (crates);
  if v_pool is null then raise exception 'items_not_seeded' using errcode = 'P0001'; end if;
  v_item := v_pool[1 + _crypto_int(cardinality(v_pool))];

  insert into inventory (user_id, item_id) values (v_uid, v_item) on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then
    v_refund := case v_rarity when 'common' then 30 when 'rare' then 80 when 'epic' then 200 else 600 end;
  end if;

  insert into crate_opens (id, user_id, crate, item_id, was_duplicate, price, refund, pity)
  values (p_open, v_uid, p_crate, v_item, v_new = 0, v_crate.price, v_refund, v_pity);

  update profiles
  set swietliki = swietliki - v_crate.price + v_refund,
      pity_counter = case when v_rarity in ('epic', 'legendary') then 0 else pity_counter + 1 end
  where id = v_uid
  returning * into v_me;

  return jsonb_build_object(
    'crate', p_crate, 'itemId', v_item, 'duplicate', v_new = 0,
    'refund', v_refund, 'pity', v_pity,
    'balance', v_me.swietliki, 'pityCounter', v_me.pity_counter);
end;
$$;

revoke all on function public._crypto_int(integer), public.open_crate(text, uuid) from public, anon, authenticated;
grant execute on function public.open_crate(text, uuid) to authenticated;
