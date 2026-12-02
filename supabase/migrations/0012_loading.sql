-- Ładowanie minigry (opis + pasek przed odliczaniem) trwa 8 s zamiast 3.
-- Oś rundy (ms od spin_at): 0 ruletka · 3000 ładowanie · 11000 odliczanie · 14000 start gry.
-- Można uruchomić ponownie. Ponowne uruchomienie 0004 cofa tę zmianę → uruchom potem i ten plik.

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
    p_spin + interval '14 seconds',
    p_spin + interval '14 seconds' + make_interval(secs => (v_dur + 3000) / 1000.0)
  );
  update battles set round = p_round, updated_at = now() where id = p_battle;
end;
$$;
