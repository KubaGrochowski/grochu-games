-- Etap 10: wszystkie 8 minigier gotowe w kliencie → losują się w bitwach (bez powtórek w meczu).
-- Uruchom dopiero razem z nową wersją klienta — starsza nie zna nowych gier.
-- Zakresy wyników i czasy są już w tabeli (0004) i zgadzają się z shared/src/games.ts.
-- Uwaga: ponowne uruchomienie 0004 wyłącza nowe gry — wtedy uruchom też ten plik.
update public.minigames
set enabled = true
where id in ('refleks', 'celownik', 'simon', 'matma', 'ile', 'stroop', 'klikacz');
