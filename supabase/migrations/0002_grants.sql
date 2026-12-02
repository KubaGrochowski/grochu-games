-- ═══════════════════════════════════════════════════════════════════
-- Grochu Games — uprawnienia do tabel (etap 4, poprawka)
--
-- Nowsze projekty Supabase nie nadają automatycznie uprawnień rolom
-- anon/authenticated do nowych tabel. Polityki RLS filtrują wiersze, ale
-- najpierw rola musi mieć prawo SELECT do tabeli — stąd „permission denied”.
--
-- Klient dostaje WYŁĄCZNIE select; zapisy robi serwer (service_role)
-- albo funkcje SECURITY DEFINER (create_profile).
-- ═══════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;

-- odczyt dla zalogowanych (wiersze i tak przycina RLS)
grant select on
  public.profiles,
  public.connections,
  public.items,
  public.inventory,
  public.equipped,
  public.battles,
  public.battle_players,
  public.crate_opens
to authenticated;

-- katalog przedmiotów jest publiczny
grant select on public.items to anon;

-- serwer gry (klucz service_role) — pełny dostęp, omija RLS
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- na przyszłość: tabele tworzone przez kolejne migracje od razu dostępne dla serwera
alter default privileges in schema public grant all on tables to service_role;
