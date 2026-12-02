-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — nagrody, podium, rewanż, historia i ranking, etap 8
--
-- Świetliki (spec 1.7), liczone w bazie przy końcu bitwy — klient tylko czyta:
--   suma punktów z rund (10/6/4/2/1)
--   + 20 za wygraną · + 10 za pierwszą bitwę dnia · + 5 za rewanż
--   (bonusy tylko za pełne 5 rund — żeby „wyjdź po 1. rundzie” nie było farmą)
--   ten sam skład po 10 bitwach w dobie → nagroda o połowę
--   limit dzienny 600 (doba wg czasu polskiego)
-- Kto wyszedł w trakcie — 0 Świetlików.
-- ═══════════════════════════════════════════════════════════════════

alter table public.battles
  add column if not exists rematch_of uuid references public.battles (id) on delete set null,
  add column if not exists rematch_id uuid references public.battles (id) on delete set null;

alter table public.battle_players
  add column if not exists reward       jsonb,
  add column if not exists rematch_vote boolean;

create index if not exists battles_finished_idx on public.battles (finished_at) where status = 'finished';

-- Początek doby / tygodnia wg czasu polskiego (jako timestamptz)
create or replace function public._day_start()
returns timestamptz language sql stable
as $$ select date_trunc('day', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw' $$;

create or replace function public._week_start()
returns timestamptz language sql stable
as $$ select date_trunc('week', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw' $$;

-- ── Nagrody za bitwę (raz na bitwę) ────────────────────────────────
create or replace function public._award(p_battle uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  b        battles%rowtype;
  p        record;
  v_day    timestamptz := _day_start();
  v_full   boolean;
  v_lineup uuid[];
  v_same   integer;
  v_first  boolean;
  v_win    integer;
  v_bonus  integer;
  v_earn   integer;
  v_today  integer;
  v_capped boolean;
begin
  select * into b from battles where id = p_battle;
  if exists (select 1 from battle_players where battle_id = p_battle and reward is not null) then
    return;  -- już przyznane
  end if;

  v_full := (select count(*) from battle_rounds where battle_id = p_battle and finalized_at is not null) >= 5;

  select array_agg(user_id order by user_id) into v_lineup
  from battle_players where battle_id = p_battle and status = 'accepted';

  -- ile bitew w tym samym składzie skończyło się dziś (bez tej)
  select count(*) into v_same
  from battles b2
  where b2.status = 'finished' and b2.finished_at >= v_day and b2.id <> p_battle
    and (select array_agg(bp.user_id order by bp.user_id) from battle_players bp
         where bp.battle_id = b2.id and bp.status = 'accepted') = v_lineup;

  for p in select * from battle_players where battle_id = p_battle and status in ('accepted', 'left') loop
    if p.status = 'left' then
      update battle_players set currency_earned = 0, reward = jsonb_build_object('left', true, 'total', 0)
      where battle_id = p_battle and user_id = p.user_id;
      continue;
    end if;

    v_first := v_full and not exists (
      select 1 from battle_players bp join battles b3 on b3.id = bp.battle_id
      where bp.user_id = p.user_id and b3.id <> p_battle and b3.status = 'finished'
        and b3.finished_at >= v_day and coalesce((bp.reward ->> 'full')::boolean, false)
    );
    v_win   := case when v_full and p.place = 1 then 20 else 0 end;
    v_bonus := case when v_first then 10 else 0 end;
    v_earn  := p.points + v_win + v_bonus + case when v_full and b.rematch_of is not null then 5 else 0 end;
    if v_same >= 10 then v_earn := v_earn / 2; end if;

    select coalesce(sum(bp.currency_earned), 0) into v_today
    from battle_players bp join battles b3 on b3.id = bp.battle_id
    where bp.user_id = p.user_id and b3.id <> p_battle and b3.finished_at >= v_day;
    v_capped := v_earn > greatest(0, 600 - v_today);
    v_earn   := least(v_earn, greatest(0, 600 - v_today));

    update battle_players set
      currency_earned = v_earn,
      reward = jsonb_build_object(
        'points', p.points,
        'win', v_win,
        'firstOfDay', v_bonus,
        'rematch', case when v_full and b.rematch_of is not null then 5 else 0 end,
        'halved', v_same >= 10,
        'capped', v_capped,
        'full', v_full,
        'total', v_earn
      )
    where battle_id = p_battle and user_id = p.user_id;

    update profiles set swietliki = swietliki + v_earn where id = p.user_id;
  end loop;
end;
$$;

-- Koniec bitwy: miejsca + nagrody (zastępuje wersję z 0004)
create or replace function public._finish_battle(p_battle uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update battle_players bp set place = x.place
  from (
    -- kto wyszedł, ląduje za wszystkimi, którzy zostali (nawet przy 0:0)
    select user_id, rank() over (order by (status = 'left'), points desc)::smallint as place
    from battle_players
    where battle_id = p_battle and status in ('accepted', 'left')
  ) x
  where bp.battle_id = p_battle and bp.user_id = x.user_id;

  update battles set status = 'finished', finished_at = now(), updated_at = now() where id = p_battle;
  perform _award(p_battle);
end;
$$;

-- ── Stan bitwy (rozszerzony o nagrody, rewanż i czas końca) ────────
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
        'reward', bp.reward, 'rematchVote', bp.rematch_vote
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

-- ── Rewanż: startuje, gdy wszyscy, którzy zostali, klikną (min. 2 osoby) ──
create or replace function public.request_rematch(p_battle uuid, p_yes boolean)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  b      battles%rowtype;
  v_new  uuid;
  v_host uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into b from battles where id = p_battle for update;
  if not found or b.status <> 'finished'
     or not exists (select 1 from battle_players where battle_id = p_battle and user_id = v_uid and status = 'accepted') then
    raise exception 'battle_not_found' using errcode = 'P0001';
  end if;
  if b.rematch_id is not null then
    return battle_state(p_battle);  -- rewanż już ruszył
  end if;
  if p_yes and b.finished_at < now() - interval '2 minutes' then
    raise exception 'rematch_expired' using errcode = 'P0001';
  end if;

  update battle_players set rematch_vote = p_yes where battle_id = p_battle and user_id = v_uid;
  update battles set updated_at = now() where id = p_battle;

  if not exists (select 1 from battle_players
                 where battle_id = p_battle and status = 'accepted' and rematch_vote is null)
     and (select count(*) from battle_players
          where battle_id = p_battle and status = 'accepted' and rematch_vote) >= 2 then
    v_host := case
      when exists (select 1 from battle_players where battle_id = p_battle and user_id = b.host_id and rematch_vote)
      then b.host_id else v_uid end;
    insert into battles (host_id, status, expires_at, rematch_of)
    values (v_host, 'playing', now(), p_battle) returning id into v_new;
    insert into battle_players (battle_id, user_id, status, responded_at)
    select v_new, user_id, 'accepted', now()
    from battle_players where battle_id = p_battle and status = 'accepted' and rematch_vote;
    perform _new_round(v_new, 1::smallint, now() + interval '2.5 seconds');
    update battles set rematch_id = v_new, updated_at = now() where id = p_battle;
  end if;

  return battle_state(p_battle);
end;
$$;

-- ── Ranking tygodnia wśród znajomych (ja + znajomi) ────────────────
create or replace function public.friends_ranking()
returns table (id uuid, nick text, tag text, look jsonb, wins integer, battles integer)
language sql stable security definer set search_path = public
as $$
  with people as (
    select auth.uid() as id
    union
    select case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end
    from connections c
    where c.status = 'accepted' and auth.uid() in (c.requester_id, c.addressee_id)
  ),
  week as (
    select bp.user_id, bp.place, bp.status
    from battle_players bp join battles b on b.id = bp.battle_id
    where b.status = 'finished' and b.finished_at >= _week_start() and bp.status in ('accepted', 'left')
  )
  select p.id, p.nick, p.tag, _look(p.id),
         count(*) filter (where w.place = 1 and w.status = 'accepted')::integer,
         count(w.user_id)::integer
  from people x
  join profiles p on p.id = x.id
  left join week w on w.user_id = p.id
  where x.id is not null
  group by p.id, p.nick, p.tag
  order by 5 desc, 6 desc, lower(p.nick);
$$;

-- ── Bilans pojedynków z jednym znajomym (karta gracza) ─────────────
create or replace function public.head_to_head(p_other uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'wins',   count(*) filter (where me.place < them.place),
    'losses', count(*) filter (where me.place > them.place),
    'draws',  count(*) filter (where me.place = them.place),
    'total',  count(*)
  )
  from battle_players me
  join battle_players them on them.battle_id = me.battle_id and them.user_id = p_other
  join battles b on b.id = me.battle_id
  where me.user_id = auth.uid() and b.status = 'finished'
    and me.status in ('accepted', 'left') and them.status in ('accepted', 'left');
$$;

-- ── Moje ostatnie bitwy (historia) ─────────────────────────────────
create or replace function public.my_recent_battles(p_limit integer default 10)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
    select b.id, _ms(b.finished_at) as at, me.place, me.points, me.currency_earned as earned,
           (b.rematch_of is not null) as rematch,
           (select jsonb_agg(jsonb_build_object('nick', p.nick, 'place', o.place) order by o.place)
            from battle_players o join profiles p on p.id = o.user_id
            where o.battle_id = b.id and o.user_id <> me.user_id and o.status in ('accepted', 'left')) as others
    from battle_players me join battles b on b.id = me.battle_id
    where me.user_id = auth.uid() and b.status = 'finished' and me.status in ('accepted', 'left')
    order by b.finished_at desc
    limit least(greatest(coalesce(p_limit, 10), 1), 50)
  ) x;
$$;

-- ── Uprawnienia ────────────────────────────────────────────────────
revoke all on function public._award(uuid), public._day_start(), public._week_start()
from public, anon, authenticated;

revoke all on function
  public.request_rematch(uuid, boolean), public.friends_ranking(),
  public.head_to_head(uuid), public.my_recent_battles(integer)
from public, anon;

grant execute on function
  public.request_rematch(uuid, boolean), public.friends_ranking(),
  public.head_to_head(uuid), public.my_recent_battles(integer)
to authenticated;
