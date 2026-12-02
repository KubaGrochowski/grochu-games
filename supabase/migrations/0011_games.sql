-- Poprawki minigier. Uruchom w Supabase → SQL Editor RAZEM z nową wersją klienta.
-- Można uruchomić ponownie. Ponowne uruchomienie 0004 cofa te zmiany → uruchom potem 0006 i ten plik.

-- Literki wycofane: nie losują się w bitwach. Wiersz zostaje, bo wskazują na niego rundy dawnych bitew.
update public.minigames set enabled = false where id = 'literki';

-- „Ile ich?”: rundy do końca czasu, wynik = ile razy trafione dokładnie (więcej = lepiej).
update public.minigames set direction = 'higher', score_min = 0, score_max = 30 where id = 'ile';
