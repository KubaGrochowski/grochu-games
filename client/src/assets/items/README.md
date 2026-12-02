# Grafiki dodatków (PNG)

Wrzuć tu plik `<id przedmiotu>.png`, np. `hat_acorn.png` — gra użyje go zamiast rysunku SVG
(Szafa, skrzynki, groszek). Nic więcej nie trzeba zmieniać; usunięcie pliku przywraca SVG.

- kwadrat 512×512, **przezroczyste tło**, przedmiot na środku, ok. 4% marginesu, najlepiej do 150 kB
- nazwy: `hat_acorn`, `hat_leaf`, `glasses_pixel`, `lantern`, `leaf_wings`
- widok z przodu, sam przedmiot (bez groszka), gruby ciemny kontur `#0E0D12`
- jeśli PNG siedzi krzywo na groszku: rozmiar i przesunięcie w `client/src/pea/anchors.ts` (`LAYER_FIT`)
- bez logotypów i postaci z istniejących marek i gier
