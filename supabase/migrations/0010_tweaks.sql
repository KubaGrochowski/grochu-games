-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — poprawki po etapie 14. Uruchom w Supabase → SQL Editor (całość naraz).
-- Można uruchomić ponownie bez szkody. Ponowne uruchomienie 0005, 0007 albo 0008
-- cofa część tych zmian → uruchom potem jeszcze raz ten plik.
--
-- 1. Oczy: nowy, darmowy slot.   2. Koniec slotów „ręka” i „szyja”.
-- 3. Jedna skrzynka (strączek).  4. 50 Świetlików za wygraną, 0 za przegraną.
-- 5. Nowe konto ma tylko domyślny skin i minę.
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. Slot „eyes” ─────────────────────────────────────────────────
-- Nowy typ zamiast `alter type add value`: świeżo dodanej wartości nie wolno użyć
-- w tej samej transakcji, a SQL Editor wykonuje cały plik w jednej.
-- „hand” i „neck” zostają w typie, bo mają je wycofane przedmioty w ekwipunkach.
do $$
begin
  if not exists (
    select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'item_slot' and t.typnamespace = 'public'::regnamespace and e.enumlabel = 'eyes'
  ) then
    alter type public.item_slot rename to item_slot_old;
    create type public.item_slot as enum ('skin', 'eyes', 'emote', 'head', 'face', 'hand', 'neck', 'back');
    alter table public.items    alter column slot type public.item_slot using slot::text::public.item_slot;
    alter table public.equipped alter column slot type public.item_slot using slot::text::public.item_slot;
    drop type public.item_slot_old;
  end if;
end;
$$;

insert into public.items (id, name, slot, rarity, crates) values
  ('eyes_blue',  'Niebieskie', 'eyes', 'common', array[]::text[]),
  ('eyes_brown', 'Brązowe',    'eyes', 'common', array[]::text[]),
  ('eyes_green', 'Zielone',    'eyes', 'common', array[]::text[]),
  ('eyes_hazel', 'Orzechowe',  'eyes', 'common', array[]::text[])
on conflict (id) do update set name = excluded.name, slot = excluded.slot, rarity = excluded.rarity, crates = excluded.crates;

create or replace function public.set_equipped(p_slot text, p_item text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_slot is null or p_slot not in ('skin', 'eyes', 'emote', 'head', 'face', 'back') then
    raise exception 'bad_slot' using errcode = 'P0001';
  end if;

  if p_item is null then
    if p_slot in ('skin', 'emote') then raise exception 'slot_required' using errcode = 'P0001'; end if;
    delete from equipped where user_id = v_uid and slot = p_slot::item_slot;
    return _look(v_uid);
  end if;

  if not exists (select 1 from items where id = p_item and slot = p_slot::item_slot) then
    raise exception 'bad_slot' using errcode = 'P0001';
  end if;
  -- kolor oczu jest darmowy: trafia do ekwipunku przy pierwszym założeniu
  -- (equipped ma klucz obcy do inventory, więc samo pominięcie sprawdzenia nie wystarczy)
  if p_slot = 'eyes' then
    insert into inventory (user_id, item_id) values (v_uid, p_item) on conflict do nothing;
  end if;
  if not exists (select 1 from inventory where user_id = v_uid and item_id = p_item) then
    raise exception 'item_not_owned' using errcode = 'P0001';
  end if;

  insert into equipped (user_id, slot, item_id) values (v_uid, p_slot::item_slot, p_item)
  on conflict (user_id, slot) do update set item_id = excluded.item_id;
  return _look(v_uid);
end;
$$;

-- ── 2. Wycofane: Rolgrosz i Łańcuch Grochu ─────────────────────────
-- Nie wypadają i nikt ich nie nosi; wpisy w ekwipunkach zostają (gra ich nie pokazuje).
update public.items set crates = array[]::text[] where slot in ('hand', 'neck');
delete from public.equipped where slot in ('hand', 'neck');

-- ── 3. Tylko strączek ──────────────────────────────────────────────
delete from public.crates where id = 'złoty_strąk';
update public.items set crates = array_remove(crates, 'złoty_strąk') where 'złoty_strąk' = any (crates);
-- „Radość” nie jest już startowa, więc da się ją wylosować
update public.items set crates = array['strączek'] where id = 'emote_happy';

-- ── 4. Nagroda: 50 za wygraną pełną bitwę, poza tym 0 ──────────────
-- Bez zmian: limit 600 dziennie i połowa od 11. bitwy dnia w tym samym składzie.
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
  v_win    integer;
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

    v_win   := case when v_full and p.place = 1 then 50 else 0 end;
    v_earn  := v_win;
    if v_same >= 10 then v_earn := v_earn / 2; end if;

    select coalesce(sum(bp.currency_earned), 0) into v_today
    from battle_players bp join battles b3 on b3.id = bp.battle_id
    where bp.user_id = p.user_id and b3.id <> p_battle and b3.finished_at >= v_day;
    v_capped := v_earn > greatest(0, 600 - v_today);
    v_earn   := least(v_earn, greatest(0, 600 - v_today));

    update battle_players set
      currency_earned = v_earn,
      reward = jsonb_build_object(
        'win', v_win,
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
revoke all on function public._award(uuid) from public, anon, authenticated;

-- ── 5. Nowe konto: tylko to, co domyślne ───────────────────────────
create or replace function public.create_profile(p_nick text)
returns public.profiles
language plpgsql security definer set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_nick text := btrim(p_nick);
  v_tag  text;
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

  if not exists (select 1 from items where id = 'skin_classic') then
    raise exception 'items_not_seeded' using errcode = 'P0001';
  end if;

  insert into inventory (user_id, item_id)
  values (v_uid, 'skin_classic'), (v_uid, 'emote_calm');

  insert into equipped (user_id, slot, item_id)
  values (v_uid, 'skin', 'skin_classic'), (v_uid, 'emote', 'emote_calm');

  return v_row;
end;
$$;

revoke all on function public.set_equipped(text, text), public.create_profile(text) from public, anon, authenticated;
grant execute on function public.set_equipped(text, text), public.create_profile(text) to authenticated;
