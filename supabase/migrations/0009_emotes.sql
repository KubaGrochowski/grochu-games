-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — mina w wynikach rundy (etap 14). Uruchom w Supabase → SQL Editor.
-- Można uruchomić ponownie bez szkody. (Ponowne uruchomienie 0005 cofa battle_state → uruchom też 0009.)
-- ═══════════════════════════════════════════════════════════════════

alter table public.battle_players
  add column if not exists emote_item text references public.items (id),
  add column if not exists emote_at   timestamptz;

-- battle_state jak w 0005 + ostatnia pokazana mina gracza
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
    'finishedAt', _ms(b.finished_at),
    'rematchOf', b.rematch_of,
    'rematchId', b.rematch_id,
    'now', _ms(clock_timestamp()),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'nick', p.nick, 'tag', p.tag, 'look', _look(p.id),
        'status', bp.status, 'points', bp.points, 'place', bp.place,
        'reward', bp.reward, 'rematchVote', bp.rematch_vote,
        'emote', case when bp.emote_item is null then null
                      else jsonb_build_object('item', bp.emote_item, 'at', _ms(bp.emote_at)) end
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

-- Pokaż minę innym w bitwie. Tylko własna mina i najwyżej jedna na sekundę.
-- Zmiana wiersza battle_players sama rozgłasza się przez Realtime.
create or replace function public.show_emote(p_battle uuid, p_item text)
returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_at  timestamptz;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (
    select 1 from inventory i join items t on t.id = i.item_id
    where i.user_id = v_uid and i.item_id = p_item and t.slot = 'emote'
  ) then raise exception 'item_not_owned' using errcode = 'P0001'; end if;

  select bp.emote_at into v_at
  from battle_players bp join battles b on b.id = bp.battle_id
  where bp.battle_id = p_battle and bp.user_id = v_uid and bp.status = 'accepted'
    and b.status in ('playing', 'finished')
  for update of bp;
  if not found then raise exception 'battle_not_found' using errcode = 'P0001'; end if;
  if v_at > clock_timestamp() - interval '1 second' then raise exception 'emote_too_fast' using errcode = 'P0001'; end if;

  update battle_players set emote_item = p_item, emote_at = clock_timestamp()
  where battle_id = p_battle and user_id = v_uid;
end;
$$;

revoke all on function public.show_emote(uuid, text) from public, anon, authenticated;
grant execute on function public.show_emote(uuid, text) to authenticated;
