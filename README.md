# Grochu Games

Webowa gra dla 2–5 znajomych: pojedynki w losowe minigry, 5 rund, podium i skrzynki z ubrankami dla groszka.

**Zagraj: https://kubagrochowski.github.io/grochu-games/**

## Uruchomienie u siebie

```
npm install
npm run dev
```

Gra działa na http://localhost:5173. Tryb bez konta i bazy: http://localhost:5173/?demo

Do prawdziwej bazy potrzebny jest projekt Supabase: skopiuj `client/.env.example` do `client/.env.local`, uzupełnij adres i klucz publiczny, a w SQL Editor uruchom po kolei pliki z `supabase/migrations/` i na końcu `supabase/seed_items.sql`.

## Publikacja

Każdy push do `main` buduje grę i wrzuca ją na GitHub Pages (`.github/workflows/pages.yml`).
