-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — Szafa (etap 11). Uruchom w Supabase → SQL Editor.
-- Można uruchomić ponownie bez szkody.
-- Klient dalej tylko czyta tabele; zakładanie przechodzi przez set_equipped.
-- ═══════════════════════════════════════════════════════════════════

-- Wygląd groszka razem z miną (slot emote) — intro bitwy, podium, karta gracza.
create or replace function public._look(p_uid uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_object_agg(slot::text, item_id), '{}'::jsonb)
  from equipped where user_id = p_uid;
$$;

-- Załóż przedmiot (p_item) w slocie albo zdejmij (p_item = null). Zwraca cały aktualny wygląd.
-- Skin i mina muszą być zawsze jakieś — tych slotów nie da się opróżnić.
create or replace function public.set_equipped(p_slot text, p_item text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_slot is null or p_slot not in ('skin', 'emote', 'head', 'face', 'hand', 'neck', 'back') then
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
  if not exists (select 1 from inventory where user_id = v_uid and item_id = p_item) then
    raise exception 'item_not_owned' using errcode = 'P0001';
  end if;

  insert into equipped (user_id, slot, item_id) values (v_uid, p_slot::item_slot, p_item)
  on conflict (user_id, slot) do update set item_id = excluded.item_id;
  return _look(v_uid);
end;
$$;

revoke all on function public._look(uuid), public.set_equipped(text, text) from public, anon, authenticated;
grant execute on function public.set_equipped(text, text) to authenticated;
