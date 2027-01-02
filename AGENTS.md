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

- Przygodowa gra 3D dla dzieci, bardziej rzeczywista niż „piankowo-bajkowa” (decyzja właściciela po etapie 1A), ale nadal magiczna: prawdziwe proporcje, faktury i światło, tęczowe barwy, złoty róg.
- Kierunek dotyczy docelowo całej gry; zaczęliśmy od jednorożca, a w etapie 2 objął świat: naturalne kształty i ciepłe, ręcznie malowane faktury w stylu kolorowej książki (decyzja właściciela). Unikaj gładkich „balonów” w koronach, skałach i chmurach.
- Faktury powstają w kodzie przy wczytaniu (paint.js): bez pobierania plików i bez cudzych licencji, działają z file://.
- Prawdziwa geometria 3D i materiały PBR wszędzie tam, gdzie mają sens.
- Unikaj karykatury (przerośnięte oczy, rumieńce, uśmiech), prymitywnego low-poly, płaskiego cieniowania i mrocznej estetyki.

## Co zachować

- Familijna gra dla dzieci w wieku około 4–7 lat. Uniwersalny tytuł i bohaterowie, bez personalizowania pod jedno dziecko.
- Kamera podąża za postacią. Automatyczny galop, skręcanie i skok dają się obsłużyć dwoma kciukami. Po ominięciu gwiazdki gracz biegnie dalej.
- Pion i poziom na telefonie, komputer z padem i telewizorem, klawiatura. Duże elementy i czytelna trasa. Gra obsługuje pierwszy wykryty pad.
- Jasne kolory. Biały perłowy jednorożec o proporcjach prawdziwego konia, ciemne naturalne oczy, długa gęsta tęczowa grzywa i ogon, złoty spiralny róg, perłoworóżowe kopyta bez podków. Bez chusty. Interfejs po polsku.
- Podpis autora modelu konia w menu, README.md i assets/CREDITS.md (wymóg licencji CC BY 4.0). Nie usuwaj go.
- Statyczne pliki i lokalne zasoby. Gra musi działać po dwukliknięciu `dist/index.html` (file://), więc nie pobiera zasobów przez fetch. Świat, faktury, włosie, róg i efekty dźwiękowe powstają w kodzie; koń pochodzi z pliku GLB przerobionego na skrypt `dist/horse-data.js`. Nie ma nagrań ani muzyki.

## Mapa kodu

| Plik lub symbol | Rola |
| --- | --- |
| dist/index.html | HTML, CSS, HUD, ikony SVG, menu, przyciski dotykowe, podpis autora modelu. Ładuje skrypty klasyczne w kolejności three.min.js, lite.js, horse-data.js, materials.js, unicorn.js, paint.js, animation.js, world.js, game.js. |
| dist/materials.js, MATERIALS, SURROUNDINGS, shiny | Jedna tabela szorstkości, metaliczności, odbić i wilgoci dla świata, jednorożca, gwiazdek, ziemi i wody. Otoczenie do odbić (niebo, drzewa, ziemia, słońce) liczone w shaderze, bez tekstur i bez scene.environment. |
| dist/materials.js, SKY, SUN, HAZE | Jedyne źródło kierunku słońca (20° nad horyzontem, 10° w lewo) i barw nieba, horyzontu, gór i świateł. Biorą z tego: światła w game.js, otoczenie do odbić, błysk na wodzie, cienie na łące, obrys na sierści, panorama i mgiełka. HAZE to funkcja shadera: barwa oddali zależnie od kierunku (horyzont, góry, niebo). |
| dist/paint.js, sky; dist/world.js, skyMesh | Panorama 160° (od 4° pod horyzontem do 40° nad nim) malowana w kodzie: gradient, słońce z poświatą, obłoki, dwa pasma gór, daleka tęcza; 1536×384, na low 768×192. Rysuje ją jeden trójkąt na cały ekran, po świecie i bez zapisu głębi, więc liczy tylko odsłonięte piksele. |
| dist/world.js, THREE.ShaderChunk (fog_*) | Podmieniona mgła wszystkich materiałów gry: barwa z HAZE, z bliska najwyżej 5% nalotu, od fogNear do fogFar pełne przejście w niebo. Gwiazdki (shiny) dostają 60% tej mgły. |
| dist/materials.js, SHADE | Siły i barwa wszystkich cieni zakamarków (ambient occlusion): bryły świata, liście, ślady na łące, woda pod mostem, sierść, włosie i cienie pod koniem. Tu się stroi. |
| dist/unicorn.js, occluder, coatShade, contactShadows | occluder: wypalanie zakamarków (siatka kostek i krótkie promienie), używane dla świata i sierści. coatShade: fałdy przy nogach, spód tułowia i pas pod grzywą wpisane w barwę sierści (porusza się ze skórą). contactShadows: jedna siatka z 5 miękkimi krążkami (tułów i cztery kopyta), pozycje z rig.feet (animation.js). |
| dist/world.js, bakeShade, BAKE, shadeMapper, FOOTPRINTS | bakeShade: atrybut shade (zakamarki i wysokość cienia u podstawy) i ciemniejsze liście w głębi koron. shadeMapper: mapa cieni na łące (0,25 m na teksel, tylko high) z elips pod obiektami; próbkuje ją shader earth, a ślady na ziemi biorą z niej barwę. |
| assets/bay-horse-CC-BY-4.0.glb, tools/build-horse.js | Źródłowy model i konwerter (Node, meshoptimizer): redukcja trójkątów (dwa poziomy), barwy i cieniowanie, klipy ruchu, prowadnice grzywy, grzywki i rogu. Wynik: dist/horse-data.js, nie edytować ręcznie. |
| dist/unicorn.js, horseRig, unicornModel | Szkielet z horse-data.js plus kości oddechu, dłuższego ogona, 6 pasm grzywy po 3 kości i powiek. Sześć SkinnedMesh na jednym Skeleton: sierść, detale (kopyta, rzęsy, róg, powieki), oczy, błysk w oku, grzywa, ogon. |
| dist/unicorn.js, strandTexture, ribbon, maneLocks, forelock, tailLocks | Włosie: wstążki z teksturą cienkich włosów generowaną w kodzie; słabszy telefon rysuje tylko pasma podstawowe (setDrawRange). |
| dist/unicorn.js, softLight, furTexture | Poświata na obrysie, perłowy połysk zależny od kąta, faktura krótkiej sierści i połysk wzdłuż włosów (bez połysku włosia i mapy nierówności na low). |
| dist/paint.js, paintTextures | Malowane faktury: trawa (mnożnik barwy z koniczyną), ścieżka, szczegóły brył w 4 kanałach (kora, słoje, kamień, liście), atlas listowia, atlas naklejek na ziemię (ślady kopyt, kamyki, koniczyna, kwiaty) i chmura. Do tego relief (tylko high): warstwy nachyleń kory, słojów, kamienia, ciosów muru i liści, mapa normalnych ścieżki i fal wody, liczone z malowanej wysokości (slopesFrom), oraz dno rzeki (bed). Własne ziarna losowe. Bez canvas (test w Node) zwraca puste faktury 1×1. |
| dist/unicorn.js, starGeometry | Wspólna pulchna geometria gwiazdek. |
| dist/animation.js, ponyAnimator | Wywoływana z render: galop i kłus z klipów modelu z kopytami przyklejonymi do drogi (STRIDE, TROT, stance), IK nóg, skok (tabela JUMP) i lądowanie, sprężyny grzywy, ogona i uszu, mruganie, oddech, życie na postoju, hamowanie, obrót, wspięcie i radość po mecie. Wyłącznie wygląd. |
| dist/animation.js, PARTY | Oś czasu po mecie w sekundach; korzystają z niej animacja i kamera w game.js. |
| dist/game.js, pony, horse | pony ustawia pozycję i kierunek, horse to szkielet z unicornModel. Funkcja merge łączy nieruchome siatki scenerii. |
| dist/world.js, buildWorld, groundY | Teren, rzeka, mosty, wodospady, roślinność, głazy, domki, wyspy, brama mety, zamek i chmury. Powtarzalne obiekty to InstancedMesh w kawałkach po 48 m; update włącza tylko bliskie kawałki, setQuality przełącza poziom szczegółów. Tu jest też FINISH = 500. |
| dist/world.js, painted, earth, foliage | Materiały z fakturami. Bryły mają atrybut surf (0 tynk, 1 kora, 2 deska wzdłuż z, 3 kamień, 4 listowie, 5 deska wzdłuż x, 6 dalekie pagórki, 7 słupek, 8 ciosy muru zamku; wieże mają atrybut tower: środek i promień) i rzutowanie z trzech stron, bez współrzędnych UV. Teren ma atrybut ground (odsunięcie od osi, przebyta droga, czy trawa). Korony to ciemniejsze kłęby plus karty liści (crown, card, leafMesh; jedna siatka instancji na kawałek). |
| path, yaw, rainbowCols | Oś trasy i tęczowe bramy (ostatnia przed 470 m). Oś Y jest skierowana w górę, bieg odbywa się w kierunku ujemnej osi Z. |
| quality, setQuality, measure | Poziom grafiki high albo low. Obniżany raz, gdy przez 3 s biegu średnia spada poniżej 45 kl./s; ?quality=low lub high wymusza poziom. |
| fin, coast, COAST, again | fin to sekundy od mety. Jednorożec hamuje na 5,3 m, obraca się do gracza, kamera zjeżdża blisko, za nim widać zamek. Przez 3 s (again) nic nie restartuje biegu, a przycisk „Jeszcze raz” jest ukryty. Skok trwający na mecie dokańcza się tylko na ekranie (hang, fall). dist zostaje równe 500. |
| newTrail, step | Pozycje gwiazdek, ruch, fizyka skoku i punktacja. Układ jest stały. Zmienna blue wskazuje obecnie różowy materiał. |
| resize, ui, stick, poll, begin, pause | Orientacja ekranu, sterowanie, wykrywanie pada i stany home, run, pause, end. |
| frame, render | Aktualizacja ruchu, animacja, kamera i rysowanie sceny. Fizykę dzieli się na kroki do 1/90 s. |
| unlock, fx | Web Audio. Rekord zapisuje się osobno w localStorage.galopBest. |
| dist/lite.js | Uproszczone rysowanie Canvas 2D przy braku WebGL. Ta sama kamera, stan i szkielet konia; ciało to odcinki rozpięte na kościach (horseShapes). |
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
- Animacja szkieletowa (animation.js), etap 1A, część 1: galop czterotaktowy z fazą lotu (2,8 kroku na sekundę), nogi z kolanami i stawami skokowymi, kopyta stoją na drodze bez ślizgania na prostej, kołysanie i przechył tułowia, kiwanie głową, osobne pozy wybicia, lotu, lądowania i postoju. Kucyk ma około 26 tys. trójkątów i 4 wywołania rysowania; generowanie około 55 ms na komputerze (około 175 ms przy czterokrotnie spowolnionym procesorze); animacja z macierzami około 0,03 ms na klatkę, przy czterokrotnym spowolnieniu około 0,12 ms (pomiar w Chromium na komputerze, bez kosztu GPU).
- Animacja, etap 1A, część 2: drgające uszy, mruganie (czasem podwójne), oddech na postoju i po biegu, rozglądanie, przechylanie głowy i grzebanie kopytkiem w menu, grzywa i ogon na sprężynach, mocniejsze wybicie i przysiad po lądowaniu, po mecie hamowanie (galop, kłus, stanie), podskok z obrotem do gracza, wspięcie z radosnymi oczami i zarzuceniem grzywą, podskok z oczkiem i pętla radości. Blokada restartu na 3 s po mecie (zatwierdzona przez właściciela).
- Realistyczny jednorożec (zlecenie właściciela „mniej piankowo, bardziej rzeczywiście”): gotowy model konia zamiast modelu z kodu, długa tęczowa grzywa i ogon z pasm włosów, nowa animacja na nowym szkielecie, poświata na sierści, nowy koń w trybie uproszczonym, kamera nieco bliżej w biegu, w menu i na mecie koń stoi skosem lewym bokiem. Starsze wpisy o modelu, chuście i kościach jednorożca są nieaktualne. Koń: około 34 tys. trójkątów (low 20 tys.), 6 wywołań rysowania, 55 kości; budowa około 50 ms (przy czterokrotnie spowolnionym procesorze około 185 ms); animacja z macierzami około 0,035 ms na klatkę (0,13 ms przy spowolnieniu). Do pobrania doszło około 0,95 MB (0,5 MB po gzip).
- Nowy krajobraz (world.js). Bieg kończy się na mecie po 500 m przy zamku; limit 60 s i licznik czasu usunięte (zatwierdzone przez właściciela). Nie ma paska postępu ani przeszkód.
- Etap 2, faktury i naturalne kształty: malowana trawa i wydeptana ścieżka z poszarpaną krawędzią, śladami kopyt i kamykami, kora i gałęzie, korony z liści (świerk z igieł), skały ze ścianami i mchem, omszałe głazy na poboczach, deski mostów i żerdzie płotów ze słojami, malowane chmury. Jednorożec ma fakturę sierści, perłowy połysk, płynące przejścia tęczy i nieco pełniejszy tułów oraz zad (build-horse.js). Mechanika, punktacja, gwiazdki i kamera bez zmian.
- Koszt klatki na trasie (próbkowanie co 4 m): high do około 293 tys. trójkątów i 117 wywołań rysowania, low do około 221 tys. i 99. Granice ustalone dla high: 350 tys. i 130. Faktury świata zajmują około 6,3 MB pamięci karty graficznej (low około 1,6 MB). Generowanie faktur około 50 ms na komputerze (około 220 ms przy czterokrotnie spowolnionym procesorze), budowa świata około 50 ms (około 200 ms). Czas do DOMContentLoaded wzrósł z około 180 do 300 ms (przy spowolnieniu z 0,7 do 1,2 s; pomiar w Chromium z programowym GPU).

- Etap 3, mapy normalnych, woda i wiatr: rzeźba kory, desek, skał, ścieżki i muru zamku (ciosy ze spoinami), spiralny złoty róg, wypolerowane kopyta, woda z falami w trzech skalach (zmarszczki, nurt, łagodna fala) i kołyszące się rośliny. Wszystko droższe tylko na high; low nie ma map normalnych ani wiatru, ma prostą wodę i matowy róg. Mechanika i kamera bez zmian.
- Koszt po etapie 3: high do około 295 tys. trójkątów i 119 wywołań, low około 224 tys. i 99. Faktury świata około 8,8 MB na high (low około 2,1 MB). Generowanie faktur około 90 ms (przy czterokrotnie spowolnionym procesorze około 400 ms), DOMContentLoaded około 335 ms (1,25 s). Płynności na prawdziwym telefonie nie zmierzono.

- Etap 4, wykończenia: każda powierzchnia ma własną szorstkość i metaliczność (materials.js). Złocenia, róg, gwiazdki i kryształy odbijają otoczenie, sierść ma satynowy połysk z delikatną tęczą, włosie jedwabisty w dwóch pasach; trawa, ziemia i kora są matowe; skały, deski, słupki i płoty przy rzece i wodospadach są mokre; przez wodę widać dno (przezroczystość udawana w shaderze, bez sortowania), fale są spokojniejsze. Mechanika i kamera bez zmian.
- Koszt po etapie 4: trójkąty i wywołania bez zmian (high 295 tys. i 119, low 224 tys. i 99). Faktury świata około 9,1 MB na high (low 2,1 MB). Czas wczytania bez zmian; klatka high w programowym GPU około 3% droższa. Płynności na telefonie nie zmierzono.
- W WebGL 1 koń nie rysuje się już od biblioteki Three.js r160 (textureSize w shaderze szkieletu), także przed etapem 4; świat się kompiluje.

- Etap 5, zacienienie zakamarków: delikatne, barwne cienie pod drzewami, krzewami, skałami, domkami, mostami i zamkiem, w kwiatach, trawie i grzybach, na sierści przy nogach i pod grzywą; osobny cień pod każdym kopytem zastąpił twardy owal. Bez przebiegu postprocess. Low zostawia to, co nic nie kosztuje (atrybut shade, sierść, cienie konia, cień mostu na wodzie), bez mapy cieni łąki.
- Koszt po etapie 5: wywołania bez zmian (high 119, low 99), trójkąty o około 250 więcej; mapa cieni łąki około 0,7 MB pamięci karty (tylko high). Budowa świata około 95 ms zamiast 47 ms (przy czterokrotnie spowolnionym procesorze około 400 zamiast 200 ms), DOMContentLoaded około 410 ms (1,55 s). Klatka w programowym GPU około 2% droższa. Płynności na telefonie nie zmierzono.

- Etap 6, niebo i światło późnego popołudnia: panorama zamiast gładkiego tła CSS i chmur przy kamerze, słońce nisko trochę w lewo od trasy, góry, daleka tęcza, światło nieba i ciepłe słońce z tego samego kierunku, mgiełka w barwie tego, co za obiektem, dłuższe cienie na łące. Jednorożec jest widziany pod słońce, więc rozjaśnia go światło nieba i ciepły obrys. Tryb uproszczony ma tylko gradient. Mechanika i kamera bez zmian.
- W biegu kamera patrzy w dół: nad horyzontem widać tylko około 6° w poziomie i 14° w pionie, więc tarczę słońca widać w menu w poziomie i na mecie, a nie w biegu ani w menu w pionie. To, co ma być widoczne w biegu, maluj poniżej 6°.
- Koszt po etapie 6: high 119 wywołań i około 296 tys. trójkątów, low 100 i około 224 tys. Panorama to około 2,3 MB pamięci karty (low 0,6 MB). DOMContentLoaded około 425 ms (przy czterokrotnie spowolnionym procesorze około 1,65 s). Klatka w programowym GPU około 2% droższa na high i 7% na low. Płynności na telefonie nie zmierzono.

## Propozycja kolejności kroków

Lista nie jest zatwierdzonym zleceniem. Każdy krok wymaga osobnego polecenia właściciela.

1. Model jednorożca: gładka bryła, grzywa, ogon, chusta, materiały PBR. Zachowaj odrębne grupy animowane. (Zrobione.)
2. Animacja: nogi z kolanami, galop, wybicie i lądowanie, bezwładność grzywy i ogona, świętowanie na mecie. (Zrobione.)
3. Tęcza i kamera: łuk znika lub staje się przezroczysty, gdy zasłania postać.
4. Światło i otoczenie: miękkie cienie, faktura drogi i trawy, drzewa, krzewy i domki. Złote gwiazdy muszą wyróżniać się na jasnej drodze.
5. Wydajność: instancjonowanie powtarzalnych elementów i mniej szczegółów w oddali. (Zrobione razem z krajobrazem.)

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
- world.js ma własne ziarno losowe; zmiana kolejności losowań przestawia cały krajobraz. Późniejsze ozdoby (głazy, naklejki, chmury) losują z osobnego ziarna deco. Nowe powtarzalne obiekty dodawaj do kinds i stawiaj przez place, a po zmianach sprawdź liczbę trójkątów i wywołań wzdłuż całej trasy.
- Każda nowa bryła w world.js powinna dostać właściwy numer surf; bryły doklejaj przez insert, bo put gubi surf, a karty liści trzeba skopiować osobno (zob. kinds.island i zamek).
- Włosie i sierść oceniaj z bliska po zmianach skali faktur: UV sierści powtarza się około 5 razy na metr.
- Faktury sprawdzaj w przeglądarce: test w Node ich nie rysuje i nie kompiluje shaderów. Po zmianie shaderów otwórz ?quality=high i ?quality=low i sprawdź konsolę.
- Numer surf to faktura (0–8) plus 16 razy numer wykończenia z MATERIALS.world; bez dopłaty wykończenie ma numer faktury (`look('gold')` dodaje dopłatę). Czytaj fakturę jako surf % 16. Pierwszych dziewięciu pozycji tabeli nie przestawiaj.
- Mokro liczy shader z własnej kopii zakrętów drogi (BENDS w world.js); po zmianie path() popraw je (test to sprawdza).
- Cienie: nowy rodzaj bryły w kinds dostaje wpis w BAKE (zakamarki) i FOOTPRINTS (cień na łące). Atrybut shade wypełnia finish; insert i put go nie kopiują, bo zakamarki liczy się dla złożonej bryły. Barwy kart liści są przepisywane z c.base, więc nie zmieniaj c.color w miejscu. Po zmianie rozstawu mostów popraw wzór cienia na wodzie (underDeck; test to sprawdza). Po zmianie modelu lub animacji nóg sprawdź testem, że cienie trafiają pod kopyta.
- Wiatr: atrybut sway to wychylenie w metrach (najwyżej 0,1); kora, deski, skały, słupki i mur muszą mieć 0, a rośliny 0 u podstawy. Zegary windTime i time zawijają się, więc częstotliwości w shaderach dobieraj tak jak w komentarzach, żeby nie było skoku.
- Słońce i barwy nieba zmieniaj tylko w SKY (materials.js); gradient w tle strony (index.html) i w lite.js popraw ręcznie. Po zmianie pasm gór w paint.js popraw też wysokość grani w HAZE, inaczej dalekie drzewa będą pojawiać się jasną plamą.
- Mgła jest podmieniona globalnie przez THREE.ShaderChunk (world.js) i musi to nastąpić przed kompilacją pierwszego materiału. Top-level w world.js nie ma jeszcze stałej T (powstaje w game.js), więc używaj THREE.
- Rzut mapy normalnych zależy od surf i osi instancji; DataTexture nie odwraca wierszy jak płótno, więc mapę nakładaną na barwę z canvas trzeba odwrócić (jak pathHeight). Obiekty przełączane między poziomami dodawaj przez tiers.
- Tryb uproszczony rysuje konia z punktów przyczepionych do kości (horseShapes w lite.js). Po zmianie proporcji modelu popraw te punkty.
- Animacja nie może zmieniać fizyki, wyniku ani sterowania i nie może alokować pamięci co klatkę. Galop liczony jest z przebytej drogi (at), poza skoku z air i vy, a wszystkie zegary z dt, więc pauza (dt = 0) zamraża pozę; kości zależne od sprężyn ustawiaj dopiero po ich policzeniu. Sprężyny całkują się w krokach po 1/120 s i zerują przy nowej rundzie; losowość mrugania i uszu ma własne ziarno (nie rnd()). Po zmianie fizyki skoku popraw stałe 9,7 i 19,4 w ponyAnimator.
- Model w horse-data.js ma kości z samym przesunięciem (bez obrotu spoczynkowego) i ruch tylko wokół osi x; na tym opierają się klipy i IK. Po zmianie STRIDE lub modelu sprawdź testem, że kopyta nie wchodzą pod drogę i się nie ślizgają.
- Przy skręcaniu kopyta lekko przesuwają się w bok (nie jest to kompensowane). Ogon w biegu trzymaj uniesiony i niesiony do tyłu, bo zasłania tylne nogi z kamery gry.
- Grzywa opada na lewą stronę konia; prawa ma tylko krótkie pasma. Dlatego w menu i na mecie koń stoi lewym bokiem do kamery.
- Po zmianie kamery na mecie sprawdź pion 390 × 844 i poziom, także telefon 844 × 390: karta (#card.end) i przycisk nie mogą zasłaniać pyszczka.
- unicorn.js nie może wywoływać rnd(), bo to ziarno układu świata (włosie ma własne: dice). Nazwy globalne w unicorn.js, world.js i game.js nie mogą się powtarzać. W konsoli komunikat „Tryb uproszczony” oznacza, że nie udało się utworzyć renderera WebGL.
- Test z katalogu projektu wymaga tylko Node.js. Uruchom go poleceniem `node tests/smoke.cjs`. Używa rzeczywistych obiektów Three.js, podstawionego renderera i symulowanych wejść. Po refaktoryzacji symboli globalnych zaktualizuj test.
- W wersji bazowej sprawdzono w Chromium obraz WebGL i widok uproszczony. Dźwięk, płynność i opóźnienie na fizycznym telefonie lub padzie wymagają sprawdzenia. Zweryfikuj też przytrzymanie kierunku podczas skoku, odłączenie pada, pauzę po utracie fokusu i ponowną rundę.
