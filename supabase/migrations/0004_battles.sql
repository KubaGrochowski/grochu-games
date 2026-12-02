-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — bitwy: zaproszenia + synchronizacja rund, etap 7
--
-- „Sędzią” jest baza: losuje minigrę i seed, wyznacza czasy (now()),
-- przyjmuje i sprawdza wyniki, liczy punkty. Klient nadal NIE pisze do
-- tabel — tylko przez funkcje SECURITY DEFINER poniżej.
--
-- Baza nie ma własnego zegara, więc rundy „pcha” battle_tick(): każdy
-- gracz woła ją w chwilach granicznych (koniec zaproszenia, koniec rundy).
-- Funkcja jest idempotentna i blokuje wiersz bitwy (FOR UPDATE), więc
-- kilka równoczesnych wywołań nic nie psuje, a o tym, CZY czas minął,
-- decyduje wyłącznie now() w bazie.
--
-- Oś rundy (ms od spin_at):  0 ruletka · 3000 instrukcja · 6000 odliczanie
--                            9000 start gry · +czas gry +3000 zapas = koniec
-- Po podliczeniu: 5 s wyników, potem ruletka następnej rundy.
-- ═══════════════════════════════════════════════════════════════════

-- ── Katalog minigier (zakresy wyników do walidacji) ────────────────
create table if not exists public.minigames (
  id          text primary key,
  name        text not null,
  direction   text not null check (direction in ('higher', 'lower')),
  score_min   integer not null,
  score_max   integer not null,
  duration_ms integer not null check (duration_ms between 5000 and 60000),
  enabled     boolean not null default false
);
alter table public.minigames enable row level security;
drop policy if exists "minigry czyta każdy" on public.minigames;
create policy "minigry czyta każdy" on public.minigames for select to authenticated using (true);
grant select on public.minigames to authenticated;
grant all on public.minigames to service_role;

-- te same wartości co shared/src/games.ts; `enabled` = minigra gotowa w kliencie
insert into public.minigames (id, name, direction, score_min, score_max, duration_ms, enabled) values
  ('refleks',  'Refleks',  'lower',  90, 1000, 20000, true),
  ('celownik', 'Celownik', 'higher',  0,  120, 20000, false),
  ('simon',    'Simon',    'higher',  0,   40, 30000, false),
  ('matma',    'Matma',    'higher',  0,   80, 30000, false),
  ('ile',      'Ile ich?', 'lower',   0,  300, 30000, false),
  ('stroop',   'Stroop',   'higher',  0,   80, 30000, false),
  ('literki',  'Literki',  'higher',  0,  200, 30000, false),
  ('klikacz',  'Klikacz',  'higher',  0,  200, 10000, false)
on conflict (id) do update set
  name = excluded.name, direction = excluded.direction, score_min = excluded.score_min,
  score_max = excluded.score_max, duration_ms = excluded.duration_ms, enabled = excluded.enabled;

-- ── Bitwy: stan i zaproszenia ──────────────────────────────────────
alter table public.battles
  add column if not exists host_id    uuid references public.profiles (id) on delete set null,
  add column if not exists status     text not null default 'inviting',
  add column if not exists expires_at timestamptz,
  add column if not exists round      smallint not null default 0,
  add column if not exists updated_at timestamptz not null default now();
do $$ begin
  alter table public.battles add constraint battles_status_check
    check (status in ('inviting', 'playing', 'finished', 'cancelled'));
exception when duplicate_object then null; end $$;
create index if not exists battles_active_idx on public.battles (status, updated_at);

alter table public.battle_players
  add column if not exists status       text not null default 'invited',
  add column if not exists responded_at timestamptz;
do $$ begin
  alter table public.battle_players add constraint battle_players_status_check
    check (status in ('invited', 'accepted', 'declined', 'left'));
exception when duplicate_object then null; end $$;

-- ── Rundy i wyniki ─────────────────────────────────────────────────
create table if not exists public.battle_rounds (
  battle_id    uuid not null references public.battles (id) on delete cascade,
  round        smallint not null check (round between 1 and 5),
  game_id      text not null references public.minigames (id),
  seed         bigint not null,
  spin_at      timestamptz not null,
  start_at     timestamptz not null,
  end_at       timestamptz not null,
  finalized_at timestamptz,
  primary key (battle_id, round)
);

create table if not exists public.round_scores (
  battle_id    uuid not null,
  round        smallint not null,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  score        integer,            -- null = brak wyniku (ostatnie miejsce, 0 pkt)
  submitted_at timestamptz,
  place        smallint,
  points       smallint not null default 0,
  primary key (battle_id, round, user_id),
  foreign key (battle_id, round) references public.battle_rounds (battle_id, round) on delete cascade
);

alter table public.battle_rounds enable row level security;
alter table public.round_scores  enable row level security;
drop policy if exists "rundy moich bitew" on public.battle_rounds;
create policy "rundy moich bitew" on public.battle_rounds
  for select to authenticated using (public.is_battle_member(battle_id));
drop policy if exists "wyniki moich bitew" on public.round_scores;
create policy "wyniki moich bitew" on public.round_scores
  for select to authenticated using (public.is_battle_member(battle_id));

grant select on public.battle_rounds, public.round_scores to authenticated;
grant all on public.battle_rounds, public.round_scores to service_role;

-- ═══════════════════════════════════════════════════════════════════
-- Pomocnicze (niedostępne dla klienta)
-- ═══════════════════════════════════════════════════════════════════

create or replace function public._ms(t timestamptz)
returns bigint
language sql immutable
as $$ select (extract(epoch from t) * 1000)::bigint $$;

-- Nowa runda: minigra bez powtórek w meczu (gdy pula się skończy — z powtórką) + seed.
create or replace function public._new_round(p_battle uuid, p_round smallint, p_spin timestamptz)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_game text;
  v_dur  integer;
begin
  select m.id, m.duration_ms into v_game, v_dur
  from minigames m
  where m.enabled
    and m.id not in (select r.game_id from battle_rounds r where r.battle_id = p_battle)
  order by random() limit 1;

  if v_game is null then
    select m.id, m.duration_ms into v_game, v_dur
    from minigames m where m.enabled order by random() limit 1;
  end if;
  if v_game is null then raise exception 'no_games_enabled' using errcode = 'P0001'; end if;

  insert into battle_rounds (battle_id, round, game_id, seed, spin_at, start_at, end_at)
  values (
    p_battle, p_round, v_game,
    floor(random() * 4294967296)::bigint,
    p_spin,
    p_spin + interval '9 seconds',
    p_spin + interval '9 seconds' + make_interval(secs => (v_dur + 3000) / 1000.0)
  );
  update battles set round = p_round, updated_at = now() where id = p_battle;
end;
$$;

-- Koniec bitwy: miejsca wg sumy punktów (remis = to samo miejsce).
create or replace function public._finish_battle(p_battle uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update battle_players bp set place = x.place
  from (
    select user_id, rank() over (order by points desc)::smallint as place
    from battle_players
    where battle_id = p_battle and status in ('accepted', 'left')
  ) x
  where bp.battle_id = p_battle and bp.user_id = x.user_id;

  update battles set status = 'finished', finished_at = now(), updated_at = now() where id = p_battle;
end;
$$;

-- Podliczenie rundy: 10/6/4/2/1, remis = to samo miejsce i punkty, brak wyniku = ostatni, 0 pkt.
create or replace function public._finalize_round(p_battle uuid, p_round smallint)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_dir     text;
  v_scored  integer;
  v_active  integer;
  v_points  smallint[] := array[10, 6, 4, 2, 1]::smallint[];
begin
  select m.direction into v_dir
  from battle_rounds r join minigames m on m.id = r.game_id
  where r.battle_id = p_battle and r.round = p_round;

  -- brakujący gracze (także ci, którzy wyszli) dostają pusty wynik
  insert into round_scores (battle_id, round, user_id, score)
  select p_battle, p_round, bp.user_id, null
  from battle_players bp
  where bp.battle_id = p_battle and bp.status in ('accepted', 'left')
  on conflict do nothing;

  select count(*) into v_scored
  from round_scores where battle_id = p_battle and round = p_round and score is not null;

  update round_scores s set place = x.place, points = coalesce(v_points[x.place], 0)
  from (
    select user_id,
           rank() over (order by case when v_dir = 'lower' then score else -score end)::smallint as place
    from round_scores
    where battle_id = p_battle and round = p_round and score is not null
  ) x
  where s.battle_id = p_battle and s.round = p_round and s.user_id = x.user_id;

  update round_scores set place = (v_scored + 1)::smallint, points = 0
  where battle_id = p_battle and round = p_round and score is null;

  update battle_rounds set finalized_at = now() where battle_id = p_battle and round = p_round;

  update battle_players bp set points = coalesce((
    select sum(s.points) from round_scores s where s.battle_id = p_battle and s.user_id = bp.user_id
  ), 0)
  where bp.battle_id = p_battle;

  select count(*) into v_active
  from battle_players where battle_id = p_battle and status = 'accepted';

  if p_round >= 5 or v_active < 2 then
    perform _finish_battle(p_battle);
  else
    perform _new_round(p_battle, (p_round + 1)::smallint, now() + interval '5 seconds');
  end if;
end;
$$;

-- Serce sędziego: przesuwa bitwę dalej, jeśli minął czas albo wszyscy już odpowiedzieli.
create or replace function public._tick(p_battle uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  b battles%rowtype;
  r battle_rounds%rowtype;
begin
  select * into b from battles where id = p_battle for update;
  if not found then return; end if;

  if b.status = 'inviting' then
    if now() >= b.expires_at
       or not exists (select 1 from battle_players where battle_id = p_battle and status = 'invited') then
      update battle_players set status = 'declined', responded_at = now()
      where battle_id = p_battle and status = 'invited';

      if exists (select 1 from battle_players
                 where battle_id = p_battle and status = 'accepted' and user_id <> b.host_id) then
        update battles set status = 'playing', updated_at = now() where id = p_battle;
        perform _new_round(p_battle, 1::smallint, now() + interval '2.5 seconds');
      else
        update battles set status = 'cancelled', finished_at = now(), updated_at = now() where id = p_battle;
      end if;
    end if;

  elsif b.status = 'playing' then
    select * into r from battle_rounds where battle_id = p_battle and round = b.round;
    if found and r.finalized_at is null and (
         now() >= r.end_at
         or not exists (
           select 1 from battle_players bp
           where bp.battle_id = p_battle and bp.status = 'accepted'
             and not exists (select 1 from round_scores s
                             where s.battle_id = p_battle and s.round = b.round
                               and s.user_id = bp.user_id and s.score is not null)
         )) then
      perform _finalize_round(p_battle, b.round);
    end if;
  end if;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════
-- Dla klienta
-- ═══════════════════════════════════════════════════════════════════

-- Zegar bazy (ms) — klient liczy przesunięcie swojego zegara.
create or replace function public.server_now()
returns bigint
language sql volatile
as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

-- Cały stan bitwy jednym zapytaniem; czasy jako ms od epoki (zegar bazy).
create or replace function public.battle_state(p_battle uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v jsonb;
begin
  if not is_battle_member(p_battle) then
    raise exception 'battle_not_found' using errcode = 'P0001';
  end if;

  select jsonb_build_object(
    'id', b.id,
    'status', b.status,
    'hostId', b.host_id,
    'round', b.round,
    'expiresAt', _ms(b.expires_at),
    'now', _ms(clock_timestamp()),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'nick', p.nick, 'tag', p.tag, 'look', _look(p.id),
        'status', bp.status, 'points', bp.points, 'place', bp.place
      ) order by (bp.user_id = b.host_id) desc, bp.responded_at nulls last, p.nick), '[]'::jsonb)
      from battle_players bp join profiles p on p.id = bp.user_id
      where bp.battle_id = b.id
    ),
    'rounds', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'round', r.round, 'gameId', r.game_id, 'seed', r.seed,
        'spinAt', _ms(r.spin_at), 'startAt', _ms(r.start_at), 'endAt', _ms(r.end_at),
        'finalizedAt', _ms(r.finalized_at),
        'scores', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'userId', s.user_id, 'score', s.score, 'place', s.place, 'points', s.points
          ) order by s.place nulls last), '[]'::jsonb)
          from round_scores s where s.battle_id = r.battle_id and s.round = r.round
        )
      ) order by r.round), '[]'::jsonb)
      from battle_rounds r where r.battle_id = b.id
    )
  ) into v
  from battles b where b.id = p_battle;

  return v;
end;
$$;

-- Moja aktywna bitwa (zaproszenie czekające na mnie albo gra w toku).
create or replace function public.my_active_battle()
returns uuid
language sql stable security definer set search_path = public
as $$
  select b.id
  from battles b join battle_players bp on bp.battle_id = b.id
  where bp.user_id = auth.uid()
    and bp.status in ('invited', 'accepted')
    and b.status in ('inviting', 'playing')
    and b.updated_at > now() - interval '15 minutes'
  order by b.created_at desc
  limit 1;
$$;

-- Wyzwij 1–4 znajomych. Zaproszenie ważne 30 s.
create or replace function public.create_battle(p_invitees uuid[])
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_ids  uuid[];
  v_id   uuid;
  v_old  uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  select coalesce(array_agg(distinct x), '{}') into v_ids
  from unnest(p_invitees) x where x is not null and x <> v_uid;
  if cardinality(v_ids) < 1 or cardinality(v_ids) > 4 then
    raise exception 'bad_invitees' using errcode = 'P0001';
  end if;

  -- tylko znajomi
  if exists (
    select 1 from unnest(v_ids) x
    where not exists (
      select 1 from connections c
      where c.status = 'accepted'
        and ((c.requester_id = v_uid and c.addressee_id = x) or (c.requester_id = x and c.addressee_id = v_uid))
    )
  ) then
    raise exception 'not_friends' using errcode = 'P0001';
  end if;

  -- limit: 30 wyzwań na godzinę
  if (select count(*) from battles where host_id = v_uid and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  -- stare zaproszenie, które sam wysłałem, przepada; w trwającej grze nie można wyzywać
  for v_old in
    select b.id from battles b join battle_players bp on bp.battle_id = b.id
    where bp.user_id = v_uid and bp.status = 'accepted'
      and b.status in ('inviting', 'playing') and b.updated_at > now() - interval '15 minutes'
  loop
    perform _tick(v_old);
    if exists (select 1 from battles where id = v_old and status = 'playing') then
      raise exception 'already_in_battle' using errcode = 'P0001';
    end if;
    update battles set status = 'cancelled', finished_at = now(), updated_at = now()
    where id = v_old and status = 'inviting' and host_id = v_uid;
    update battle_players set status = 'declined', responded_at = now()
    where battle_id = v_old and user_id = v_uid and status = 'accepted'
      and exists (select 1 from battles where id = v_old and status = 'inviting');
  end loop;

  insert into battles (host_id, status, expires_at) values (v_uid, 'inviting', now() + interval '30 seconds')
  returning id into v_id;
  insert into battle_players (battle_id, user_id, status, responded_at) values (v_id, v_uid, 'accepted', now());
  insert into battle_players (battle_id, user_id, status) select v_id, x, 'invited' from unnest(v_ids) x;

  return battle_state(v_id);
end;
$$;

-- Odpowiedź na wyzwanie: przyjmij / nie teraz.
create or replace function public.respond_battle(p_battle uuid, p_accept boolean)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform _tick(p_battle);  -- może właśnie wygasło

  update battle_players bp set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now()
  from battles b
  where bp.battle_id = p_battle and bp.user_id = v_uid and bp.status = 'invited'
    and b.id = bp.battle_id and b.status = 'inviting' and now() < b.expires_at;
  if not found then raise exception 'invite_expired' using errcode = 'P0001'; end if;

  perform _tick(p_battle);
  return battle_state(p_battle);
end;
$$;

-- Gospodarz nie czeka do końca 30 s — startuje z tymi, którzy już przyjęli.
create or replace function public.start_battle_now(p_battle uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from battles where id = p_battle and host_id = auth.uid() and status = 'inviting') then
    raise exception 'battle_not_found' using errcode = 'P0001';
  end if;
  if not exists (select 1 from battle_players
                 where battle_id = p_battle and status = 'accepted' and user_id <> auth.uid()) then
    raise exception 'nobody_accepted' using errcode = 'P0001';
  end if;
  update battle_players set status = 'declined', responded_at = now()
  where battle_id = p_battle and status = 'invited';
  perform _tick(p_battle);
  return battle_state(p_battle);
end;
$$;

-- Wyjście: gospodarz w trakcie zaproszeń = anulowanie; w grze = „left” (dalej 0 pkt).
create or replace function public.leave_battle(p_battle uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  b battles%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into b from battles where id = p_battle for update;
  if not found or not is_battle_member(p_battle) then
    raise exception 'battle_not_found' using errcode = 'P0001';
  end if;

  if b.status = 'inviting' then
    if b.host_id = v_uid then
      update battles set status = 'cancelled', finished_at = now(), updated_at = now() where id = p_battle;
    else
      update battle_players set status = 'declined', responded_at = now()
      where battle_id = p_battle and user_id = v_uid and status in ('invited', 'accepted');
      update battles set updated_at = now() where id = p_battle;
    end if;
  elsif b.status = 'playing' then
    update battle_players set status = 'left', responded_at = now()
    where battle_id = p_battle and user_id = v_uid and status = 'accepted';
    update battles set updated_at = now() where id = p_battle;
    if (select count(*) from battle_players where battle_id = p_battle and status = 'accepted') < 2 then
      if exists (select 1 from battle_rounds where battle_id = p_battle and round = b.round and finalized_at is null) then
        perform _finalize_round(p_battle, b.round);  -- podliczy i zakończy (zostało < 2 graczy)
      else
        perform _finish_battle(p_battle);
      end if;
    end if;
  end if;

  perform _tick(p_battle);
  return battle_state(p_battle);
end;
$$;

-- Wynik rundy. Odrzuca: nie ta runda, przed startem, po czasie, spoza zakresu, drugi raz.
create or replace function public.submit_score(p_battle uuid, p_round smallint, p_score integer)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  b battles%rowtype;
  r battle_rounds%rowtype;
  m minigames%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into b from battles where id = p_battle for update;
  if not found or b.status <> 'playing' or b.round <> p_round then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if not exists (select 1 from battle_players where battle_id = p_battle and user_id = v_uid and status = 'accepted') then
    raise exception 'battle_not_found' using errcode = 'P0001';
  end if;

  select * into r from battle_rounds where battle_id = p_battle and round = p_round;
  select * into m from minigames where id = r.game_id;
  if r.finalized_at is not null or now() > r.end_at then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if now() < r.start_at then
    raise exception 'too_early' using errcode = 'P0001';
  end if;
  if p_score is null or p_score < m.score_min or p_score > m.score_max then
    raise exception 'score_out_of_range' using errcode = 'P0001';
  end if;

  insert into round_scores (battle_id, round, user_id, score, submitted_at)
  values (p_battle, p_round, v_uid, p_score, now());
  -- (drugi raz → naruszenie klucza głównego = błąd)

  perform _tick(p_battle);
  return battle_state(p_battle);
end;
$$;

-- Publiczne pchnięcie zegara bitwy (woła je każdy gracz w chwilach granicznych).
create or replace function public.battle_tick(p_battle uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if not is_battle_member(p_battle) then
    raise exception 'battle_not_found' using errcode = 'P0001';
  end if;
  perform _tick(p_battle);
  return battle_state(p_battle);
end;
$$;

-- ── Uprawnienia do funkcji ─────────────────────────────────────────
revoke all on function
  public._ms(timestamptz), public._new_round(uuid, smallint, timestamptz),
  public._finish_battle(uuid), public._finalize_round(uuid, smallint), public._tick(uuid)
from public, anon, authenticated;

revoke all on function
  public.server_now(), public.battle_state(uuid), public.my_active_battle(),
  public.create_battle(uuid[]), public.respond_battle(uuid, boolean),
  public.start_battle_now(uuid), public.leave_battle(uuid),
  public.submit_score(uuid, smallint, integer), public.battle_tick(uuid)
from public, anon;

grant execute on function
  public.server_now(), public.battle_state(uuid), public.my_active_battle(),
  public.create_battle(uuid[]), public.respond_battle(uuid, boolean),
  public.start_battle_now(uuid), public.leave_battle(uuid),
  public.submit_score(uuid, smallint, integer), public.battle_tick(uuid)
to authenticated;

-- ── Realtime: zmiany w bitwach docierają do graczy na żywo ─────────
do $$
declare t text;
begin
  foreach t in array array['battles', 'battle_players', 'battle_rounds', 'round_scores'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;
      when undefined_object then raise notice 'Brak publikacji supabase_realtime — włącz Realtime dla tabeli % w panelu.', t;
    end;
  end loop;
end;
$$;
