-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — Sklep: kalendarz prezentów, zapas skrzynek, panel admina.
-- Uruchom w Supabase → SQL Editor (całość naraz). Można uruchomić ponownie.
-- Ponowne 0008 albo 0010 cofa część zmian → uruchom potem ten plik.
-- Zapisy robią wyłącznie funkcje poniżej; klient tabele tylko czyta.
-- ═══════════════════════════════════════════════════════════════════

-- ── Tabele ─────────────────────────────────────────────────────────
create table if not exists public.daily_gifts (
  date       date primary key,
  rewards    jsonb not null check (jsonb_typeof(rewards) = 'array'),
  created_at timestamptz not null default now()
);
create table if not exists public.gift_claims (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  date       date not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, date)
);
create table if not exists public.user_crates (
  user_id uuid not null references public.profiles (id) on delete cascade,
  crate   text not null,
  count   integer not null default 0 check (count >= 0),
  primary key (user_id, crate)
);
-- Kto może ustawiać prezenty. Bez dostępu dla klienta; wpisy dodaje się tylko w SQL Editor.
create table if not exists public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

alter table public.daily_gifts enable row level security;
alter table public.gift_claims enable row level security;
alter table public.user_crates enable row level security;
alter table public.admins      enable row level security;

drop policy if exists "prezenty widzą wszyscy" on public.daily_gifts;
create policy "prezenty widzą wszyscy" on public.daily_gifts for select to authenticated using (true);
drop policy if exists "własne odebrane prezenty" on public.gift_claims;
create policy "własne odebrane prezenty" on public.gift_claims for select to authenticated using (user_id = auth.uid());
drop policy if exists "własne skrzynki" on public.user_crates;
create policy "własne skrzynki" on public.user_crates for select to authenticated using (user_id = auth.uid());

revoke all on public.daily_gifts, public.gift_claims, public.user_crates, public.admins from anon, authenticated;
grant select on public.daily_gifts, public.gift_claims, public.user_crates to authenticated;

-- ── Złoty Strąk wraca (0010 go wycofało); ta sama pula przedmiotów, lepsze szanse ──
insert into public.crates (id, price, common, rare, epic, legendary) values
  ('złoty_strąk', 450, 30, 45, 20, 5)
on conflict (id) do update set
  price = excluded.price, common = excluded.common, rare = excluded.rare,
  epic = excluded.epic, legendary = excluded.legendary;
update public.items set crates = crates || array['złoty_strąk']
where 'strączek' = any (crates) and not 'złoty_strąk' = any (crates);

-- ── Zegar sklepu (osobna funkcja, żeby testy mogły go podmienić) ───
create or replace function public._shop_now()
returns timestamptz language sql stable set search_path = public
as $$ select now() $$;

create or replace function public._shop_today()
returns date language sql stable set search_path = public
as $$ select (_shop_now() at time zone 'Europe/Warsaw')::date $$;

-- Najbliższa 18:00 w Polsce (dobrze także w dni zmiany czasu).
create or replace function public._shop_refresh_at()
returns timestamptz language sql stable set search_path = public
as $$
  select ((l::date + case when l::time >= time '18:00' then 1 else 0 end) + time '18:00') at time zone 'Europe/Warsaw'
  from (select _shop_now() at time zone 'Europe/Warsaw' as l) x
$$;

-- ── Pomocnicze ─────────────────────────────────────────────────────
create or replace function public._user_crates(p_user uuid)
returns jsonb language sql stable set search_path = public
as $$
  select coalesce(jsonb_object_agg(c.id, coalesce(u.count, 0)), '{}'::jsonb)
  from crates c left join user_crates u on u.crate = c.id and u.user_id = p_user
$$;

create or replace function public._is_admin(p_user uuid)
returns boolean language sql stable set search_path = public
as $$ select exists (select 1 from admins where user_id = p_user) $$;

create or replace function public._add_crates(p_user uuid, p_crate text, p_n integer)
returns void language sql volatile set search_path = public
as $$
  insert into user_crates (user_id, crate, count) values (p_user, p_crate, p_n)
  on conflict (user_id, crate) do update set count = user_crates.count + excluded.count
$$;

-- Przyznaje nagrody. Nowy typ (np. konkretny przedmiot) = nowa gałąź tutaj i w _valid_rewards.
create or replace function public._grant_rewards(p_user uuid, p_rewards jsonb)
returns void language plpgsql volatile set search_path = public
as $$
declare
  r jsonb;
  n integer;
begin
  for r in select * from jsonb_array_elements(p_rewards) loop
    n := (r ->> 'amount')::integer;
    case r ->> 'type'
      when 'swietliki'   then update profiles set swietliki = swietliki + n where id = p_user;
      when 'straczek'    then perform _add_crates(p_user, 'strączek', n);
      when 'zloty_strak' then perform _add_crates(p_user, 'złoty_strąk', n);
      else raise exception 'bad_gift' using errcode = 'P0001';
    end case;
  end loop;
end;
$$;

create or replace function public._valid_rewards(p_rewards jsonb)
returns boolean language plpgsql immutable set search_path = public
as $$
declare
  r jsonb;
begin
  if p_rewards is null or jsonb_typeof(p_rewards) <> 'array' or jsonb_array_length(p_rewards) not between 1 and 3 then
    return false;
  end if;
  for r in select * from jsonb_array_elements(p_rewards) loop
    if jsonb_typeof(r) <> 'object' or jsonb_typeof(r -> 'amount') is distinct from 'number'
      or (r ->> 'amount') !~ '^[0-9]{1,5}$' then return false; end if;
    if (r ->> 'type') is null or (r ->> 'type') not in ('swietliki', 'straczek', 'zloty_strak') then return false; end if;
    if (r ->> 'amount')::integer not between 1 and (case when r ->> 'type' = 'swietliki' then 10000 else 50 end) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

-- ── Sklep ──────────────────────────────────────────────────────────
-- `offers`: dziś same skrzynki. Dzienne promocje = kolejne elementy z innym `type`.
create or replace function public.shop_get()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_today date := _shop_today();
  v_coins integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select swietliki into v_coins from profiles where id = v_uid;
  if not found then raise exception 'profile_not_found' using errcode = 'P0001'; end if;

  return jsonb_build_object(
    'now', floor(extract(epoch from _shop_now()) * 1000)::bigint,
    'today', v_today,
    'refreshAt', floor(extract(epoch from _shop_refresh_at()) * 1000)::bigint,
    'gifts', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'date', g.date,
        'rewards', g.rewards,
        'state', case
          when c.user_id is not null then 'claimed'
          when g.date = v_today then 'today'
          when g.date < v_today then 'missed'
          else 'future' end
      ) order by g.date), '[]'::jsonb)
      from daily_gifts g left join gift_claims c on c.date = g.date and c.user_id = v_uid
      where g.date >= v_today - 2
    ),
    'offers', (
      select coalesce(jsonb_agg(jsonb_build_object('type', 'crate', 'id', id, 'price', price) order by price), '[]'::jsonb)
      from crates
    ),
    'crates', _user_crates(v_uid),
    'balance', v_coins,
    'admin', _is_admin(v_uid)
  );
end;
$$;

-- Odbierz dzisiejszy prezent. p_date = dzień, który gracz widzi na ekranie; liczy się data bazy.
create or replace function public.gift_claim(p_date date)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_rewards jsonb;
  v_coins   integer;
  v_new     integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform 1 from profiles where id = v_uid for update;
  if not found then raise exception 'profile_not_found' using errcode = 'P0001'; end if;

  if p_date is distinct from _shop_today() then raise exception 'gift_not_today' using errcode = 'P0001'; end if;
  select rewards into v_rewards from daily_gifts where date = p_date;
  if not found then raise exception 'gift_missing' using errcode = 'P0001'; end if;

  insert into gift_claims (user_id, date) values (v_uid, p_date) on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then raise exception 'gift_claimed' using errcode = 'P0001'; end if;

  perform _grant_rewards(v_uid, v_rewards);
  select swietliki into v_coins from profiles where id = v_uid;
  return jsonb_build_object('rewards', v_rewards, 'balance', v_coins, 'crates', _user_crates(v_uid));
end;
$$;

-- Kup skrzynkę do zapasu (nie otwiera jej).
create or replace function public.crate_buy(p_crate text)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_price integer;
  v_coins integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select swietliki into v_coins from profiles where id = v_uid for update;
  if not found then raise exception 'profile_not_found' using errcode = 'P0001'; end if;
  select price into v_price from crates where id = p_crate;
  if not found then raise exception 'crate_not_found' using errcode = 'P0001'; end if;
  if v_coins < v_price then raise exception 'not_enough_swietliki' using errcode = 'P0001'; end if;

  update profiles set swietliki = swietliki - v_price where id = v_uid returning swietliki into v_coins;
  perform _add_crates(v_uid, p_crate, 1);
  return jsonb_build_object('crates', _user_crates(v_uid), 'balance', v_coins);
end;
$$;

-- Otwórz skrzynkę z zapasu (nie pobiera już Świetlików). p_open = klucz klienta: ponowienie
-- tego samego żądania zwraca ten sam wynik i nie zużywa drugiej skrzynki.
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

  -- blokada profilu: równoległe otwarcia idą po kolei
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
      'balance', v_me.swietliki, 'pityCounter', v_me.pity_counter, 'crates', _user_crates(v_uid));
  end if;

  select * into v_crate from crates where id = p_crate;
  if not found then raise exception 'crate_not_found' using errcode = 'P0001'; end if;
  if (select count(*) from crate_opens where user_id = v_uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'crates_too_fast' using errcode = 'P0001';
  end if;

  update user_crates set count = count - 1 where user_id = v_uid and crate = p_crate and count > 0;
  get diagnostics v_new = row_count;
  if v_new = 0 then raise exception 'no_crates' using errcode = 'P0001'; end if;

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
  values (p_open, v_uid, p_crate, v_item, v_new = 0, 0, v_refund, v_pity);

  update profiles
  set swietliki = swietliki + v_refund,
      pity_counter = case when v_rarity in ('epic', 'legendary') then 0 else pity_counter + 1 end
  where id = v_uid
  returning * into v_me;

  return jsonb_build_object(
    'crate', p_crate, 'itemId', v_item, 'duplicate', v_new = 0,
    'refund', v_refund, 'pity', v_pity,
    'balance', v_me.swietliki, 'pityCounter', v_me.pity_counter, 'crates', _user_crates(v_uid));
end;
$$;

-- ── Panel admina ───────────────────────────────────────────────────
-- Dziś i 13 następnych dni; rewards = null, gdy nic nie ustawiono.
create or replace function public.admin_gifts()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not _is_admin(auth.uid()) then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return (
    select jsonb_agg(jsonb_build_object('date', d.day, 'rewards', g.rewards) order by d.day)
    from (select _shop_today() + i as day from generate_series(0, 13) i) d
    left join daily_gifts g on g.date = d.day
  );
end;
$$;

-- Ustaw prezent na dzień (p_rewards = null → usuń).
create or replace function public.admin_set_gift(p_date date, p_rewards jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not _is_admin(auth.uid()) then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if p_date is null or p_date < _shop_today() then raise exception 'gift_past' using errcode = 'P0001'; end if;
  if p_date > _shop_today() + 60 then raise exception 'bad_gift' using errcode = 'P0001'; end if;
  if p_rewards is null or jsonb_typeof(p_rewards) = 'null' then
    delete from daily_gifts where date = p_date;
  elsif not _valid_rewards(p_rewards) then
    raise exception 'bad_gift' using errcode = 'P0001';
  else
    insert into daily_gifts (date, rewards) values (p_date, p_rewards)
    on conflict (date) do update set rewards = excluded.rewards;
  end if;
  return admin_gifts();
end;
$$;

-- ── Uprawnienia ────────────────────────────────────────────────────
revoke all on function
  public._shop_now(), public._shop_today(), public._shop_refresh_at(), public._user_crates(uuid), public._is_admin(uuid),
  public._add_crates(uuid, text, integer), public._grant_rewards(uuid, jsonb), public._valid_rewards(jsonb),
  public.shop_get(), public.gift_claim(date), public.crate_buy(text), public.open_crate(text, uuid),
  public.admin_gifts(), public.admin_set_gift(date, jsonb)
from public, anon, authenticated;
grant execute on function
  public.shop_get(), public.gift_claim(date), public.crate_buy(text), public.open_crate(text, uuid),
  public.admin_gifts(), public.admin_set_gift(date, jsonb)
to authenticated;

-- ── Dane startowe: dziś, jutro, pojutrze (tylko gdy kalendarz jest pusty) ──
insert into public.daily_gifts (date, rewards)
select public._shop_today() + x.i, x.r::jsonb
from (values
  (0, '[{"type":"swietliki","amount":300}]'),
  (1, '[{"type":"straczek","amount":1}]'),
  (2, '[{"type":"straczek","amount":2}]')
) as x(i, r)
where not exists (select 1 from public.daily_gifts);

select date, rewards from public.daily_gifts order by date;
