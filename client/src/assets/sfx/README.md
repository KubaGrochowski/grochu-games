# Nagrania zamiast syntezy

Gra domyślnie syntezuje wszystkie dźwięki (`client/src/lib/sfx.ts`). Żeby podmienić któryś na nagranie, wrzuć tu plik
`<nazwa>.mp3` (też `.ogg`, `.wav`, `.m4a`) — bez zmian w kodzie.

Nazwy: `pop`, `tick`, `ding`, `whoosh`, `thud`, `go`, `sparkle`, `clack`, `reveal`, `boing` (mina), `challenge` (wyzwanie), `creak` (skrzypienie), `whistle` („fiuu”), `win`, `lose`.

Krótko (do 1 s, fanfary do 2 s), cicho na początku pliku = opóźnienie w grze — przytnij ciszę. Tylko dźwięki, do których masz prawa.
`.mp3` i `.m4a` działają wszędzie; `.ogg` nie zadziała na starszych iPhone'ach.
