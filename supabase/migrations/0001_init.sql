-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — schemat bazy (etap 4)
-- Uruchom w Supabase → SQL Editor, potem supabase/seed_items.sql.
--
-- Zasada: klient ma WYŁĄCZNIE odczyt (RLS bez polityk insert/update/delete).
-- Zapisy robi serwer gry kluczem service_role albo funkcje SECURITY DEFINER
-- o wąskim, sprawdzonym zakresie (np. create_profile).
-- ═══════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── Typy ─────────────────────────────────────────────────────────────
create type public.item_slot as enum ('skin', 'emote', 'head', 'face', 'hand', 'neck', 'back');
create type public.item_rarity as enum ('common', 'rare', 'epic', 'legendary');
create type public.connection_status as enum ('pending', 'accepted');

-- ── Profile ──────────────────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  nick         text not null
               check (nick ~ '^[A-Za-z0-9_ĄĆĘŁŃÓŚŹŻąćęłńóśźż]{3,16}$'),
  tag          text not null check (tag ~ '^[0-9]{4}$'),
  swietliki    integer not null default 0 check (swietliki >= 0),
  pity_counter integer not null default 0 check (pity_counter >= 0),
  created_at   timestamptz not null default now()
);
-- nick + tag jednoznacznie identyfikują gracza (Kuba#4821), bez względu na wielkość liter
create unique index profiles_nick_tag_key on public.profiles (lower(nick), tag);

-- ── Połączenia (znajomi) ─────────────────────────────────────────────
create table public.connections (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       public.connection_status not null default 'pending',
  created_at   timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
create index connections_addressee_idx on public.connections (addressee_id);

-- ── Przedmioty ───────────────────────────────────────────────────────
-- Seed z /shared/src/items.ts → supabase/seed_items.sql (npm run db:items)
create table public.items (
  id     text primary key,
  name   text not null,
  slot   public.item_slot not null,
  rarity public.item_rarity not null,
  crates text[] not null default '{}'
);

create table public.inventory (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  item_id     text not null references public.items (id),
  obtained_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table public.equipped (
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot    public.item_slot not null,
  item_id text not null,
  primary key (user_id, slot),
  -- można założyć tylko to, co się posiada
  foreign key (user_id, item_id) references public.inventory (user_id, item_id) on delete cascade
);

-- ── Bitwy ────────────────────────────────────────────────────────────
create table public.battles (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  finished_at timestamptz
);

create table public.battle_players (
  battle_id       uuid not null references public.battles (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  place           smallint check (place between 1 and 5),
  points          smallint not null default 0,
  currency_earned integer not null default 0,
  primary key (battle_id, user_id)
);
create index battle_players_user_idx on public.battle_players (user_id);

-- ── Skrzynki ─────────────────────────────────────────────────────────
create table public.crate_opens (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  crate         text not null check (crate in ('strączek', 'złoty_strąk')),
  item_id       text not null references public.items (id),
  was_duplicate boolean not null,
  created_at    timestamptz not null default now()
);
create index crate_opens_user_idx on public.crate_opens (user_id, created_at desc);

-- ═══════════════════════════════════════════════════════════════════
-- Row Level Security — tylko odczyt dla klienta
-- ═══════════════════════════════════════════════════════════════════
alter table public.profiles       enable row level security;
alter table public.connections    enable row level security;
alter table public.items          enable row level security;
alter table public.inventory      enable row level security;
alter table public.equipped       enable row level security;
alter table public.battles        enable row level security;
alter table public.battle_players enable row level security;
alter table public.crate_opens    enable row level security;

-- pomocnicza: czy zalogowany gracz brał udział w bitwie (security definer, żeby uniknąć
-- rekurencji polityk na battle_players)
create or replace function public.is_battle_member(p_battle uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from battle_players where battle_id = p_battle and user_id = auth.uid());
$$;

create policy "profile czyta każdy zalogowany" on public.profiles
  for select to authenticated using (true);

create policy "połączenia widzą ich strony" on public.connections
  for select to authenticated using (auth.uid() in (requester_id, addressee_id));

create policy "katalog przedmiotów jest publiczny" on public.items
  for select to anon, authenticated using (true);

create policy "własny ekwipunek" on public.inventory
  for select to authenticated using (user_id = auth.uid());

-- wygląd groszka widzą wszyscy (lista znajomych, karta gracza)
create policy "założone przedmioty są widoczne" on public.equipped
  for select to authenticated using (true);

create policy "własne bitwy" on public.battles
  for select to authenticated using (public.is_battle_member(id));

create policy "gracze z moich bitew" on public.battle_players
  for select to authenticated using (public.is_battle_member(battle_id));

create policy "własne otwarcia skrzynek" on public.crate_opens
  for select to authenticated using (user_id = auth.uid());

-- ═══════════════════════════════════════════════════════════════════
-- create_profile(nick) — jedyny zapis, jaki klient może zainicjować sam.
-- Losuje wolny tag, tworzy profil i daje zestaw startowy (spec 1.6):
-- skin „Klasyczny groszek”, miny Spokój i Radość, jedna losowa pospolita czapka.
-- ═══════════════════════════════════════════════════════════════════
create or replace function public.create_profile(p_nick text)
returns public.profiles
language plpgsql security definer set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_nick text := btrim(p_nick);
  v_tag  text;
  v_hat  text;
  v_row  profiles;
  i      int := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if exists (select 1 from profiles where id = v_uid) then
    raise exception 'profile_exists' using errcode = 'P0001';
  end if;
  if v_nick !~ '^[A-Za-z0-9_ĄĆĘŁŃÓŚŹŻąćęłńóśźż]{3,16}$' then
    raise exception 'invalid_nick' using errcode = 'P0001';
  end if;

  loop
    i := i + 1;
    v_tag := lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from profiles where lower(nick) = lower(v_nick) and tag = v_tag);
    if i >= 60 then
      raise exception 'nick_taken' using errcode = 'P0001';
    end if;
  end loop;

  insert into profiles (id, nick, tag) values (v_uid, v_nick, v_tag) returning * into v_row;

  select id into v_hat from items where id in ('hat_acorn', 'hat_leaf') order by random() limit 1;
  if v_hat is null then
    raise exception 'items_not_seeded' using errcode = 'P0001';
  end if;

  insert into inventory (user_id, item_id)
  values (v_uid, 'skin_classic'), (v_uid, 'emote_calm'), (v_uid, 'emote_happy'), (v_uid, v_hat);

  insert into equipped (user_id, slot, item_id)
  values (v_uid, 'skin', 'skin_classic'), (v_uid, 'emote', 'emote_calm'), (v_uid, 'head', v_hat);

  return v_row;
end;
$$;

revoke all on function public.create_profile(text) from public, anon;
grant execute on function public.create_profile(text) to authenticated;
revoke all on function public.is_battle_member(uuid) from public, anon;
grant execute on function public.is_battle_member(uuid) to authenticated;
