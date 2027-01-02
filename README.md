# Gwiezdna Dolina · Skok po tęczę 3D

Jednoosobowa gra przeglądarkowa z kamerą za jednorożcem. Jednorożec biegnie 500 metrów przez bajkową dolinę do zamku. Na mecie hamuje, obraca się do gracza i świętuje; przycisk „Jeszcze raz” pojawia się po 3 sekundach, żeby przypadkowe stuknięcie nie przerwało zabawy. Nie ma limitu czasu ani przegranej. Gracz skręca na boki i skacze. Złota gwiazdka daje 1 punkt, różowa wymaga skoku i daje 3 punkty. Rekord jest zapisywany lokalnie w przeglądarce.

Faktury trawy, ścieżki, kory, liści, kamieni, drewna i sierści są malowane przez sam kod gry przy wczytaniu, więc nie ma plików z obrazami ani pobierania z sieci; wczytywanie trwa dzięki temu chwilę dłużej. Kora, deski, skały, ścieżka i mur zamku mają mapy normalnych (także liczone w kodzie), róg jest spiralny, kopyta wypolerowane, woda faluje, a trawa i liście kołyszą się na wietrze. Złoto, gwiazdki i kryształy błyszczą, sierść ma satynowy, a grzywa i ogon jedwabisty połysk, kamienie i drewno przy wodzie są mokre, a przez płytką wodę widać dno. Szorstkość i metaliczność każdej powierzchni ustawia się w jednej tabeli: `dist/materials.js`. Zakamarki są delikatnie, barwnie zacienione: pod drzewami, krzewami, skałami, domkami i mostami, w kępach kwiatów i trawy, a na jednorożcu pod grzywą, przy nogach i pod każdym kopytem (siły cieni: tabela `SHADE` w tym samym pliku).

Akcja dzieje się późnym popołudniem: niebo przechodzi od błękitu do brzoskwiniowego horyzontu, są na nim puszyste obłoki, góry i blada tęcza nad doliną, a niskie słońce świeci trochę z lewej strony trasy (tarczę widać w menu w poziomie i na mecie). Niebo też jest malowane w kodzie, a dalekie drzewa i bramy rozpływają się w jego barwie.

Na słabszym telefonie gra po kilku sekundach biegu sama upraszcza grafikę (rozgrywka się nie zmienia): wyłącza mapy normalnych, wiatr, cienie na łące (zacienienie brył, jednorożca i pod kopytami zostaje), połysk świata (zostaje tylko przyciemnienie przy wodzie), rogu, kopyt i włosia, a wodę rysuje prościej, bez dna. Do testów można wymusić poziom, dopisując do adresu `?quality=low` albo `?quality=high`.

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

## Model konia i licencja

Model konia: „Bay Horse” by [vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), zmieniony. Ten sam podpis jest widoczny w menu gry. Szczegóły zmian: `assets/CREDITS.md`.

## Zawartość

- `dist/` zawiera całą grę. Pliki można edytować bezpośrednio. Do grania nie ma procesu budowania ani instalacji npm.
- `dist/horse-data.js` (około 0,9 MB) to model konia zapisany jako zwykły skrypt, żeby gra działała po otwarciu z dysku. Nie edytuj go ręcznie: powstaje z `assets/bay-horse-CC-BY-4.0.glb` przez `tools/build-horse.js` (jak uruchomić, opisuje nagłówek skryptu).
- `AGENTS.md` opisuje kod, kierunek prac i ograniczenia testów.
- `tests/smoke.cjs` to dodatkowy test logiki. Do uruchomienia gry nie potrzeba Node.js.

Kod gry pochodzi z pierwszego wydania 3D z 1 stycznia 2027, rewizja `b9ea8a5e42bdb4793f96726e107a42477f33f20d`. Od tego czasu katalog `dist/` rozwinięto (nowy model jednorożca, krajobraz, meta, malowane faktury, mapy normalnych, woda, wiatr, wykończenia powierzchni, zacienienie oraz niebo i światło). Archiwum pomija historię Git i identyfikator prywatnego hostingu. Licencja MIT w `dist/three.LICENSE.txt` dotyczy biblioteki Three.js, a CC BY 4.0 w `dist/horse.LICENSE.txt` modelu konia. Archiwum nie ustanawia odrębnej licencji dla gry.
