-- Dwie nowe minigry: Balans na Liściu i Rzut do Strąka. Uruchom w Supabase → SQL Editor PO publikacji nowej wersji strony
-- (starsza ich nie zna). Można uruchomić ponownie. Te same liczby co shared/src/games.ts.
insert into public.minigames (id, name, direction, score_min, score_max, duration_ms, enabled) values
  ('balans', 'Balans na Liściu', 'higher', 0, 26000, 25000, true),
  ('rzut',   'Rzut do Strąka',   'higher', 0,    15, 30000, true)
on conflict (id) do update set
  name = excluded.name, direction = excluded.direction, score_min = excluded.score_min,
  score_max = excluded.score_max, duration_ms = excluded.duration_ms, enabled = excluded.enabled;

select id, name, enabled from public.minigames order by enabled desc, id;
