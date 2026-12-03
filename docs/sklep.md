# Zadanie: zakładka „Sklep” z kalendarzem prezentów

> **Jak to zrobiono (różnice względem treści niżej, wynikają z wcześniejszych decyzji w `CLAUDE.md`):**
> - Nie ma serwera gry. „Serwer” = funkcje w bazie (`supabase/migrations/0015_shop.sql`): `shop_get`, `gift_claim(p_date)`, `crate_buy(p_crate)`, `open_crate(p_crate, p_open)`, `admin_gifts`, `admin_set_gift(p_date, p_rewards)`.
> - `ADMIN_USER_IDS` = tabela `admins` (wpisy tylko w SQL Editor). Strona admina: `#/admin/prezenty`.
> - Kolory i czcionka: leśne (brzoza + paproć, Baloo 2) zamiast biało-czerwonych i Lilita One.
> - Identyfikatory skrzynek w bazie zostają z polskimi znakami (`strączek`, `złoty_strąk`); typy nagród są bez nich (`straczek`, `zloty_strak`).

## Zmiana nazwy
Zakładka „Skrzynki” nazywa się teraz „Sklep” — w dolnym pasku, w kodzie (routy, komponenty, teksty), w górnym pasku („+” przy Świetlikach prowadzi do Sklepu). Ikona zakładki: `assets/ui/tab_shop.png` (jeśli brak → placeholder). Same skrzynki (Strączek, Złoty Strąk) i ich zasady z sekcji 1.7 zostają bez zmian.

## Układ ekranu Sklep (od góry)

```
┌───────────────────────────────┐
│        ŚRODA, 3 GRUDNIA       │  ← dzisiejsza data
│  🕕 Sklep odświeża się o 18:00 │  ← godzina odświeżenia
│     (za 1 h 28 min)           │
│ ┌───────────────────────────┐ │
│ │   KALENDARZ PREZENTÓW     │ │  ← wstęga
│ │ [pon][wt][ŚR][czw][pt]... │ │
│ │       [ ODBIERZ ]         │ │
│ └───────────────────────────┘ │
│ ┌───────────────────────────┐ │
│ │        STRĄCZEK           │ │
│ │      (strąk w 2D)         │ │
│ │  Masz: 2   [ OTWÓRZ ]     │ │
│ │  [ KUP ZA 150 ✦ ]         │ │
│ └───────────────────────────┘ │
└───────────────────────────────┘
```

### 1. Dzisiejsza data
- Na samej górze, duża: dzień tygodnia + dzień + miesiąc po polsku.
- Zawsze według strefy Europe/Warsaw, niezależnie od strefy telefonu.
- O północy zmienia się sama, bez odświeżania aplikacji.

### 2. Godzina odświeżenia sklepu
- Pod datą: „Sklep odświeża się o 18:00” + odliczanie na żywo („za 1 h 28 min”, a w ostatniej godzinie z sekundami).
- Odświeżenie codziennie o 18:00 Europe/Warsaw. Po 18:00 odliczanie pokazuje czas do 18:00 następnego dnia.
- O 18:00: krótka animacja odświeżenia (rozbłysk, świetliki) i ponowne pobranie oferty z serwera. Na razie oferta to tylko skrzynki — ale tak, żeby później dało się dodać dzienne oferty bez przebudowy.

### 3. Kalendarz prezentów
Poziomy pasek dni (przewijany palcem), wyśrodkowany na dzisiejszym dniu. Widać 2 dni wstecz, dzisiaj i wszystkie przyszłe dni, które mają już ustawiony prezent. Kafelek: skrót dnia tygodnia + numer dnia, ikona prezentu i ilość.

Stany kafelka:
- **dzisiaj, nieodebrany** — większy, wyróżniona ramka, delikatnie pulsuje i świeci; pod paskiem duży przycisk ODBIERZ,
- **odebrany** — jasnoszary, zielony ✓,
- **przegapiony** — wyszarzony, przekreślony, nie da się już odebrać,
- **przyszły** — z kłódką, widać co będzie,
- **dzień bez prezentu** — nie wyświetla się.

Czerwona kropka na zakładce „Sklep”, dopóki dzisiejszy prezent nie jest odebrany.

Odbieranie:
- Tylko dzisiejszy prezent (data Europe/Warsaw, zmiana o północy). Raz na gracza.
- Weryfikacja wyłącznie na serwerze; nagroda przyznana w jednej transakcji.
- Animacja: kafelek się otwiera, nagroda leci do swojego licznika — Świetliki do górnego paska, strączki do „Masz: X”.

Typy nagród: `swietliki`, `straczek`, `zloty_strak` — rozszerzalnie (później np. konkretny przedmiot).

### 4. Strączek do otwarcia
- duży strąk w 2D (`assets/battle/crate_basic.png`, placeholder jeśli brak), delikatnie świeci i lekko się kołysze,
- „Masz: X” — liczba nieotwartych Strączków,
- OTWÓRZ (wyszarzony, gdy X = 0) → animacja otwierania z sekcji 1.7,
- KUP ZA 150 ✦ → dodaje 1 Strączek do „Masz: X” (nie otwiera od razu); wyszarzony, gdy brak Świetlików,
- pod spodem analogiczny panel „Złoty Strąk” (450 ✦), zawsze widoczny.

## Backend
```
daily_gifts   (date DATE PRIMARY KEY, rewards JSONB, created_at)
gift_claims   (user_id, date, claimed_at, PRIMARY KEY (user_id, date))
user_crates   (user_id, crate TEXT, count INT, PRIMARY KEY (user_id, crate))
```
Klient ma tylko odczyt `daily_gifts` i swoich `gift_claims` / `user_crates`. Otwieranie zużywa skrzynkę z `user_crates` (nie pobiera Świetlików); kupno to osobna akcja.

```
shop:get            → { today, refreshAt, gifts: [{ date, rewards, state }], crates, balance }
gift:claim          → { rewards, balance, crates }
crate:buy  { crate }→ { crates, balance }
crate:open { crate }→ { item, duplicate, refund, balance, crates }
```

## Panel admina do kalendarza
- dostępny tylko dla kont z listy adminów (sprawdzane na serwerze, nie tylko ukrywane w UI),
- lista najbliższych 14 dni: data + ustawiony prezent,
- dodawanie / edycja / usuwanie prezentu na wybrany dzień: typ + ilość,
- nie da się edytować dni, które już minęły.

## Dane startowe
Dzisiaj 300 Świetlików, jutro 1 Strączek, pojutrze 2 Strączki (względem dnia uruchomienia, tylko gdy kalendarz jest pusty).

## Testy
1. Baza: `supabase/test/shop.test.ts` — podwójne odebranie, przeszłość i przyszłość, północ w Polsce z podmienionym zegarem, otwarcie przy 0 skrzynkach, uprawnienia, panel admina.
2. Odliczanie do 18:00: `shared/test/shop.test.ts`.
3. Katalog (`#/katalog` → „Sklep — dowolna data i godzina”): wszystkie stany kafelków.
