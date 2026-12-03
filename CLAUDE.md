# Grochu Games

Webowa gra multiplayer (2–5 osób): pojedynki znajomych w losowe minigry, 5 rund, podium, skrzynki z kosmetykami groszka.

**Pełna specyfikacja: [docs/spec.md](docs/spec.md) — źródło prawdy, Z WYJĄTKIEM zmian z sekcji „Poprawki po etapie 14” niżej (mają pierwszeństwo).** Ignoruj stare wersje specu (Groszkowy Arcade, Wojna w Ogródku, neon, drewno, Luckiest Guy, 3D).

## Struktura
- `shared/` — typy, przedmioty (`items.ts`), seedowany RNG `mulberry32` (`rng.ts`). Importowany jako `@grochu/shared` (źródła TS, bez builda).
- `client/` — Vite + React + TS + Motion. Design system w `client/src/ui/`, tokeny w `client/src/styles/tokens.css`. Katalog komponentów: `client/src/screens/Catalog.tsx` (strona startowa do etapu 6). Tło świata: `client/src/world/`.
- `server/` — Node + TS (tsx). Socket.IO dochodzi od etapu 5/7.

## Komendy
- `npm run dev` — klient na http://localhost:5173
- `npm run dev:server` — serwer na http://localhost:3001 (`/health`)
- `npm run typecheck` — wszystkie paczki
- `npm run build` — build klienta
- `npm test` — minigry i daty (`shared/test/`) oraz baza: wszystkie migracje w PGlite (`supabase/test/`); też w publikacji

## Zasady
- Cały tekst UI po polsku. Mobile-first. 60 fps w minigrach.
- UI = dwa leśne kolory: kora brzozy (`--ui-birch*`, `--ui-gray-*`) i zieleń paproci (`--ui-forest*`); `--ui-berry` tylko na ostrzeżenia i licznik powiadomień. Warianty przycisków: `primary` / `light` / `gray`; świat gry i postacie = nocne kolory (`--bg-*`, `--pea*`, `--firefly`…).
- Nagłówki/przyciski/liczby: Baloo 2 800 (token `--font-display`; ma wszystkie polskie znaki); tekst: Nunito 700/800; liczby `tabular-nums`.
- Respektuj `prefers-reduced-motion` (hook `useReducedMotion` w `client/src/lib/motion.ts`).
- Groszek to oryginalna postać — nie upodabniaj do istniejących postaci z gier. Żadnych grafik/logotypów z innych gier.
- Ekran stały: bez przybliżania palcami i bez przesuwania strony (`client/src/lib/noZoom.ts` + viewport + `base.css`: `body` jest `fixed`, przewija się `#root` i listy — nie `window`).
- Waluta, inventory, skrzynki — tylko serwer (RLS: klient tylko czyta). Losowanie skrzynek kryptograficznym RNG na serwerze.

## Postęp (sekcja 1.11 specu)
- [x] 1. Monorepo + design system + katalog komponentów
- [x] 2. `<Pea />` w SVG — `client/src/pea/` (kształty oczu morfowane przez Motion, skiny, punkty zaczepienia `anchors.ts`)
- [x] 3. Minigra Refleks + odliczanie 3-2-1-GO — `client/src/games/` (rejestr `index.ts`, metadane i zakresy wyników w `shared/src/games.ts`), tester offline `#/gra/<id>`
- [x] 4. Supabase: konta, profile z nickiem i tagiem — schemat `supabase/migrations/0001_init.sql` (RLS: klient tylko czyta; profil przez RPC `create_profile`), seed `supabase/seed_items.sql` (`npm run db:items -w server`, generowany z `shared/src/items.ts`), klient `client/src/auth/`. Logowanie: patrz „Publikacja”.
  - Ten projekt Supabase NIE nadaje automatycznie GRANT-ów nowym tabelom — każda nowa tabela w migracji potrzebuje jawnego `grant select ... to authenticated` (patrz `0002_grants.sql`), inaczej „permission denied”.
- [x] 5. Połączenia — DECYZJA: przez funkcje w bazie (RPC, `0003_connections.sql`) + Supabase Realtime, nie przez serwer gry (działa na GitHub Pages bez serwera). Klient: `client/src/social/`, ekran `#/znajomi`, link `#/dodaj/<kod>` (kod przeżywa logowanie przez localStorage). Obecność (etap 6) i bitwy (etap 7) też poszły bez serwera gry.
  - Wbudowany SMTP Supabase ma bardzo niski limit maili/h. Do testów na wielu kontach: konta z hasłem (zwykły formularz logowania).
- [x] 6. Ekran główny (Polana Pojedynków) — `client/src/screens/home/` (powłoka `Home.tsx` z 5 stronami przewijanymi palcem, `Polana.tsx`, `BattlePicker.tsx`, `Mascot.tsx`, `PlayerCard.tsx`, `Ranking.tsx`). Routing: `#/`, `#/sklep`, `#/szafa`, `#/znajomi`, `#/ranking`; katalog pod `#/katalog`.
  - Obecność online: Supabase Realtime Presence, kanał `grochu:presence` (`client/src/social/usePresence.tsx`), status „w grze” na trasach `#/gra/…`.
  - Tryb demo bez logowania: `http://localhost:5173/?demo` (tylko dev, `client/src/lib/demo.ts`, wycinany z buildu).
  - Modale renderuj przez portal do `body` — przesuwany pasek stron (transform) psuje `position: fixed`.
- [x] 7. Zaproszenie do bitwy + synchronizacja rund — DECYZJA: „sędzią” jest baza (`supabase/migrations/0004_battles.sql`), nie serwer Socket.IO. Baza losuje minigrę i seed, wyznacza czasy rund (now()), waliduje wyniki (`minigames.score_min/max`), liczy punkty (wzór: sekcja „Zasady i punktacja”). Rundy „pchają” klienci przez idempotentne `battle_tick` (blokada FOR UPDATE). Klient: `client/src/battle/` (`useBattle.tsx`, zegar bazy `clock.ts` — minigry dostają `startAt` przeliczony na Date.now()).
  - Nowa minigra w bitwach = `enabled = true` w tabeli `minigames` (te same zakresy co `shared/src/games.ts`).
  - Demo bitwy bez drugiego konta: `?demo` (boty w `battle/demoEngine.ts` odwzorowują logikę SQL; ustawienia → „Demo: wyzwanie od Oli”).
  - Test SQL lokalnie: PGlite + namiastka `auth.uid()` (skrypt był w scratchpadzie sesji; łatwo odtworzyć).
- [x] 8. Wyniki rundy, podium, zapis bitwy, waluta — `supabase/migrations/0005_rewards.sql` (`_award` w `_finish_battle`, `request_rematch`, `friends_ranking`, `head_to_head`, `my_recent_battles`). Klient: `battle/RoundResults.tsx`, `battle/Podium.tsx`, `screens/home/Ranking.tsx`, bilans w `PlayerCard.tsx`, wywołania przez `lib/rpc.ts` (demo/baza).
  - Świetliki = suma punktów z rund; tylko pełna bitwa (5 rund): +20 wygrana, +10 pierwsza bitwa dnia, +5 rewanż. 11.+ bitwa dnia w tym samym składzie — połowa. Limit 600/dzień (dzień Europe/Warsaw). Kto wyszedł — 0 i miejsce za wszystkimi, którzy zostali.
  - Rewanż: wszyscy, którzy zostali (min. 2), klikają „Rewanż” w ciągu 2 min; „Do ogródka” = głos „nie”.
  - Demo (`demoEngine.ts`) odwzorowuje nagrody bez limitu dziennego i „tego samego składu”.
- [x] 9. Ruletka — `client/src/battle/Roulette.tsx` (bęben w ramie z korzeni, rozmycie od prędkości, fake-out, rozbłysk + fala świetlików, groszki patrzą w górę). Pozycja liczona co klatkę (rAF, bez re-renderów) z `spinAt` bazy + plan z seeda rundy → u wszystkich identyczna. Oś czasu: zatrzymanie w 2350 ms z 3000 (`TIMING.spinMs`). Ikony gier: `client/src/games/GameIcon.tsx`. Dźwięki `clack`/`reveal` w `lib/sfx.ts`. Podgląd bez bitwy: katalog `#/katalog` → „Zakręć”.
- [x] 10. Minigry (było 8, zostało 7 — Literki wycofane; potem doszły Balans i Rzut) — `client/src/games/<id>/`, rejestr `games/index.ts`. Plansze z seeda: `shared/src/minigames.ts`. Obudowa `games/kit/` (`GameShell`, `useGameClock`, `useFinishOnce` — wynik raz, przycięty do `scoreRange`; `Keypad`). Włączenie w bitwach: `supabase/migrations/0006_all_games.sql` (ponowne uruchomienie 0004 wyłącza nowe gry → uruchom też 0006). Tester `#/gra/<id>`, lista w katalogu. Typowe wyniki botów demo: `BOT_SCORES` w `demoEngine.ts`.
- [x] 11. Szafa — `client/src/screens/home/Szafa.tsx`, zapis przez RPC `set_equipped` (`supabase/migrations/0007_wardrobe.sql`; skin i mina nie do zdjęcia). Niezdobyty przedmiot = tajemnica (DECYZJA użytkownika): szary kształt, „???”, bez przymiarki; wygląd widać dopiero po wypadnięciu ze skrzynki. `useAuth().equip` — zmiana widoczna od razu, zapisy w kolejce, błąd cofa.
  - Wygląd na żywo: `lookRev` w Presence to tylko sygnał „odśwież” — znajomy dociąga wygląd z bazy (nie da się podrobić). Trwająca bitwa pobiera wygląd ze swojego stanu.
  - Mina z Szafy: `pea/emote.ts` (`equippedEmote`) — intro, podium, karta gracza. Ręczne odpalanie miny w wynikach rundy (spec 1.6) jeszcze NIE zrobione.
  - Przesunięcie strony palcem nie klika elementu pod spodem (`dragged` w `Home.tsx`).
- [x] 12. Skrzynki — wszystko w bazie: `open_crate(p_crate, p_open)` w `supabase/migrations/0008_crates.sql` (cennik w tabeli `crates`, losowanie `_crypto_int` na bitach `gen_random_uuid()`, duplikaty, pity, limit 30/min). `p_open` = klucz klienta: ponowienie zwraca ten sam wynik bez drugiej opłaty. Te same liczby do UI: `shared/src/crates.ts` (zmiana → w obu miejscach).
  - Klient: `client/src/crates/` (`Pod.tsx`, `CrateOpening.tsx`), strona Sklep (sekcja „Sklep” niżej). Zwrot za duplikat doliczany do licznika dopiero w animacji (`settle`, zawsze przed kolejnym zakupem).
  - Pity daje „co najmniej epicki” (legendarny dalej możliwy); licznik wspólny dla obu skrzynek.
  - Demo: `?demo&los=legendary` (`common`/`rare`/`epic`) wymusza rzadkość.
- [x] 13. Dodatki — szczegółowe rysunki SVG w `client/src/ui/ItemArt.tsx` (animacje spoczynkowe w `itemart.css`, tylko gdy `live`). Grafik AI NIE wygenerowano (konto Kling: 0 kredytów) — podmiana = wrzucić `client/src/assets/items/<id>.png` (zasady w README obok), bez zmian w kodzie. Dopasowanie do groszka: `LAYER_FIT` w `pea/anchors.ts`.
  - Chwile specjalne: `<Pea special="win">` (okulary zjeżdżają, wyniki rundy), `special="podium"` (skrzydła podlatują, zerkanie na Rolgrosz). Podgląd: katalog → „Chwile specjalne dodatków”.
  - Motion 11: elementy SVG (`motion.g`, `motion.ellipse`…) z animacją transform MUSZĄ mieć `initial`, inaczej transform w ogóle się nie wypisze.
- [x] 14. Polish — ręczna mina: `supabase/migrations/0009_emotes.sql` (`show_emote`, pole `emote` w `battle_state`; ponowne uruchomienie 0005 cofa → uruchom też 0009), klient `battle/EmoteBar.tsx`.
  - Dźwięki: synteza WebAudio w `lib/sfx.ts` zamiast Howlera (wyciszenie zapamiętane, kompresor, odblokowanie pierwszym dotykiem). Nagranie = `client/src/assets/sfx/<nazwa>.mp3` (README obok).
  - Ograniczony ruch: `base.css` skraca wszystkie animacje CSS; jeśli animacja jest INFORMACJĄ (pasek czasu, gasnący świetlik) — dodaj klasę `needs-motion`.
  - Telefony: sprawdzaj 320×568 z 5 graczami. Pola tekstowe min. 16 px (iPhone przybliża). Telefon bokiem w bitwie → „Obróć telefon” (`.brotate`).
  - Build: `base: './'` (GitHub Pages w podfolderze), `Catalog` i `GameTest` ładowane leniwie, pozycja „Katalog” w menu tylko w dev.
  - Etap potwierdzony przez użytkownika („Działa”). Przed publikacją zostało: własny SMTP, adres strony w Supabase → Auth → URL Configuration, wdrożenie na GitHub Pages (nie ma jeszcze repozytorium).

## Poprawki po etapie 14 (decyzje użytkownika — ważniejsze niż spec)
Baza: `supabase/migrations/0010_tweaks.sql` (ponowne uruchomienie 0005/0007/0008 cofa część → uruchom też 0010). Świeża baza: wszystkie migracje po kolei, a `seed_items.sql` NA KOŃCU (slot `eyes` powstaje dopiero w 0010).
- Świetliki: 50 za wygraną pełną bitwę (remis = każdy zwycięzca 50), poza tym 0. Bez punktów, bonusu dnia i rewanżu. Limit 600/dzień i połowa od 11. bitwy w tym samym składzie zostały.
- Skrzynki: Strączek 150 i Złoty Strąk 450 (wrócił w 0015; ta sama pula przedmiotów, lepsze szanse). Gwarancja epickiego po 20 dalej działa w bazie, ale UI o niej nie mówi.
- Po otwarciu: rysunek, rzadkość, nazwa i JEDEN przycisk: „Odbierz” albo „Sprzedaj za X Świetlików” (nad duplikatem napis DUPLIKAT). Zwrot za duplikat baza dolicza już przy otwarciu.
- Szafa: skin, oczy, mina, głowa, twarz, plecy. Nie ma ręki ani szyi (groszek nie ma rąk) — Rolgrosz i Łańcuch wycofane; ich wpisy w bazie zostały.
- Oczy (`eyes_*`, `FREE_SLOTS`): darmowe, bez losowania; brak = czarne.
- Nowe konto: tylko `skin_classic` i `emote_calm`.
- Lobby: tylko wkurzony groszek gracza (jego własny wygląd, `Mascot.tsx`) i przycisk BATTLE. Aktywni znajomi dopiero po kliknięciu, w okienku `BattlePicker.tsx` (bez offline; zaproszenia do znajomych są na stronie Znajomi).
- Ikony zakładek: własne, kolorowe SVG w `client/src/ui/NavIcons.tsx` (siatka 48×48); jednokolorowe ikony przycisków zostają w `ui/icons.tsx`.

- Gra z botem (Łatwy / Średni / Trudny, w okienku po BATTLE): `client/src/battle/bot.ts`, w całości u gracza (`BattleState.bot`), NIC nie idzie do bazy — dlatego nie ma jej w rankingu, historii ani bilansu i nie daje Świetlików. Siła botów: tabela `SCORES`; nowa minigra musi tam dostać zakresy.

### Sklep (specyfikacja i różnice: [docs/sklep.md](docs/sklep.md); baza: `0015_shop.sql`, ponowne 0008/0010 cofa → potem 0015)
- Zakładka Skrzynki = Sklep (`#/sklep`). Kupno (`crate_buy`) dodaje skrzynkę do `user_crates`, `open_crate` ją zużywa i nie pobiera Świetlików.
- Prezent dnia: `gift_claim(p_date)`, tylko dziś według bazy i czasu polskiego, raz. Zegar bazy w `_shop_now()` — testy go podmieniają.
- Nowy typ nagrody: `_grant_rewards` i `_valid_rewards` w bazie, `RewardType` w `shared/src/shop.ts`, ikona w `RewardIcon`. Dzienna oferta: nowy `type` w `offers` z `shop_get` i w `ShopView`.
- Stan: `client/src/shop/useShop.ts` (w `Home.tsx`, bo potrzebuje go też kropka na zakładce). Daty i odliczanie tylko z `shared/src/shop.ts`. `FakeShop` odwzorowuje SQL dla demo i katalogu.
- Admin: tabela `admins` (wpis tylko w SQL Editor), strona `#/admin/prezenty`, pozycja „Ustaw prezenty” w ustawieniach.
- Poziomy pasek wewnątrz stron ogródka musi zatrzymać natywne `pointerdown`, inaczej Motion przesuwa całą stronę (`GiftCalendar`).

### Minigry i płynność (baza: `supabase/migrations/0011_games.sql`; ponowne 0004 cofa → potem 0006 i 0011)
- Zasady i punktacja (`0014_rules.sql`; ponowne 0004/0006/0011/0013 cofa → uruchom też 0014). Liczby w dwóch miejscach: `shared/src/games.ts` i baza.
  - Punkty za rundę = 3 × gracze z gorszym wynikiem + 1 × gracze z takim samym (`roundPoints`, `_finalize_round`); brak wyniku = 0.
  - Refleks: 5 prób, 3 s przerwy, światło po 2–4 s, wynik = średnia. Celownik: wyścig do 50, bez limitu (180 s = bezpiecznik). Simon: od 4 do 8, pomyłka = od początku z nową sekwencją, 60 s. Balans: 60 s. Rzut: 8 rzutów, losowy wiatr 1–5, 60 s.
  - Wyścigi w jednej liczbie (`RACE`, `SIMON_RUN`): kto skończył, ma `win − czas w ms`, reszta zwykłą liczbę. Pokazuj tylko przez `formatScore`.
  - Pierwszy wynik Celownika > 50 skraca rundę w bazie do 8 s; klient dostaje `stop` i od razu oddaje swój wynik.
  - Gra kończy się, gdy gracz skończył (5. próba, 8. rzut, upadek); runda, gdy skończyli wszyscy. Gry bez zegara: `GameShell goal`.
- Matma, Stroop, „Ile ich?” i Klikacz trwają do końca paska. Klikacz: licznik pod groszkiem, bez wyróżnień. „Ile ich?”: najwyżej 10 świetlików, rundy do końca czasu, wynik = ile trafionych (więcej = lepiej).
- Ładowanie minigry (opis + pasek przed 3-2-1) trwa 8 s: `0012_loading.sql` (ponowne 0004 cofa) i `TIMING.instructionsMs`.
- Paski, które się zapełniają: `client/src/ui/TimedBar.tsx` (animacja CSS), nie szerokość liczona w Reakcie — spóźniała się i urywała przed końcem.
- Matma: wybór z dwóch wyników, 100 różnych działań, pomyłka = −1 (inaczej opłaca się klikać na ślepo).
- Balans na Liściu i Rzut do Strąka (baza: `0013_balans_rzut.sql`): fizyka bez rysowania w `shared/src/balans.ts` i `rzut.ts`, stały krok 1/120 s (`fixedstep.ts`; `dsin` zamiast `Math.sin`, bo przeglądarki różnią się na ostatnim miejscu). Zdarzenie dotyku najpierw dolicza fizykę do swojej chwili. Canvas i tło: `games/kit/scene.ts`; groszek = `<Pea>` przesuwany stylem, bez re-renderów. Groszek nie ma rąk → panika = drżenie i wąs. Trudność Balansu: `g`, `moth`, `tire` w `balans.ts` (dobry gracz dotrwa minuty w ok. 4 próbach na 10). Wynik pokazuj przez `formatScore`.
- Ekran ładowania: `client/src/screens/loading/` (tylko wyświetla), postęp liczy `useAppBoot()` w `lib/boot.ts`: assety z `assets.manifest.ts` + sesja, kanał na żywo, znajomi (zgłasza `BootReport` w `App.tsx`). Błąd po 10 s ciszy; sam kanał na żywo nie blokuje wejścia (4 s). Odświeżenie w trakcie bitwy pomija animację. Ogródek montuje się dopiero po zamknięciu strąka. Rączki groszka są TYLKO na tym ekranie. Wskazówki (`TIPS`) muszą zgadzać się z zasadami z tego pliku. Podgląd: katalog → „Pokaż ekran ładowania”.
- Fonty w `index.html` mają `media="print"` + `onload`, żeby nie wstrzymywały pierwszego obrazu.
- Ikony gier PNG: `client/src/assets/games/icon_<id>.png` (brak = SVG).
- Literki usunięte z klienta; w bazie zostaje wyłączony wiersz (wskazują na niego dawne rundy).
- Wydajność: duże warstwy SVG tła są nieruchome w środku (animacja w nich przerysowuje cały ekran); w trakcie gry tło stoi (`world/calm.ts`); ruch spoczynkowy groszka w `pea/pea.css`, nie w Motion; cząsteczki kopiują `fx/glowSprite.ts`; bez `backdrop-filter` i bez `filter: blur` zmienianego co klatkę.
- `BattleScreen` przerysowuje się przy zmianie fazy (`usePhase`), nie co 100 ms; element minigry jest stały przez całą rundę. Nie dodawaj tam `useServerNow`.

## Publikacja
- Ikona aplikacji (grafika użytkownika): `client/public/` (`icon-*.png`, `favicon.png` w ciaśniejszym kadrze, `manifest.webmanifest`).
- Repo: https://github.com/KubaGrochowski/grochu-games (publiczne), strona: https://kubagrochowski.github.io/grochu-games/. Push do `main` = automatyczna publikacja (`.github/workflows/pages.yml`).
- Adres i klucz publiczny Supabase są w zmiennych repozytorium (Actions → Variables). `service_role` nigdy nie trafia do repo ani do zmiennych.
- Logowanie: e-mail + hasło (DECYZJA użytkownika, bez Google). Wymaga wyłączonego „Confirm email” w Supabase → Auth → Email, bo wbudowana poczta nie wysyła maili do znajomych. „Nie pamiętam hasła” wysyła link, więc znajomym zadziała dopiero po podłączeniu własnego SMTP. Zmiana hasła: koło zębate → „Zmień hasło” (`auth/PasswordModal.tsx`).
