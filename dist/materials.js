'use strict'
// Wykończenia powierzchni: jedno miejsce do strojenia połysku.
// roughness: 0 lustro, 1 całkiem mat (bez błysku słońca); metalness: 0 niemetal, 1 metal;
// reflect: siła odbicia nieba, ziemi i słońca (0 brak); wet: 1 ciemnieje i błyszczy przy wodzie.
// Słabszy telefon (low) rysuje świat materiałem bez połysku: zostaje tylko przyciemnienie przy wodzie.
const MATERIALS={
 // świat. Kolejność to numery wykończeń: pierwsze dziewięć to numery surf z world.js (nie przestawiać).
 world:{
  plaster: {roughness:.88,metalness:0},            // tynk, łodygi, drobiazgi
  bark:    {roughness:1,  metalness:0},            // kora
  plank:   {roughness:.68,metalness:0,wet:1},      // deski wzdłuż z
  stone:   {roughness:.82,metalness:0,wet:1},      // skały, głazy, kamyki
  leaves:  {roughness:.93,metalness:0},            // kłęby liści, mech
  rail:    {roughness:.66,metalness:0,wet:1},      // belki i poręcze mostów, żerdzie płotów
  hills:   {roughness:1,  metalness:0},            // dalekie pagórki
  post:    {roughness:.7, metalness:0,wet:1},      // słupki, drzwi
  castle:  {roughness:.8, metalness:0},            // ciosy muru
  gold:    {roughness:.24,metalness:.72,reflect:1.15},// złocenia bramy, zamku i domków
  crystal: {roughness:.06,metalness:.6, reflect:1.5},// kryształy
  roof:    {roughness:.55,metalness:.05,reflect:.12},
  mushroom:{roughness:.4, metalness:0,  reflect:.1}, // kapelusze
  glass:   {roughness:.08,metalness:.35,reflect:.8}, // okna
  cloth:   {roughness:.78,metalness:0},            // chorągiewki
  petal:   {roughness:.92,metalness:0},            // kwiaty i źdźbła
  paint:   {roughness:.45,metalness:0,  reflect:.1}, // malowane słupy bramy
 },
 // łąka i ścieżka (jeden materiał): matowe
 ground:{roughness:1,metalness:0},
 // woda: roughness steruje ostrością słonecznych błysków
 water:{river:{roughness:.08,metalness:0},fall:{roughness:.25,metalness:0}},
 // jednorożec; satin: satynowy połysk sierści, silk: jedwabisty połysk włosów
 unicorn:{
  coat:  {roughness:.46,metalness:0,satin:1},
  hair:  {roughness:.34,metalness:.05,silk:1},
  hoof:  {roughness:.17,metalness:.06,reflect:1},
  lashes:{roughness:.28,metalness:.18},
  horn:  {roughness:.2, metalness:.7, reflect:1},
  eye:   {roughness:.06,metalness:.1},
 },
 stars:{
  gold:{roughness:.18,metalness:.65,reflect:1},
  pink:{roughness:.18,metalness:.45,reflect:.8},
  dot: {roughness:.3, metalness:0},                 // biała kropka na gwiazdce
 },
 // pozostałe: kulki efektów (domyślna); liście, naklejki na ziemi i tęcze to materiały Lamberta (z natury matowe),
 // chmury, cienie, iskry i błysk w oku są nieoświetlone
 other:{roughness:.82,metalness:0},
}

// Zacienienie zakamarków (ambient occlusion) i miękkie cienie kontaktowe. Siły od 0 (brak) do 1.
// Nic nie czernieje: pełny cień to tylko przemnożenie przez tint, chłodny fiolet.
const SHADE={
 tint:[.4,.36,.6],
 // bryły świata, policzone raz przy budowie: baked zakamarki, contact pas przy ziemi,
 // direct: jaka część zacienienia działa też na światło słońca (reszta tylko na rozproszone)
 world:{baked:.95,contact:.65,direct:.7},
 leaves:.65, // liście w głębi koron i krzewów
 // cienie na łące pod przedmiotami (tylko high); 0.5 to mniej więcej jedna piąta jasności mniej
 ground:{tree:.65,trunk:.55,grove:.5,bush:.7,rock:.75,boulder:.8,flowers:.55,tuft:.45,mushrooms:.6,
  pebbles:.45,cottage:.78,fence:.45,crystals:.55,cliff:.75,bridge:.7,gate:.6,castle:.7},
 water:.42, // woda pod mostem
 // jednorożec: joints łączenie nóg z tułowiem, belly spód tułowia i szyi, neck sierść pod grzywą, hair nasady włosów,
 // body cień pod tułowiem, hoof cień pod stojącym kopytem
 unicorn:{joints:1,belly:.5,neck:.85,hair:.5,body:.33,hoof:.52},
}
const shadeTint=`vec3(${SHADE.tint.join(',')})`

// Bajkowe późne popołudnie: jeden kierunek słońca i jedna paleta dla nieba (paint.js), świateł
// (game.js), mgły i mgiełki zamku (world.js), odbić i wody.
const SKY={
 azimuth:-10,   // stopnie w bok od kierunku trasy; ujemny to w lewo
 elevation:20,  // wysokość słońca nad horyzontem
 // niebo od góry: [wysokość w stopniach, barwa]; poniżej 2,5° przechodzi w barwę horyzontu
 stops:[[40,0x5799e6],[24,0x74b2f2],[13,0x9fcdf8],[7.5,0xc6dcfb],[4.5,0xe6dcf2],[2.2,0xf7d9d8]],
 haze:0xe3dbef, // horyzont i barwa oddali (lawendowa: złote gwiazdki się od niej odcinają)
 warm:0xf4dbd3, // to samo w stronę słońca
 sunlight:0xffd8aa,sunPower:2.7,                    // ciepłe, niskie słońce
 skylight:0xfff8f6,bounce:0xffdfc2,skyPower:2.75,    // jasne światło nieba i ciepłe odbite od ziemi
 // panorama nieba: pół zakresu w bok i zakres wysokości, w stopniach
 mountains:[0x9e96d8,0x6e86cc], // dalsze i bliższe pasmo gór
 pano:{side:80,low:-4,high:40},
}
const SUN=(()=>{const a=SKY.azimuth*Math.PI/180,e=SKY.elevation*Math.PI/180
 return [Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)]})()
const rgbParts=hex=>[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255]
const glsl=list=>`vec${list.length}(${list.map(v=>v.toFixed(4)).join(',')})`
// barwa horyzontu w kierunku azymutu (stopnie): bliżej słońca cieplejsza
function horizonParts(azimuth){
 const s=Math.max(0,Math.cos((azimuth-SKY.azimuth)*Math.PI/180))**6,a=rgbParts(SKY.haze),b=rgbParts(SKY.warm)
 return a.map((v,i)=>v+(b[i]-v)*s)
}
// to samo w shaderze, dla kierunku od kamery w układzie świata
const HAZE=`vec3 hazeColour(vec3 away){
 float across=1./max(length(away.xz),1e-4),s=max(dot(away.xz,${glsl([SUN[0],SUN[2]].map(v=>v/Math.hypot(SUN[0],SUN[2])))}),0.)*across;
 float s2=s*s;vec3 low=mix(${glsl(rgbParts(SKY.haze))},${glsl(rgbParts(SKY.warm))},s2*s2*s2);
 // oddal ma barwę tego, co na panoramie jest za nią (mgiełka, fioletowe góry, niebo nad nimi), więc dochodzące
 // drzewa i bramy nie pojawiają się jasną plamą; up to sinus wysokości nad horyzontem
 float up=away.y/max(length(away),1e-4);
 vec3 tint=mix(low,mix(${glsl(rgbParts(SKY.mountains[0]))},low,.3),smoothstep(-.009,.025,up));
 // grań jest niska w środku doliny i wyższa po bokach (jak na panoramie w paint.js)
 float ridge=.024+.04*(.3+.7*smoothstep(.09,.43,abs(away.x*across-.035)));
 tint=mix(tint,${glsl(rgbParts(SKY.stops[4][1]))},smoothstep(ridge-.008,ridge+.018,up));
 return mix(tint,${glsl(rgbParts(SKY.stops[3][1]))},smoothstep(.08,.17,up));
}
`

// Otoczenie do odbić liczone w shaderze (bez tekstur): niebo, ciemniejszy pas drzew, ziemia,
// słońce z tego samego kierunku co światło w grze i jasna plama z tyłu kamery. Barwy liniowe.
const SURROUNDINGS=`
vec3 surroundings(vec3 r,float rough){
 float soft=rough*.6+.03;
 vec3 sky=mix(vec3(.93,.7,.66),vec3(.2,.42,.86),smoothstep(0.,.6,r.y));
 vec3 c=mix(vec3(.46,.31,.15),sky,smoothstep(-soft,soft,r.y));
 float trees=(1.-smoothstep(.04,.2+soft,abs(r.y-.07)))*(.55+.45*sin(r.x*11.+r.z*3.)*sin(r.z*7.));
 c=mix(c,vec3(.12,.25,.12),trees*(1.-rough)*.6);
 float sun=max(dot(r,${glsl(SUN)}),0.),window=max(dot(r,vec3(.62,.3,.72)),0.);
 c+=vec3(1.,.82,.52)*pow(sun,mix(260.,10.,rough))*mix(5.,.5,rough);
 c+=vec3(1.,.93,.9)*pow(window,mix(70.,6.,rough))*mix(1.5,.3,rough);
 return c;
}
// odbicie dla normalnej i kierunku do kamery w układzie widoku; f0: barwa odbicia na wprost
vec3 mirrored(vec3 n,vec3 viewPosition,vec3 f0,float rough){
 vec3 eye=normalize(viewPosition);
 float facing=clamp(dot(n,eye),0.,1.);
 vec3 fresnel=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-facing,5.);
 return surroundings((vec4(reflect(-eye,n),0.)*viewMatrix).xyz,rough)*fresnel;
}
`
// dokłada odbicie do zwykłego MeshStandardMaterial (gwiazdki); mgła działa na nie słabiej, żeby było je widać
function shiny(material,reflect){
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>','#include <common>\n'+SURROUNDINGS)
   .replace('#include <opaque_fragment>',
    `outgoingLight+=mirrored(normal,vViewPosition,material.specularColor,roughnessFactor)*${reflect.toFixed(2)};
   // ostry biały błysk przesuwa się, gdy gwiazdka się obraca
   outgoingLight+=vec3(1.,.97,.9)*pow(max(dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(-.45,.36,.82))),0.),36.)*${reflect.toFixed(2)};
   #include <opaque_fragment>`)
   .replace('#include <fog_fragment>',THREE.ShaderChunk.fog_fragment.replace('vFogColor,fogFactor','vFogColor,fogFactor*.6'))}
 material.customProgramCacheKey=()=>'shiny'+reflect
 return material
}
