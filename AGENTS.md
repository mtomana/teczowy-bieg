# Przejęcie projektu Gwiezdna Dolina

Rozwijasz wyłącznie wersję 3D TPP. Właściciel chce poprawić grafikę i wrażenia z gry. Zacznij od uruchomienia wersji bazowej według README.md. Rozmawiaj z właścicielem po polsku.

## Zasady pracy (ustalone z właścicielem)

- Rozwijaj grę przyrostowo: jedna funkcja wizualna lub element rozgrywki naraz. Nie wdrażaj kolejnych kroków, dopóki właściciel wyraźnie o nie nie poprosi.
- Zawsze modyfikuj istniejący projekt. Nie pisz gry od nowa bez wyraźnego polecenia.
- Zachowaj wszystkie dotychczasowe funkcje, sterowanie i ulepszenia graficzne. Punktacja, tempo i układ gwiazdek pozostają bez zmian, chyba że krok dotyczy właśnie ich.
- Gra ma być grywalna po każdym kroku. Krok jest ukończony dopiero po testach z sekcji „Sprawdzenie każdego kroku”.
- Wspierane środowiska: przeglądarka na komputerze, także z padem, oraz Chrome na Androidzie.
- Gra pozostaje statyczną stroną w `dist/`, bez backendu.
- Każdy etap to osobny PR do gałęzi `main`. Gdy Bob (implementujący agent) skończy implementację i PR jest gotowy, dodaj w nim komentarz `@codex review`.

### Docelowy styl

- Dopracowana, stylizowana przygodowa gra 3D dla dzieci: miękkie, zaokrąglone bryły, żywe pastele, wyraziste postacie, filmowe światło.
- Prawdziwa geometria 3D i materiały PBR wszędzie tam, gdzie mają sens.
- Unikaj prymitywnego wyglądu low-poly, płaskiego cieniowania oraz realistycznej, mrocznej estetyki fantasy.

## Co zachować

- Familijna gra dla dzieci w wieku około 4–7 lat. Uniwersalny tytuł i bohaterowie, bez personalizowania pod jedno dziecko.
- Kamera podąża za postacią. Automatyczny galop, skręcanie i skok dają się obsłużyć dwoma kciukami. Po ominięciu gwiazdki gracz biegnie dalej.
- Pion i poziom na telefonie, komputer z padem i telewizorem, klawiatura. Duże elementy i czytelna trasa. Gra obsługuje pierwszy wykryty pad.
- Styl bajkowy, jasne kolory, biały zaokrąglony jednorożec z dużymi oczami, tęczowa grzywa i długi tęczowy ogon, złoty spiralny róg, różowe kopytka, turkusowa chusta. Interfejs po polsku.
- Statyczne pliki i lokalne zasoby. Wersja bazowa generuje modele oraz krótkie efekty dźwiękowe w kodzie. Nie ma osobnych plików GLB, tekstur, nagrań ani muzyki.

## Mapa kodu

| Plik lub symbol | Rola |
| --- | --- |
| dist/index.html | HTML, CSS, HUD, ikony SVG, menu, przyciski dotykowe. Ładuje skrypty klasyczne w kolejności three.min.js, lite.js, unicorn.js, animation.js, world.js, game.js. |
| dist/unicorn.js, unicornModel | Model jednorożca: skóra z pola odległości (sdf, surface nets), twarz, róg, grzywa, ogon, chusta, nogi i kopytka. Nogi są częścią jednej skóry z tułowiem. liteModel to ręczna lista elips dla trybu uproszczonego. |
| dist/unicorn.js, starGeometry | Wspólna pulchna geometria gwiazdek. |
| dist/animation.js, ponyRig, bindSkin | Szkielet (39 kości: tułów, szyja, głowa, uszy, po 4 kości na nogę, 5 ogona, 10 grzywy) i wagi skóry liczone przy ładowaniu. Cztery SkinnedMesh dzielą jeden Skeleton. |
| dist/animation.js, ponyAnimator | Wywoływana z render: galop (STRIDE, DUTY, FOOTFALL), IK nóg, kiwanie głową, uszy, ogon, grzywa, skok i lądowanie, postój, tryb uproszczony. Wyłącznie wygląd. |
| dist/game.js, pony, body, legs, tail | pony ustawia pozycję i kierunek. body, tail i grupy legs porusza tylko tryb uproszczony; w WebGL ruszają się kości, a legs zawiera górne kości nóg. Funkcja merge łączy nieruchome siatki scenerii. |
| dist/world.js, buildWorld, groundY | Teren, rzeka, mosty, wodospady, roślinność, domki, wyspy, brama mety, zamek i chmury. Powtarzalne obiekty to InstancedMesh w kawałkach po 48 m; update włącza tylko bliskie kawałki, setQuality przełącza poziom szczegółów. Tu jest też FINISH = 500. |
| path, yaw, rainbowCols | Oś trasy i tęczowe bramy (ostatnia przed 470 m). Oś Y jest skierowana w górę, bieg odbywa się w kierunku ujemnej osi Z. |
| quality, setQuality, measure | Poziom grafiki high albo low. Obniżany raz, gdy przez 3 s biegu średnia spada poniżej 45 kl./s; ?quality=low lub high wymusza poziom. |
| coast, COAST | Po mecie jednorożec wybiega jeszcze 11 m, a kamera zwraca się na zamek. Wyłącznie wygląd; dist zostaje równe 500. |
| newTrail, step | Pozycje gwiazdek, ruch, fizyka skoku i punktacja. Układ jest stały. Zmienna blue wskazuje obecnie różowy materiał. |
| resize, ui, stick, poll, begin, pause | Orientacja ekranu, sterowanie, wykrywanie pada i stany home, run, pause, end. |
| frame, render | Aktualizacja ruchu, animacja, kamera i rysowanie sceny. Fizykę dzieli się na kroki do 1/90 s. |
| unlock, fx | Web Audio. Rekord zapisuje się osobno w localStorage.galopBest. |
| dist/lite.js | Uproszczone rysowanie Canvas 2D przy braku WebGL. Korzysta z tej samej kamery, stanu i danych modelu. |
| dist/three.min.js | Lokalna biblioteka Three.js r160 z paczki 0.160.1. Zachowaj dołączoną licencję. |

## Stan wersji bazowej

Obserwacje z uruchomienia w Chromium 1 stycznia 2027, przed zmianami graficznymi:

- Po przebiegnięciu pod pierwszą bramą łuk tęczy wchodzi między kamerę a postać. Zasłania głowę jednorożca i pierwszą różową gwiazdkę akurat podczas skoku.
- Od tyłu widać głównie grzywę i ogon z grubych wałków. Tułów, szyja i głowa to osobne elipsoidy, a chusta wygląda jak małe skrzydełka.
- Nogi są sztywne, bez kolan, i poruszają się jak w kłusie. Brakuje wybicia, lądowania i bezwładności grzywy.
- Krzewy i korony drzew są kanciaste, droga i trawa jednolite, drzewa stoją na ciemnych dyskach. Nie ma prawdziwych cieni.
- `merge` nadaje scalonym siatkom wspólny `MeshLambertMaterial`, więc większość sceny nie używa PBR. Materiały zmieniaj razem z elementami danego kroku.
- Koszt przykładowej klatki: około 241 tys. trójkątów i 61 wywołań rysowania. To punkt odniesienia dla kolejnych kroków.

## Zmiany po wersji bazowej

- Model jednorożca i gwiazdki zastąpione (unicorn.js): gładka bryła, tęczowa grzywa i ogon, chusta z węzłem, MeshStandardMaterial z kolorami wierzchołków. Około 23,5 tys. trójkątów i 13 wywołań rysowania; generowanie około 60 ms na komputerze (około 165 ms przy czterokrotnie spowolnionym procesorze). Uwagi o wałkach grzywy i elipsoidach w sekcji wyżej są już nieaktualne.
- Animacja szkieletowa (animation.js), etap 1A, część 1: galop czterotaktowy z fazą lotu (2,8 kroku na sekundę), nogi z kolanami i stawami skokowymi, kopyta stoją na drodze bez ślizgania na prostej, kołysanie i przechył tułowia, kiwanie głową, osobne pozy wybicia, lotu, lądowania i postoju. Mruganie, oddech, bogatsze uszy, fizyka grzywy i ogona oraz hamowanie i świętowanie to część 2 (kości grzywy i ogona są gotowe). Kucyk ma około 24,4 tys. trójkątów i 4 wywołania rysowania; generowanie około 45 ms na komputerze (około 160 ms przy czterokrotnie spowolnionym procesorze); animacja z macierzami poniżej 0,1 ms na klatkę nawet przy czterokrotnym spowolnieniu (pomiar w Chromium na komputerze).
- Nowy krajobraz (world.js). Bieg kończy się na mecie po 500 m przy zamku; limit 60 s i licznik czasu usunięte (zatwierdzone przez właściciela). Nie ma paska postępu ani przeszkód.
- Koszt klatki na trasie: high do około 340 tys. trójkątów i 105 wywołań rysowania, low do około 260 tys. i 90. Budowa świata około 40 ms na komputerze. Granice ustalone dla high: 350 tys. i 130.

## Propozycja kolejności kroków

Lista nie jest zatwierdzonym zleceniem. Każdy krok wymaga osobnego polecenia właściciela.

1. Model jednorożca: gładka bryła, grzywa, ogon, chusta, materiały PBR. Zachowaj odrębne grupy animowane. (Zrobione.)
2. Animacja: nogi z kolanami, galop, wybicie i lądowanie (zrobione); bezwładność grzywy i ogona (część 2).
3. Tęcza i kamera: łuk znika lub staje się przezroczysty, gdy zasłania postać.
4. Światło i otoczenie: miękkie cienie, faktura drogi i trawy, drzewa, krzewy i domki. Złote gwiazdy muszą wyróżniać się na jasnej drodze.
5. Wydajność: instancjonowanie powtarzalnych elementów i mniej szczegółów w oddali. (Zrobione razem z krajobrazem.)

Propozycja, jeszcze niepotwierdzona przez właściciela: modele nadal tworzyć w kodzie zamiast plików GLB. Gra pozostaje wtedy lekka i działa po bezpośrednim otwarciu `dist/index.html`.

## Sprawdzenie każdego kroku

1. Uruchom `node tests/smoke.cjs`.
2. Uruchom grę w przeglądarce z WebGL w pionie 390 × 844 i poziomie 1920 × 1080. Sprawdź menu, rundę, pauzę, koniec i ponowną rundę oraz brak błędów w konsoli.
3. Porównaj te same kadry przed i po zmianie: menu, najbliższa różowa gwiazdka przed skokiem i na jego szczycie.
4. Sprawdź klawiaturę, dotyk (równoczesny skręt i skok) i pad, choćby symulowany.
5. Sprawdź, że tryb uproszczony bez WebGL nadal działa i jest grywalny. Nie musi pokazywać nowych materiałów i światła.
6. Podaj `renderer.info.render.calls` i `triangles` przed i po zmianie.
7. Napisz właścicielowi, czego nie udało się sprawdzić i na co ma zwrócić uwagę na telefonie z Androidem oraz na fizycznym padzie. Renderowanie programowe nie pozwala ocenić płynności na telefonie.

## Pułapki

- Kamera ma odrębne parametry dla pionu i poziomu. W trakcie zmiany orientacji wynik i czas mają pozostać bez zmian.
- Meta jest na 500 m (FINISH), przy 9,6 m/s to około 52 s. Na trasie są 83 gwiazdki w odstępach po 6 m (tylko przed metą), co szósta różowa. Przy zmianie długości trasy popraw WORLD_TO, pozycję zamku i zasięg dekoracji.
- Korytarz gry |x − path(d)| < 4 musi zostać płaski (y = 0) i pusty. Kamera (około 9 m z tyłu, 6 m wyżej) nie może wjeżdżać w bryły; korony drzew trzymaj od 7 m od osi, rzeka zajmuje od 5,4 do 10,4 m po lewej.
- world.js ma własne ziarno losowe; zmiana kolejności losowań przestawia cały krajobraz. Nowe powtarzalne obiekty dodawaj do kinds i stawiaj przez place, a po zmianach sprawdź liczbę trójkątów i wywołań wzdłuż całej trasy.
- Tryb uproszczony rysuje jednorożca z listy w liteModel (unicorn.js), a nogi z dzieci grup legs (kopytko rozpoznaje po geometrii cyl). Po zmianie kształtu modelu popraw tę listę.
- Animacja nie może zmieniać fizyki, wyniku ani sterowania i nie może alokować pamięci co klatkę. Galop liczony jest z przebytej drogi (at), a poza skoku z air i vy, więc pauza (dt = 0) zamraża pozę, a duże dt niczego nie rozjeżdża. Po zmianie fizyki skoku popraw stałe 9,7 i 19,4 w ponyAnimator.
- Nowa część modelu musi dostać wagi (bindSkin), inaczej skinnedMesh zgłosi błąd. Po zmianie nóg popraw HIP_Y, KNEE_Y, FETLOCK_Y, HOOF_Y i HOOF_PROFILE i uruchom test: sprawdza, że kopyta nie wchodzą pod drogę i się nie ślizgają.
- Przy skręcaniu kopyta lekko przesuwają się w bok (nie jest to kompensowane). Ogon w biegu trzymaj uniesiony, bo opuszczony zasłania tylne nogi z kamery gry.
- unicorn.js nie może wywoływać rnd(), bo to ziarno układu świata. Nazwy globalne w unicorn.js, world.js i game.js nie mogą się powtarzać. W konsoli komunikat „Tryb uproszczony” oznacza, że nie udało się utworzyć renderera WebGL.
- Test z katalogu projektu wymaga tylko Node.js. Uruchom go poleceniem `node tests/smoke.cjs`. Używa rzeczywistych obiektów Three.js, podstawionego renderera i symulowanych wejść. Po refaktoryzacji symboli globalnych zaktualizuj test.
- W wersji bazowej sprawdzono w Chromium obraz WebGL i widok uproszczony. Dźwięk, płynność i opóźnienie na fizycznym telefonie lub padzie wymagają sprawdzenia. Zweryfikuj też przytrzymanie kierunku podczas skoku, odłączenie pada, pauzę po utracie fokusu i ponowną rundę.
