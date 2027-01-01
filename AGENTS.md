# Przejęcie projektu Gwiezdna Dolina

Rozwijasz wyłącznie wersję 3D TPP. Właściciel chce poprawić grafikę i wrażenia z gry. Zacznij od uruchomienia wersji bazowej według README.md. Rozmawiaj z właścicielem po polsku.

## Co zachować

- Familijna gra dla dzieci w wieku około 4–7 lat. Uniwersalny tytuł i bohaterowie, bez personalizowania pod jedno dziecko.
- Kamera podąża za postacią. Automatyczny galop, skręcanie i skok dają się obsłużyć dwoma kciukami. Po ominięciu gwiazdki gracz biegnie dalej.
- Pion i poziom na telefonie, komputer z padem i telewizorem, klawiatura. Duże elementy i czytelna trasa. Gra obsługuje pierwszy wykryty pad.
- Styl bajkowy, jasne kolory, kremowy jednorożec, fioletowo-różowa grzywa i ogon, złoty róg i kopytka, turkusowa chusta. Interfejs po polsku.
- Statyczne pliki i lokalne zasoby. Wersja bazowa generuje modele oraz krótkie efekty dźwiękowe w kodzie. Nie ma osobnych plików GLB, tekstur, nagrań ani muzyki.

## Mapa kodu

| Plik lub symbol | Rola |
| --- | --- |
| dist/index.html | HTML, CSS, HUD, ikony SVG, menu, przyciski dotykowe. Ładuje skrypty klasyczne w kolejności three.min.js, lite.js, game.js. |
| dist/game.js, pony, body, legs, tail, strand | Model jednorożca. Funkcja merge łączy nieruchome siatki, ruchome części zostają osobnymi grupami. |
| path, yaw, tree, field, rainbowCols | Oś trasy, drzewa, domki, łąka, chmury i tęczowe bramy. Oś Y jest skierowana w górę, bieg odbywa się w kierunku ujemnej osi Z. |
| newTrail, step | Pozycje gwiazdek, ruch, fizyka skoku i punktacja. Układ jest stały. Zmienna blue wskazuje obecnie różowy materiał. |
| resize, ui, stick, poll, begin, pause | Orientacja ekranu, sterowanie, wykrywanie pada i stany home, run, pause, end. |
| frame, render | Aktualizacja ruchu, animacja, kamera i rysowanie sceny. Fizykę dzieli się na kroki do 1/90 s. |
| unlock, fx | Web Audio. Rekord zapisuje się osobno w localStorage.galopBest. |
| dist/lite.js | Uproszczone rysowanie Canvas 2D przy braku WebGL. Korzysta z tej samej kamery, stanu i danych modelu. |
| dist/three.min.js | Lokalna biblioteka Three.js r160 z paczki 0.160.1. Zachowaj dołączoną licencję. |

## Proponowana pierwsza iteracja

1. Porównaj ujęcia przed i po zmianach w pionie 390 × 844 i poziomie 1920 × 1080. Sprawdź najbliższą gwiazdkę przed skokiem i na jego szczycie.
2. Popraw sylwetkę kucyka widzianego od tyłu, płynność galopu, układ grzywy, ogona i chusty. Wygładź przejścia między częściami modelu. Zachowaj odrębne grupy animowane.
3. Nadaj łące głębię przez delikatniejsze światło, cienie kontaktowe i bardziej zróżnicowaną roślinność. Sprawdź, czy złote gwiazdy nadal wyróżniają się na jasnej drodze.
4. Porównaj płynność na telefonie przed zwiększeniem liczby obiektów. Kierunki graficzne są propozycjami do uzgodnienia z właścicielem.

## Pułapki i sprawdzenie

- Kamera ma odrębne parametry dla pionu i poziomu. W trakcie zmiany orientacji wynik i czas mają pozostać bez zmian.
- Prędkość 9,6 jednostki/s i 60 sekund dają 576 jednostek. Na trasie jest 96 gwiazdek w odstępach po 6 jednostek, co szósta jest różowa. Przy zmianie tempa lub czasu przelicz długość trasy, rozstaw i zasięg dekoracji.
- Przed scaleniem modelu tryb uproszczony zbiera geometrię do liteParts. Zmiana modelu lub kolejności skryptów może uszkodzić tę ścieżkę. W konsoli komunikat „Tryb uproszczony” oznacza, że nie udało się utworzyć renderera WebGL.
- Test z katalogu projektu wymaga tylko Node.js. Uruchom go poleceniem `node tests/smoke.cjs`. Używa rzeczywistych obiektów Three.js, podstawionego renderera i symulowanych wejść. Po refaktoryzacji symboli globalnych zaktualizuj test.
- W wersji bazowej sprawdzono w przeglądarce widok uproszczony. Pełny obraz WebGL, dźwięk i opóźnienie na fizycznym telefonie lub padzie wymagają sprawdzenia. Zweryfikuj też przytrzymanie kierunku podczas skoku, odłączenie pada, pauzę po utracie fokusu i ponowną rundę.
