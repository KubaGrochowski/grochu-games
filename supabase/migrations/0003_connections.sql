-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — połączenia (znajomi), etap 5
-- Klient nadal NIE pisze do tabel. Wszystkie zmiany idą przez funkcje
-- SECURITY DEFINER poniżej, które sprawdzają uprawnienia i limity.
-- ═══════════════════════════════════════════════════════════════════

-- ── Kody linków-zaproszeń (sekretne — widzi je tylko właściciel przez funkcję) ──
create table public.invite_codes (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  code       text not null unique,
  created_at timestamptz not null default now()
);
alter table public.invite_codes enable row level security;
-- brak polityk i brak grantów dla authenticated: dostęp tylko przez funkcje
grant all on public.invite_codes to service_role;

-- ── Limity ─────────────────────────────────────────────────────────
-- max zaproszeń wysłanych w ciągu doby i max liczba połączeń (z oczekującymi)
create or replace function public._conn_limits_ok(p_uid uuid)
returns void
language plpgsql stable security definer set search_path = public
as $$
begin
  if (select count(*) from connections
      where requester_id = p_uid and created_at > now() - interval '1 day') >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  if (select count(*) from connections
      where requester_id = p_uid or addressee_id = p_uid) >= 200 then
    raise exception 'too_many_connections' using errcode = 'P0001';
  end if;
end;
$$;

-- ── Wygląd groszka jako JSON { skin, head, face, ... } (bez miny) ──
create or replace function public._look(p_uid uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_object_agg(slot::text, item_id), '{}'::jsonb)
  from equipped where user_id = p_uid and slot <> 'emote';
$$;

-- ── Relacja zalogowanego gracza z innym: none | outgoing | incoming | friends ──
create or replace function public._relation(p_other uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select case
             when c.status = 'accepted' then 'friends'
             when c.requester_id = auth.uid() then 'outgoing'
             else 'incoming'
           end
    from connections c
    where (c.requester_id = auth.uid() and c.addressee_id = p_other)
       or (c.requester_id = p_other and c.addressee_id = auth.uid())
    limit 1
  ), 'none');
$$;

-- ═══════════════════════════════════════════════════════════════════
-- Odczyt
-- ═══════════════════════════════════════════════════════════════════

-- Moje połączenia: znajomi + zaproszenia otrzymane i wysłane, z wyglądem groszka.
create or replace function public.my_connections()
returns table (id uuid, nick text, tag text, relation text, look jsonb, since timestamptz)
language sql stable security definer set search_path = public
as $$
  select p.id, p.nick, p.tag,
         case
           when c.status = 'accepted' then 'friends'
           when c.requester_id = auth.uid() then 'outgoing'
           else 'incoming'
         end,
         _look(p.id),
         c.created_at
  from connections c
  join profiles p on p.id = case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end
  where auth.uid() in (c.requester_id, c.addressee_id)
  order by c.created_at desc;
$$;

-- Wyszukiwanie: „Kuba#4821” = dokładnie ten gracz, „Kub” = nicki zaczynające się od…
create or replace function public.search_players(p_query text)
returns table (id uuid, nick text, tag text, relation text, look jsonb)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_q    text := btrim(coalesce(p_query, ''));
  v_nick text;
  v_tag  text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if v_q ~ '^[^#]+#[0-9]{4}$' then
    v_nick := split_part(v_q, '#', 1);
    v_tag  := split_part(v_q, '#', 2);
    return query
      select p.id, p.nick, p.tag, _relation(p.id), _look(p.id)
      from profiles p
      where lower(p.nick) = lower(v_nick) and p.tag = v_tag and p.id <> auth.uid();
    return;
  end if;

  v_q := regexp_replace(v_q, '#.*$', '');
  if char_length(v_q) < 2 then
    return;
  end if;
  -- ucieczka znaków specjalnych LIKE
  v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');

  return query
    select p.id, p.nick, p.tag, _relation(p.id), _look(p.id)
    from profiles p
    where p.nick ilike v_q || '%' and p.id <> auth.uid()
    order by lower(p.nick), p.tag
    limit 20;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════
-- Zapis
-- ═══════════════════════════════════════════════════════════════════

-- Wyślij zaproszenie. Jeśli ta osoba już zaprosiła mnie — od razu jesteśmy znajomymi.
-- Zwraca nową relację.
create or replace function public.send_friend_request(p_target uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rel text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_target = v_uid then raise exception 'cannot_add_self' using errcode = 'P0001'; end if;
  if not exists (select 1 from profiles where id = p_target) then
    raise exception 'player_not_found' using errcode = 'P0001';
  end if;

  v_rel := _relation(p_target);
  if v_rel in ('friends', 'outgoing') then
    return v_rel;
  end if;
  if v_rel = 'incoming' then
    update connections set status = 'accepted'
    where requester_id = p_target and addressee_id = v_uid;
    return 'friends';
  end if;

  perform _conn_limits_ok(v_uid);
  insert into connections (requester_id, addressee_id) values (v_uid, p_target);
  return 'outgoing';
end;
$$;

-- Przyjmij / odrzuć zaproszenie otrzymane od p_requester.
create or replace function public.respond_friend_request(p_requester uuid, p_accept boolean)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from connections
                 where requester_id = p_requester and addressee_id = v_uid and status = 'pending') then
    raise exception 'request_not_found' using errcode = 'P0001';
  end if;

  if p_accept then
    update connections set status = 'accepted'
    where requester_id = p_requester and addressee_id = v_uid;
    return 'friends';
  end if;
  delete from connections where requester_id = p_requester and addressee_id = v_uid;
  return 'none';
end;
$$;

-- Usuń znajomego albo anuluj wysłane zaproszenie.
create or replace function public.remove_connection(p_other uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  delete from connections
  where (requester_id = auth.uid() and addressee_id = p_other)
     or (requester_id = p_other and addressee_id = auth.uid());
end;
$$;

-- ── Link-zaproszenie ───────────────────────────────────────────────
create or replace function public.get_invite_code()
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_code text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into invite_codes (user_id, code)
  values (auth.uid(), substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))
  on conflict (user_id) do nothing;
  select code into v_code from invite_codes where user_id = auth.uid();
  return v_code;
end;
$$;

-- Nowy kod = stary link przestaje działać.
create or replace function public.regenerate_invite_code()
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_code text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into invite_codes (user_id, code) values (auth.uid(), v_code)
  on conflict (user_id) do update set code = excluded.code, created_at = now();
  return v_code;
end;
$$;

-- Wejście w cudzy link = od razu znajomi (autor linku sam go udostępnił).
create or replace function public.accept_invite(p_code text)
returns table (id uuid, nick text, tag text, relation text, look jsonb)
language plpgsql security definer set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_owner uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select user_id into v_owner from invite_codes where code = lower(btrim(p_code));
  if v_owner is null then raise exception 'invite_not_found' using errcode = 'P0001'; end if;
  if v_owner = v_uid then raise exception 'cannot_add_self' using errcode = 'P0001'; end if;

  if _relation(v_owner) <> 'friends' then
    perform _conn_limits_ok(v_uid);
    delete from connections
    where (requester_id = v_uid and addressee_id = v_owner)
       or (requester_id = v_owner and addressee_id = v_uid);
    insert into connections (requester_id, addressee_id, status)
    values (v_owner, v_uid, 'accepted');
  end if;

  return query
    select p.id, p.nick, p.tag, 'friends'::text, _look(p.id)
    from profiles p where p.id = v_owner;
end;
$$;

-- ── Uprawnienia do funkcji ─────────────────────────────────────────
revoke all on function
  public._conn_limits_ok(uuid), public._look(uuid), public._relation(uuid),
  public.my_connections(), public.search_players(text),
  public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean),
  public.remove_connection(uuid), public.get_invite_code(),
  public.regenerate_invite_code(), public.accept_invite(text)
from public, anon;

grant execute on function
  public.my_connections(), public.search_players(text),
  public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean),
  public.remove_connection(uuid), public.get_invite_code(),
  public.regenerate_invite_code(), public.accept_invite(text)
to authenticated;

-- ── Realtime: powiadomienia o nowych zaproszeniach i akceptacjach ──
do $$
begin
  alter publication supabase_realtime add table public.connections;
exception
  when duplicate_object then null;
  when undefined_object then raise notice 'Brak publikacji supabase_realtime — włącz Realtime dla tabeli connections w panelu.';
end;
$$;
