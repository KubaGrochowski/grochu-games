# GROCHU GAMES — specyfikacja

> Jedyne źródło prawdy. Wcześniejsze wersje specu (style „Groszkowy Arcade”, „Wojna w Ogródku”, neon, drewno, Luckiest Guy, modele 3D) są nieaktualne.
> Sekcja 2 oryginalnego dokumentu (prompty do grafik AI, dźwięki) jest instrukcją dla autora — nie dla kodu — i trzyma ją autor.

## 1. Opis

Budujemy **Grochu Games** — webową grę multiplayer, w której gracze wyzywają znajomych na pojedynki (2–5 osób). W każdej rundzie losowana jest jedna minigra, w którą grają wszyscy jednocześnie. Mecz = 5 rund, punkty za miejsce, na końcu podium. Za punkty z gier kupuje się skrzynki z kosmetykami do personalizacji swojego groszka.

**Nie ma lobby ani kodów pokojów.** Gracze widzą się w grze dzięki systemowi połączeń (znajomych).

### 1.1 Koncept wizualny — „Nocny Ogródek”

Minimalistyczny, nastrojowy styl 2D: ciemne, przygaszone tło, ręcznie rysowana kreska, proste kształty, miękkie światło i świetliki. Klimat uroczy i odrobinę melancholijny — cicha, nocna grządka, na której małe groszki toczą pojedynki.

**Groszki:** małe, idealnie okrągłe, zielone ciałka z jaśniejszą górą i cieniem u dołu. Dwa duże, pełne, czarne owalne oczy (bez źrenic), **bez ust**. Z czubka głowy wyrasta jeden cienki, zakręcony wąs grochu. Dwie bardzo cienkie, czarne nóżki. Wokół sylwetki delikatna poświata. Emocje wyrażane **wyłącznie kształtem oczu**, ruchem ciała i cząsteczkami (patrz 1.6).

**Ważne:** groszek jest w 100% oryginalną postacią. Nie może przypominać żadnej istniejącej postaci z gier — jego wyróżnikiem jest okrągłe zielone ciało i zakręcony wąs grochu.

**Świat:** nocny ogródek widziany od strony ziemi — sylwetki wysokich łodyg i liści na tle ciemnego nieba, korzenie, kamyki, świecące grzybki, latarenki z robaczkami świętojańskimi, mgła przy ziemi.

### 1.2 Design system

**Kolory interfejsu (UI/UX) — biało-czerwone z jasnoszarymi detalami:**
```css
--ui-white:      #FFFFFF;  /* panele, karty, przyciski drugorzędne */
--ui-offwhite:   #F6F6F7;  /* wnętrza paneli, tła list */
--ui-gray-1:     #E9E9EC;  /* separatory, wewnętrzne ramki, nieaktywne zakładki */
--ui-gray-2:     #D3D3D8;  /* obramowania, tory pasków postępu */
--ui-gray-3:     #9A9AA3;  /* ikony nieaktywne, podpisy */
--ui-red:        #E5262E;  /* kolor główny: BATTLE, aktywna zakładka, wstęgi, akcje */
--ui-red-dark:   #A8141B;  /* cień i kontur czerwonych przycisków */
--ui-red-light:  #FF5A5F;  /* połysk na czerwonych elementach, hover */
--ui-text:       #1E1E24;  /* tekst na białym */
--ui-text-light: #FFFFFF;  /* tekst na czerwonym — z konturem --ui-red-dark */
```
Interfejs jest jasny i czysty i leży **na ciemnym, nastrojowym tle świata gry** — mocny kontrast: UI czytelne, groszki i tło zachowują nocny klimat.

**Kolory świata gry i postaci:**
```css
--bg-deep:     #1C1B24;  /* tło — grafitowy granat */
--bg-mid:      #262531;  /* warstwy tła, panele */
--surface:     #302F3C;  /* karty, przyciski drugorzędne */
--outline:     #0E0D12;  /* kontur postaci i elementów */
--pea:         #8FBF5A;  /* ciało groszka */
--pea-light:   #C7E39A;  /* górne światło groszka */
--pea-shadow:  #4F7A34;  /* cień groszka */
--glow:        #E8F5C8;  /* poświata, aktywne elementy */
--firefly:     #F2D16B;  /* świetliki, punkty, waluta, zwycięstwo */
--mist:        #6E8FAE;  /* info, timer, akcent chłodny */
--rose:        #C46A7A;  /* przegrana, błąd */
--text:        #E9E6EE;
--text-dim:    #8D8A99;
/* rzadkość */
--r-common:    #8D8A99;
--r-rare:      #6E9FD1;
--r-epic:      #A784D6;
--r-legendary: #F2D16B;
```

**Styl UI/UX:** układ i „feeling” jak w mobilnych grach battle/arena: duże, mięsiste przyciski, gruby tekst z konturem, górny pasek zasobów, dolny pasek zakładek z wielkim przyciskiem walki na środku, panele z nagłówkami-wstęgami, wszystko reaguje na dotyk. Kolorystyka UI — biel, czerwień, jasne szarości; ciemne kolory tylko w tle świata i na postaciach. Żadnych grafik ani logotypów z istniejących gier.

**Typografia (Google Fonts):**
- Nagłówki, przyciski, liczby, odliczanie: **Lilita One**. Na czerwonym: biała z konturem `--ui-red-dark` (`-webkit-text-stroke: 2–3px`, `paint-order: stroke fill`) i twardym cieniem `0 3px 0 var(--ui-red-dark)`. Na białym: `--ui-text`, bez konturu. Na ciemnym tle gry: biała z konturem `--outline`.
- Tekst UI: **Nunito** (700/800).
- Wyniki, timery, waluta: `font-variant-numeric: tabular-nums`.

**Komponenty:**
- **Przyciski „chunky”:** zaokrąglenie 14–18px, pionowy gradient (jaśniejszy u góry), cienki połysk przy górnej krawędzi, twardy dolny cień (`box-shadow: 0 5px 0 <ciemniejszy>`). Po wciśnięciu zjeżdżają w dół, cień maleje, lekkie spłaszczenie. Warianty:
  - **czerwony (główny):** `--ui-red-light` → `--ui-red`, kontur i cień `--ui-red-dark`, biały tekst,
  - **biały (drugorzędny):** `--ui-white` → `--ui-gray-1`, kontur i cień `--ui-gray-2`, tekst `--ui-text`,
  - **szary (nieaktywny):** `--ui-gray-1`, tekst `--ui-gray-3`, bez cienia.
- **Panele:** białe, zaokrąglenie 18px, obramowanie 2px `--ui-gray-2`, wewnętrzna ramka/separatory `--ui-gray-1`, miękki cień, u góry **czerwona wstęga-nagłówek** z białym tytułem w Lilita One. Otwierają się z „podskokiem” (0.8 → 1.05 → 1).
- **Zakładki:** białe kafelki z jasnoszarą ikoną i podpisem; aktywna czerwona z białą ikoną, uniesiona wyżej. Dolny pasek biały z górną jasnoszarą linią.
- **Górny pasek i liczniki:** białe kapsułki z jasnoszarym obramowaniem, ikona po lewej, czerwony „+” po prawej.
- **Wiersze listy znajomych:** białe, jasnoszare separatory; zaznaczony ma czerwoną ramkę i czerwony ✓.
- **Karty przedmiotów:** ciemne tło, ramka i poświata w kolorze rzadkości; legendarne otoczone krążącymi świetlikami.
- **Powiadomienia:** czerwona kropka z liczbą na rogu ikony/zakładki, lekko pulsuje.
- **Mikrointerakcje:** każdy tap = bounce + dźwięk; każda nagroda leci do swojego licznika i licznik „podskakuje”.

### 1.3 Ekrany

1. **Ekran główny — „Polana Pojedynków”**
   ```
   ┌─────────────────────────────────────────┐
   │ [awatar+nick+poziom]   [✦ 1240 +]  [⚙]  │  ← górny pasek
   │  ┌─────────┐               ┌──────────┐ │
   │  │  TWÓJ   │               │ZNAJOMI   │ │
   │  │ GROSZEK │               │[Online][Wszyscy][Zapr.]│
   │  │ (duży,  │    ╭─────╮    │ ○ Ola  🟢 │ │
   │  │ na      │    │WKURZ│    │ ○ Bartek🟢│ │
   │  │ kamyku) │    │GROSZ│    │ ○ Maja 🎮 │ │
   │  │[Szafa]  │    ╰─────╯    │ ○ Tomek ⚫│ │
   │  └─────────┘               └──────────┘ │
   │               ╔═════════╗               │
   │               ║   ⚔️    ║               │  ← BATTLE
   │               ║ BATTLE  ║               │
   │               ╚═════════╝               │
   │ [Skrzynki] [Szafa]  [ ⚔ ]  [Znajomi] [Ranking] │
   └─────────────────────────────────────────┘
   ```
   - **Górny pasek:** awatar (głowa groszka), nick, poziom; licznik **Świetlików** z „+” do skrzynek; ustawienia.
   - **Lewa strona:** Twój groszek duży, na kamyku, ze wszystkimi kosmetykami, idle. Tap = losowa mina. Pod nim przycisk „Szafa”.
   - **Prawa strona — panel Znajomi** z zakładkami: **Online** (zielona kropka; w grze = ikona pada, nieaktywni), **Wszyscy** (offline wyszarzeni, śpiący groszek: oczy jako poziome kreski), **Zaproszenia** (otrzymane + wyszukiwarka po nicku/tagu + link-zaproszenie; czerwona kropka z licznikiem). Wiersz: miniatura groszka, nick, status. Tap = zaznaczenie do bitwy (✓); przytrzymanie = karta gracza.
   - **Środek — Wkurzony Groszek (maskotka)** nad BATTLE: drży ze złości, co kilka sekund tupie albo „parska” (chmurka). Po zaznaczeniu znajomych obraca się w stronę panelu. Tap = podskok i większa złość.
   - **Przycisk BATTLE:** największy element, czerwony, biały napis, biała obwódka, ikona **dwóch skrzyżowanych mieczy**. Pulsuje poświatą. Pod napisem „Wybrano: 2 znajomych” / „Wybierz znajomych”. Brak zaznaczonych → otwiera wybór znajomych online. Zaznaczeni → wysyła zaproszenia; przycisk zmienia się w odliczanie 30 s z groszkami zaproszonych, które „zapalają się” po przyjęciu.
   - **Dolny pasek:** Skrzynki · Szafa · **⚔ (Bitwa — większa, wystająca)** · Znajomi · Ranking. Przełączanie przesuwa ekran w bok (swipe też).
   - **Tło:** nocna polana — okrągła arena z płaskich kamieni, gigantyczne łodygi grochu i liście (sylwetki), wielki księżyc za mgłą, snop światła na środek areny, dwie latarenki ze świetlikami, świecące grzybki, mgła. 3 warstwy parallaxy (przechylenie telefonu), unoszące się świetliki, spadające liście.
2. **Karta gracza** — groszek znajomego duży, statystyki (bilans pojedynków, ulubiona kategoria), przycisk **BATTLE**.
3. **Znajomi (pełny ekran)** — wyszukiwanie po nicku albo tagu (`Kuba#4821`), zaproszenia wysłane/otrzymane, akceptuj/odrzuć, usuń, link-zaproszenie. **Ranking** — wśród znajomych (wygrane bitwy w tym tygodniu), Ty podświetlony.
4. **Bitwa** — intro (groszki wchodzą do strąka) → ruletka → minigra → wyniki rundy → … → podium → „Rewanż” / „Do ogródka”.
5. **Szafa** — duży podgląd na kamyku + sloty (1.6). Zmiana widoczna od razu dla znajomych.
6. **Skrzynki** — kupowanie i otwieranie za Świetliki.

### 1.4 Animacje

Biblioteki: **Motion** (UI i postacie), **canvas** (cząsteczki, minigry), **Howler.js** (dźwięk). Opcjonalnie **Rive**.

Zasady: ruch miękki (sprężyny stiffness ~200, damping ~20, łagodne ease-in-out). **Idle groszka:** unoszenie 2–3px / 3 s, kołyszący się wąs, mruganie co 3–7 s. Delikatne squash & stretch. **Światło jako nagroda:** sukces = rozbłysk + świetliki; porażka = poświata gaśnie, groszek się przygarbia. `prefers-reduced-motion` → tylko krótkie fade'y.

Sceny:
1. Znajomy wchodzi online — wiersz wjeżdża na górę, miniatura zapala się, zielona kropka „pyka”.
2. Zaproszenie do bitwy — z góry panel ze wstęgą „WYZWANIE!”, groszek wyzywającego (zadziorne oczy), pasek 30 s `--ui-red`, „Przyjmij” / „Nie teraz”.
2b. BATTLE — pulsuje; miecze co ~5 s „ścierają się” z iskrą. Tap: bounce, błysk, maskotka podskakuje.
3. Intro bitwy — strąk się otwiera, groszki wskakują, każdy pokazuje minę.
4. **Ruletka** — bęben z żetonami minigier w ramie z korzeni, podświetlony od środka; szybkie przewijanie z rozmyciem, zwalnianie ~3 s, fake-out, stop z rozbłyskiem i falą świetlików. Groszki patrzą na bęben.
5. Odliczanie 3-2-1-GO — rozbłysk i gaśnięcie; „GO!” w `--pea` z falą światła.
6. Koniec rundy — paski wypełniają się światłem, groszki na pozycje, `+10`/`+6` w `--firefly`.
7. Podium — trzy kamienie, groszki wskakują 3→1, korona ze świetlików nad zwycięzcą; przegrani smutni.
8. Otwieranie skrzynki — 1.7.
9. Feedback w minigrach — trafienie: rozbłysk + świetliki; błąd: przygaszenie ekranu i drgnięcie.

### 1.5 Grafika postaci — 2D w warstwach

- **Bez 3D.** Warstwy (SVG/PNG): cień → nóżki → ciało → wąs → oczy → dodatki.
- Oczy w SVG (płynna zmiana kształtu ścieżki).
- Ciało: okrąg z gradientem `--pea-light` → `--pea` → `--pea-shadow`, kontur `--outline`, lekko nieregularny.
- Dodatki: warstwy PNG z punktami zaczepienia `head_top`, `face`, `hand`, `neck`, `back` (względem środka).
- Skiny zmieniają gradienty/teksturę ciała.
- `<Pea look={...} emote={...} size={...} />` używany wszędzie.
- Do czasu grafik: groszek w całości w SVG, dodatki jako proste kształty.

### 1.6 Personalizacja — sloty

| Slot | Co to jest | Gdzie widać |
|---|---|---|
| Skin | wygląd ciała | wszędzie |
| Mina | kształt oczu + animacja + cząsteczki; intro, podium, ręcznie w wynikach rundy | bitwa, karta gracza |
| Głowa | czapki, korony, opaski | wszędzie |
| Twarz | okulary, maski | wszędzie |
| Ręka | zegarki, bransolety | wszędzie |
| Szyja | łańcuchy, szaliki, muszki | wszędzie |
| Plecy | plecaki, peleryny, skrzydła | wszędzie |

**Miny:** Spokój (pełne owalne oczy) · Radość (łuki w górę, podskok, świetliki) · Smutek (górna część oczu ścięta ukośnie w dół, łza, przygarbienie) · Pewniak (jedno oko zmrużone do połowy, przechylenie) · Złość (oczy ścięte ukośnie od wewnątrz, drżenie, chmurka) · Szok (małe kółka, podskok, wąs się prostuje).

Start: skin „Klasyczny groszek”, miny „Spokój” i „Radość”, jedna losowa pospolita czapka.

### 1.7 Ekonomia i skrzynki

> Zakładka „Skrzynki” to teraz „Sklep” — patrz [sklep.md](sklep.md).

**Waluta: Świetliki.** Za bitwę: suma punktów z rund (10/6/4/2/1) = Świetliki. Bonus +20 za wygraną, +10 pierwsza bitwa dnia, +5 rewanż. Limit dzienny 600. Ten sam skład: po 10 bitwach w dobie nagroda o połowę.

**Skrzynki** (tylko za Świetliki, **bez prawdziwych pieniędzy**):

| Skrzynka | Cena | Pospolity | Rzadki | Epicki | Legendarny |
|---|---|---|---|---|---|
| Strączek | 150 | 65% | 27% | 7% | 1% |
| Złoty Strąk | 450 | 30% | 45% | 20% | 5% |

- Szanse widoczne w UI. Duplikat → Świetliki: 30 / 80 / 200 / 600.
- Pity: 20 skrzynek bez epickiego+ → następna gwarantuje epicki.
- Losowanie wyłącznie na serwerze (kryptograficzny RNG), wynik zapisany przed animacją.

**Animacja:** strąk w ciemności ze świecącym konturem → 3 tapnięcia (drżenie, światło przez szew, przy rzadszych w kolorze rzadkości) → otwarcie, przedmiot unosi się w świetlikach, obraca, opada → legendarny: pełne zaciemnienie, złoty rozbłysk → „Załóż teraz” / „Do szafy”; duplikat rozpada się na świetliki lecące do licznika.

### 1.8 Pierwsza piątka dodatków

| id | Nazwa | Slot | Rzadkość | Opis |
|---|---|---|---|---|
| `watch_rolgrosz` | Rolgrosz | Ręka | Legendarny | Złoty zegarek z groszkiem na tarczy, przebiegający błysk; na podium groszek zerka. |
| `glasses_pixel` | Pikselowe Okulary | Twarz | Epicki | Czarne pikselowe okulary; przy wygranej rundzie zjeżdżają na oczy. |
| `chain_pea` | Łańcuch Grochu | Szyja | Rzadki | Złoty łańcuch z medalionem-strąkiem, kołysze się. |
| `lantern` | Latarenka | Plecy | Rzadki | Latarenka na kiju z robaczkiem, ciepłe światło. |
| `leaf_wings` | Skrzydła z Liści | Plecy | Epicki | Półprzezroczyste liście-skrzydła, trzepoczą; na podium podlatuje. |

Typy w `/shared/src/items.ts` (`Slot`, `Rarity`, `Item`).

### 1.9 Zasady bitwy

- Wybierasz 1–4 osoby online → BATTLE → zaproszenie ważne 30 s. Start, gdy ≥1 przyjmie.
- 5 rund. Runda = ruletka (3 s) → instrukcja (2–3 s) → odliczanie → gra (10–60 s, wyścig bez limitu) → wyniki (5 s).
- Ta sama minigra dla wszystkich, bez powtórek w meczu.
- **Serwer losuje minigrę i seed** + `startAt` — identyczna plansza, ten sam start.
- Punkty za rundę = 3 × gracze z gorszym wynikiem + 1 × gracze z takim samym. Brak wyniku = 0 i ostatnie miejsce.
- Koniec: podium, Świetliki, „Rewanż” (wszyscy klikają) lub „Do ogródka”. Historia zapisywana.

**Minigry:**

| id | Nazwa | Mechanika | Wynik |
|---|---|---|---|
| refleks | Refleks | losowo zapala się świetlik → klik; falstart = kara | średnia z 5 prób (mniej lepiej); 3 s przerwy, zapala się po 2–4 s |
| celownik | Celownik | świetliki w miejscach z seeda, łap | kto pierwszy złapie 50; reszta wg liczby złapanych |
| simon | Simon | powtórz sekwencję 4 grzybków | sekwencje 4–8 w minutę, pomyłka = od początku; kto skończy 8, liczy się czas |
| matma | Matma | działania z seeda, klawiatura | poprawne w 30 s |
| ile | Ile ich? | świetliki 1 s, wpisz ile, 6 rund | suma błędów (mniej lepiej) |
| stroop | Stroop | wybierz kolor czcionki | poprawne w 30 s |
| literki | Literki | słowa z 7 liter (`/shared/words-pl.json`) | suma długości |
| klikacz | Klikacz | kliknięcia — groszek „ładuje” światło | kliknięcia w 10 s |
| balans | Balans na Liściu | tap lewo/prawo, nie spadnij z liścia (wiatr, podmuchy, ćmy z seeda) | czas w ms; kto dotrwa minuty: 60 000 + do 1000 za stanie na środku |
| rzut | Rzut do Strąka | proca: przeciągnij i puść, 8 rzutów, coraz dalej, losowy wiatr 1–5 | środek 3, brzeg 1, pudło 0 (0–24) w 60 s |

### 1.10 Architektura

- **Frontend:** Vite + React + TS, Motion, canvas, Howler. Vercel.
- **Konta i baza:** Supabase (Auth: magic link + Google; Postgres z RLS).
- **Serwer gry:** Node + TS + Socket.IO, autorytatywny (obecność, zaproszenia, bitwy, waluta, skrzynki), klucz serwisowy Supabase. Railway / Fly.io.
- **Monorepo:** `/client`, `/server`, `/shared`.

```
profiles      (id, nick, tag, swietliki, pity_counter, created_at)
connections   (requester_id, addressee_id, status: pending|accepted, created_at)
items         (id, slot, rarity, ...)
inventory     (user_id, item_id, obtained_at)
equipped      (user_id, slot, item_id)
battles       (id, created_at, finished_at)
battle_players(battle_id, user_id, place, points, currency_earned)
crate_opens   (id, user_id, crate, item_id, was_duplicate, created_at)
```
Walutę, inventory i crate_opens modyfikuje **tylko serwer**.

```ts
interface MiniGame {
  id: string; name: string; instructions: string; icon: string;
  durationMs: number; scoreDirection: 'higher' | 'lower';
  Component: React.FC<{ seed: number; startAt: number; onFinish: (score: number) => void }>;
}
```

**Eventy Socket.IO:**
```
presence:list        { friends: [{ id, status, look }] }
presence:update      { userId, status, look }
connection:request / connection:accept / connection:remove
battle:invite        { toUserIds }
battle:invited       { from, battleId, expiresAt }
battle:respond       { battleId, accept }
battle:start         { battleId, players }
round:spin           { gameId, seed, startAt }
round:submit         { score }
round:results        { ranking, pointsAwarded, totals }
battle:end           { podium, currencyEarned }
battle:rematch
crate:open           { crate }  →  crate:result { item, duplicate, refund, balance }
look:update          { equipped }
```
Serwer odrzuca wyniki spoza zakresu i po czasie; rate-limit na zaproszenia i skrzynki.

### 1.11 Kolejność pracy (po każdym etapie: jak przetestować)

1. Setup monorepo + design system + strona-katalog komponentów.
2. `<Pea />` w SVG: ciało, wąs, nóżki, oczy, idle, mruganie, 6 min.
3. Minigra **Refleks** offline + odliczanie 3-2-1-GO.
4. Supabase: konta, profile z nickiem i tagiem.
5. Połączenia: wyszukiwanie, zaproszenia, akceptacja, link-zaproszenie.
6. Ekran główny (Polana Pojedynków).
7. Zaproszenie do bitwy + synchronizacja rund.
8. Wyniki rundy, podium, zapis bitwy, waluta.
9. Ruletka z animacją i dźwiękiem.
10. Pozostałe 7 minigier.
11. Szafa: sloty, warstwy, broadcast wyglądu.
12. Skrzynki: serwerowe losowanie, duplikaty, pity, animacja.
13. Grafiki AI + 5 dodatków.
14. Polish: dźwięki, reduced-motion, mobile, test na 5 urządzeniach.

Zawsze: mobile-first, ≥60 fps w minigrach, cały tekst UI po polsku.
