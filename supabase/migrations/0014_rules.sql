-- Nowe zasady minigier i punktacja. Uruchom w Supabase → SQL Editor od razu PO publikacji nowej wersji strony.
-- Można uruchomić ponownie. Ponowne 0004 / 0006 / 0011 / 0013 cofa te zmiany → uruchom potem ten plik.

-- Czasy i zakresy wyników (te same liczby co shared/src/games.ts).
-- 0004 pozwalało na rundy do 60 s; wyścig ma bezpiecznik 3 min.
alter table public.minigames drop constraint if exists minigames_duration_ms_check;
alter table public.minigames add constraint minigames_duration_ms_check check (duration_ms between 5000 and 180000);

update public.minigames m set duration_ms = x.dur, score_max = x.hi
from (values
  ('refleks',   40000,   1000),  -- 5 prób; czas z zapasem
  ('celownik', 180000, 988000),  -- wyścig do 50, bez limitu (3 min = bezpiecznik)
  ('simon',     60000,  85000),
  ('balans',    60000,  61000),
  ('rzut',      60000,     24)
) as x(id, dur, hi)
where m.id = x.id;

-- Punkty za rundę: 3 za każdego gracza z gorszym wynikiem + 1 za każdego z takim samym. Brak wyniku = 0.
create or replace function public._finalize_round(p_battle uuid, p_round smallint)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_dir     text;
  v_scored  integer;
  v_all     integer;
  v_active  integer;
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

  select count(score), count(*) into v_scored, v_all
  from round_scores where battle_id = p_battle and round = p_round;

  -- gorsi = wszyscy − (miejsce − 1) − gracze z tym samym wynikiem (ze mną włącznie)
  update round_scores s
  set place = x.place, points = (3 * (v_all - (x.place - 1) - x.same) + (x.same - 1))::smallint
  from (
    select user_id,
           rank() over (order by case when v_dir = 'lower' then score else -score end)::smallint as place,
           count(*) over (partition by score) as same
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

  -- wyścig do 50 wygrany: reszta ma 8 s na oddanie tego, co złapała (aplikacja robi to sama, od razu)
  if r.game_id = 'celownik' and p_score > 50 then
    update battle_rounds set end_at = least(end_at, now() + interval '8 seconds')
    where battle_id = p_battle and round = p_round;
  end if;

  perform _tick(p_battle);
  return battle_state(p_battle);
end;
$$;

-- `create or replace` zachowuje uprawnienia z 0004; dla pewności jeszcze raz
revoke all on function public._finalize_round(uuid, smallint) from public, anon, authenticated;
revoke all on function public.submit_score(uuid, smallint, integer) from public, anon;
grant execute on function public.submit_score(uuid, smallint, integer) to authenticated;

select id, duration_ms, score_max, enabled from public.minigames order by enabled desc, id;
