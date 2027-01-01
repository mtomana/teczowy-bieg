# Gwiezdna Dolina · Skok po tęczę 3D

Jednoosobowa gra przeglądarkowa z kamerą za jednorożcem. Jednorożec biegnie 500 metrów przez bajkową dolinę do zamku. Na mecie hamuje, obraca się do gracza i świętuje; przycisk „Jeszcze raz” pojawia się po 3 sekundach, żeby przypadkowe stuknięcie nie przerwało zabawy. Nie ma limitu czasu ani przegranej. Gracz skręca na boki i skacze. Złota gwiazdka daje 1 punkt, różowa wymaga skoku i daje 3 punkty. Rekord jest zapisywany lokalnie w przeglądarce.

Na słabszym telefonie gra po kilku sekundach biegu sama upraszcza grafikę (rozgrywka się nie zmienia). Do testów można wymusić poziom, dopisując do adresu `?quality=low` albo `?quality=high`.

## Uruchomienie

Rozpakuj całe archiwum. Możesz otworzyć `dist/index.html` bezpośrednio w przeglądarce. Do testów pada polecam uruchomienie serwera lokalnego z katalogu zawierającego ten plik README.

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Otwórz [grę na tym komputerze](http://127.0.0.1:8080/). W Windows z programem uruchamiającym Python możesz użyć `py -m http.server 8080 --bind 127.0.0.1 --directory dist`. Serwer nasłuchuje tylko na komputerze lokalnym. Do sprawdzenia na telefonie możesz użyć własnego hostingu statycznego HTTPS z zawartością `dist/`.

| Urządzenie | Skręcanie | Start i skok | Pauza |
| --- | --- | --- | --- |
| Telefon | Drążek po lewej | Graj, potem Skok | Ikona pauzy |
| Pad Xbox | Lewa gałka lub krzyżak | A | Menu |
| Klawiatura | ← → lub A i D | Spacja | P |

W razie potrzeby kliknij stronę i wciśnij A na padzie. Klawisz F przełącza pełny ekran, a M wycisza efekty. Niektóre przeglądarki odblokowują dźwięk dopiero po kliknięciu lub naciśnięciu klawisza.

## Zawartość

- `dist/` zawiera całą grę. Pliki można edytować bezpośrednio. Nie ma procesu budowania ani instalacji npm.
- `AGENTS.md` opisuje kod, kierunek prac i ograniczenia testów.
- `tests/smoke.cjs` to dodatkowy test logiki. Do uruchomienia gry nie potrzeba Node.js.

Kod gry pochodzi z pierwszego wydania 3D z 1 stycznia 2027, rewizja `b9ea8a5e42bdb4793f96726e107a42477f33f20d`. Od tego czasu katalog `dist/` rozwinięto (nowy model jednorożca, krajobraz i meta). Archiwum pomija historię Git i identyfikator prywatnego hostingu. Licencja MIT w `dist/three.LICENSE.txt` dotyczy biblioteki Three.js. Archiwum nie ustanawia odrębnej licencji dla gry.
