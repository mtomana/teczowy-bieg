'use strict'
// Krajobraz: teren, rzeka, roślinność, domki, mosty, wodospady, latające wyspy, meta i zamek.
// Korzysta z pomocników z unicorn.js (bag, put, grid, sweep, V, C, ease), faktur z paint.js
// (paintTextures) oraz z path i yaw z game.js.
// Świat ma własne ziarno losowe, więc jest za każdym razem taki sam.

const WORLD_FROM=-48,WORLD_TO=624,CHUNK=48
const FINISH=500 // meta przy zamku, w metrach
const RIVER_NEAR=-5.4,RIVER_FAR=-10.4,CASTLE_D=FINISH+48

// wysokość terenu: off to odległość w bok od osi drogi, d wzdłuż trasy
function groundY(off,d){
 const a=Math.abs(off)
 if(off<0&&off>=RIVER_FAR&&off<=RIVER_NEAR)return off>-6.1||off<-9.7?-.45:-.9
 const start=off<0?13.5:11.5,near=ease(start,start+17,a),far=ease(28,85,a)
 // zamek stoi w płaskiej kotlince
 const calm=1-ease(70,25,Math.abs(d-CASTLE_D))*ease(34,18,a)
 return (near*(3.8+2.4*Math.sin(d*.062+off*.06)+1.4*Math.sin(d*.127-off*.13))+far*(6+2*Math.sin(d*.031+off*.04)))*calm
}

// --- perspektywa powietrzna: mgła ma barwę nieba w swoim kierunku ---
// Zamienia mgłę we wszystkich materiałach gry. Dalej niż fogNear działa mgła sceny, a bliżej
// tylko leciutki nalot, który oddziela plany bez bielenia trasy.
Object.assign(THREE.ShaderChunk,{
 fog_pars_vertex:`#ifdef USE_FOG
 varying float vFogDepth;varying vec3 vFogColor;
 ${HAZE}#endif`,
 fog_vertex:`#ifdef USE_FOG
 vFogDepth=-mvPosition.z;vFogColor=hazeColour((vec4(mvPosition.xyz,0.)*viewMatrix).xyz);
 #endif`,
 fog_pars_fragment:`#ifdef USE_FOG
 uniform float fogNear;uniform float fogFar;varying float vFogDepth;varying vec3 vFogColor;
 #endif`,
 fog_fragment:`#ifdef USE_FOG
 float fogFactor=1.-(1.-smoothstep(fogNear,fogFar,vFogDepth))*(1.-.05*smoothstep(20.,60.,vFogDepth));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vFogColor,fogFactor);
 #endif`,
})

// --- niebo: jeden trójkąt na cały ekran z panoramą z paint.js ---
// Rysowany po nieprzezroczystych i na samym dnie głębi, więc liczy tylko piksele, których nic nie zasłania.
function skyMesh(textures){
 const {side,low,high}=SKY.pano,rad=Math.PI/180,tan=a=>Math.tan(a*rad)
 const material=new T.ShaderMaterial({depthWrite:false,uniforms:{map:{value:textures.sky}},
  vertexShader:`varying vec3 vDir;
   void main(){
   vec3 view=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
   vDir=(vec4(view,0.)*viewMatrix).xyz;gl_Position=vec4(position.xy,.999999,1.);}`,
  fragmentShader:`uniform sampler2D map;varying vec3 vDir;
   void main(){
   float u=atan(vDir.x,-vDir.z)*${(1/(2*side*rad)).toFixed(6)}+.5;
   float v=(vDir.y/max(length(vDir.xz),1e-4)-(${tan(low).toFixed(6)}))*${(1/(tan(high)-tan(low))).toFixed(6)};
   gl_FragColor=texture2D(map,vec2(u,v));}`})
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const mesh=new T.Mesh(g,material)
 mesh.frustumCulled=false;mesh.renderOrder=1;mesh.matrixAutoUpdate=false
 return mesh
}

// --- szum do nieregularnych kształtów i barw (tylko przy budowie świata) ---
const hash3=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)}
function noise3(x,y,z){
 const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz
 const s=t=>t*t*(3-2*t),m=(a,b,t)=>a+(b-a)*t,u=s(fx),v=s(fy),w=s(fz)
 const at=(a,b,c)=>hash3(ix+a,iy+b,iz+c)
 return m(m(m(at(0,0,0),at(1,0,0),u),m(at(0,1,0),at(1,1,0),u),v),m(m(at(0,0,1),at(1,0,1),u),m(at(0,1,1),at(1,1,1),u),v),w)
}
// kula z trójkątów (dwudziestościan dzielony), z niej powstają skały i kłęby listowia
const balls=[]
function icosphere(detail){
 if(balls[detail])return balls[detail]
 const t=(1+Math.sqrt(5))/2
 const v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(p=>V(...p).normalize())
 let f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
 for(let n=0;n<detail;n++){
  const mids=new Map(),mid=(a,b)=>{const key=a<b?a*4096+b:b*4096+a
   if(!mids.has(key)){mids.set(key,v.length);v.push(v[a].clone().add(v[b]).normalize())}return mids.get(key)}
  f=f.flatMap(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);return [[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]]})}
 return balls[detail]={v,f}
}

// --- wiatr: łagodne kołysanie liczone w shaderze wierzchołków ---
// p w układzie świata; atrybut sway to wychylenie w metrach (0 = stoi), faza zależy od miejsca.
// Częstotliwości razy 200 są całkowite, więc zegar zawija się co 400π s bez skoku.
const WIND=`uniform float windTime;
vec2 wind(vec3 p){float gust=.65+.35*sin(windTime*.55+p.x*.09+p.z*.06);
 return gust*vec2(sin(windTime*1.45+p.x*.55+p.z*.35)+.3*sin(windTime*3.1+p.x*.7+p.z*1.3),.55*sin(windTime*1.15+p.z*.5-p.x*.25));}
`
// zamiast project_vertex: przesunięcie już po ustawieniu instancji (siatki kawałków stoją w zerze)
const swayed=offset=>`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
${offset}
mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`
// nachylenie rzeźby (w układzie widoku) odchyla normalną
const tilt=slope=>`#include <normal_fragment_maps>
{vec3 lean=${slope};normal=normalize(normal-(lean-normal*dot(normal,lean)));}`
const SLOPE='vec2 slopeOf(vec2 rg){return (rg*255.-128.)/127.;}\n'

// --- wykończenia powierzchni (tabela MATERIALS.world) i wilgoć przy wodzie ---
// surf = numer faktury (0..15) + 16 * numer wykończenia; bez dopłaty wykończenie ma ten sam numer co faktura
const FINISH_NAMES=Object.keys(MATERIALS.world)
const finishTable={value:Object.values(MATERIALS.world).map(m=>new THREE.Vector4(m.roughness,m.metalness,m.reflect||0,m.wet||0))}
// zakręty drogi: te same liczby co w path() z game.js (test tego pilnuje)
const BENDS=[[2.85,.057],[1.2,.112]]
// mokro przy rzece (słabnie z odległością i wysokością nad wodą) i w mgiełce wodospadów
const WETNESS=`float wetness(vec3 p){
 float d=-p.z,off=p.x-(${BENDS.map(([a,f])=>a.toFixed(3)+'*sin(d*'+f.toFixed(3)+')').join('+')});
 float away=max(max(off-(${RIVER_NEAR.toFixed(2)}),(${RIVER_FAR.toFixed(2)})-off),0.);
 float river=(1.-smoothstep(.3,1.8,away))*(1.-smoothstep(.4,2.2,p.y+.26));
 float fall=(1.-smoothstep(1.4,3.4,abs(mod(d-50.+42.,84.)-42.)))*step(20.,d)
  *smoothstep(-14.6,-13.,off)*(1.-smoothstep(-10.,-8.6,off))*(1.-smoothstep(1.4,4.8,p.y));
 return max(river,fall);
}
`
// całkiem matowe powierzchnie (szorstkość bliska 1) nie mają nawet słabego połysku od słońca
const MATTE=`#include <lights_physical_fragment>
{float matte=1.-smoothstep(.9,.99,roughnessFactor);material.specularColor*=matte;material.specularF90*=matte;}`

// --- miękkie cienie na ziemi: jedna mała mapa (bok drogi × trasa) zamiast dodatkowych siatek ---
const SHADE_MAP={side:24,texel:.25}
// ślady pod obiektami: [x, z, promień] w układzie bryły przy skali 1; klucz SHADE.ground daje siłę
const FOOTPRINTS={
 treeGreen:[[0,0,2.4,'tree'],[0,0,.9,'trunk']],treePink:[[0,0,2.4,'tree'],[0,0,.9,'trunk']],treeTall:[[0,0,1.9,'tree'],[0,0,.7,'trunk']],
 grove:[[0,0,2.3,'grove'],[1.8,-3.6,2,'grove'],[-1.2,3.4,2.2,'grove']],
 bush:[[0,0,1.15,'bush']],rock:[[.15,.07,.85,'rock']],boulder:[[0,.1,1.9,'boulder']],flowers:[[.05,0,.6,'flowers']],
 tuft:[[0,0,.34,'tuft']],mushrooms:[[.05,.15,.8,'mushrooms']],crystals:[[0,.08,.8,'crystals']],
 pebbles:[[0,0,.28,'pebbles'],[.16,.5,.18,'pebbles'],[-.12,.88,.15,'pebbles'],[.08,1.5,.2,'pebbles']],
 cottageRed:[[0,0,2.6,'cottage']],cottagePurple:[[0,0,2.6,'cottage']],cliff:[[-.4,0,3.4,'cliff']],
 fence:[[0,0,.3,'fence'],[0,-.5,.34,'fence'],[0,-1,.34,'fence'],[0,-1.5,.34,'fence']],
}
// jak ciemno przy danym promieniu śladu (0 w środku, 1 na brzegu): pełny środek i długi, miękki brzeg
const falloff=q=>1-ease(.38,1,q)
function shadeMapper(){
 const {side,texel}=SHADE_MAP,w=Math.round(2*side/texel),h=Math.round((WORLD_TO-WORLD_FROM)/texel),data=new Uint8Array(w*h)
 // prostokąt w teksach (bez ramki, żeby poza mapą było jasno); q(off,d) to odległość od środka śladu
 function fill(off,d,rx,rd,strength,q){
  const i0=Math.max(1,Math.floor((off-rx+side)/texel)),i1=Math.min(w-2,Math.ceil((off+rx+side)/texel))
  const j0=Math.max(1,Math.floor((d-rd-WORLD_FROM)/texel)),j1=Math.min(h-2,Math.ceil((d+rd-WORLD_FROM)/texel))
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const s=strength*falloff(q((i+.5)*texel-side-off,(j+.5)*texel+WORLD_FROM-d))
   if(s>0){const k=j*w+i;data[k]=Math.round(255-(255-data[k])*(1-s))}} // cienie się nakładają, nie sumują
 }
 // niskie słońce stoi z przodu: ślad jest wydłużony i przesunięty ku graczowi (i trochę w prawo)
 const away=[-SUN[0],SUN[2]].map(v=>v/Math.hypot(SUN[0],SUN[2]))
 const disc=(off,d,r,strength)=>{const rd=r*1.4
  fill(off+away[0]*r*.4,d+away[1]*r*.4,r,rd,strength,(x,y)=>Math.hypot(x/r,y/rd))}
 // prostokąt o miękkich brzegach (mosty)
 const slab=(off,d,rx,rd,strength)=>fill(off,d,rx,rd,strength,(x,y)=>Math.max(1-(rx-Math.abs(x))/.9,1-(rd-Math.abs(y))/1.3,0))
 const at=(off,d)=>{
  const i=Math.floor((off+side)/texel),j=Math.floor((d-WORLD_FROM)/texel)
  return i<0||j<0||i>=w||j>=h?0:data[j*w+i]/255}
 // smooth: WebGL 2 (jeden kanał z mipmapami); na WebGL 1 zwykłe RGBA bez mipmap
 function texture(smooth){
  let pixels=data
  if(!smooth){pixels=new Uint8Array(w*h*4);for(let k=0;k<data.length;k++)pixels[k*4]=data[k]}
  const t=new T.DataTexture(pixels,w,h,smooth?T.RedFormat:T.RGBAFormat)
  t.magFilter=T.LinearFilter;t.minFilter=smooth?T.LinearMipmapLinearFilter:T.LinearFilter;t.generateMipmaps=smooth;t.unpackAlignment=1;t.needsUpdate=true
  return t
 }
 return {disc,slab,at,texture}
}
// barwa przygaszona cieniem o sile v (dla śladów malowanych na ziemi, które nie próbkują mapy)
const shaded=(colour,v)=>['r','g','b'].map((key,i)=>colour[key]*(1-v*(1-SHADE.tint[i])))

// --- zacienienie zakamarków wpisane w wierzchołki brył (raz, przy budowie świata) ---
// reach: jak daleko szukać zasłon; contact: do jakiej wysokości cień u podstawy; under: dodatek od spodu
function bakeShade(g,{reach,contact=0,under=0,floor=0}){
 const pos=g.attributes.position.array,norm=g.attributes.normal.array,shade=g.attributes.shade.array,cards=g.userData.cards??[]
 const near=occluder(pos,g.index.array,reach,floor)
 for(const c of cards)near.mark(c.point.x,c.point.y,c.point.z)
 const height=Math.round(Math.min(1,contact/4)*255)
 for(let i=0,k=0;k<pos.length;i++,k+=3){
  const ao=Math.max(near.at(pos[k],pos[k+1],pos[k+2],norm[k],norm[k+1],norm[k+2]),under*Math.max(0,-norm[k+1]))
  shade[i*2]=Math.round(ao*255);shade[i*2+1]=height}
 for(const c of cards){ // liście schowane w głębi korony ciemniejsze
  const v=SHADE.leaves*near.at(c.point.x,c.point.y,c.point.z,c.out.x,c.out.y,c.out.z)
  c.base??=c.color;c.color=c.base.clone();[c.color.r,c.color.g,c.color.b]=shaded(c.base,v)}
}
const BAKE={
 treeGreen:{reach:1,contact:.55},treePink:{reach:1,contact:.55},treeTall:{reach:1,contact:.55},grove:{reach:1,contact:.55},
 bush:{reach:.45,contact:.35},rock:{reach:.4,contact:.2},boulder:{reach:.7,contact:.35},flowers:{reach:.15,contact:.22},
 tuft:{reach:.15,contact:.22},mushrooms:{reach:.3,contact:.3,under:.45},fence:{reach:.3,contact:.25},crystals:{reach:.35,contact:.3},
 pebbles:{reach:.15,contact:.08},cottageRed:{reach:1,contact:.55,under:.3},cottagePurple:{reach:1,contact:.55,under:.3},
 bridge:{reach:.6,under:.55,floor:-.3},cliff:{reach:1.4,contact:.8},island:{reach:1.2,under:.25,floor:-9},
}

// --- faktury na materiałach ---
// Bryły mają atrybut surf, który mówi, który kanał faktury szczegółów nałożyć i w którą stronę
// biegną słoje: 0 tynk (delikatnie), 1 kora, 2 deska wzdłuż z, 3 kamień, 4 listowie,
// 5 deska wzdłuż x, 6 dalekie pagórki, 7 słupek (słoje pionowe), 8 ciosy muru zamku.
// relief: mapy normalnych z warstw paint.js, rzutowane z tych samych trzech stron co barwa.
// wall: mur zamku; atrybut tower (x, z, promień) rozwija ciosy wokół wież. wind: zegar wiatru.
// Materiał Standard dostaje szorstkość, metaliczność i odbicia z tabeli; Lambert (low) tylko wilgoć.
function painted(material,textures,{low=false,relief=false,wall=false,wind=null}={}){
 const pbr=!!material.isMeshStandardMaterial
 material.onBeforeCompile=shader=>{
  shader.uniforms.finishes=finishTable
  if(relief)shader.uniforms.reliefMap={value:textures.relief.layers}
  else shader.uniforms.detailMap={value:textures.detail}
  if(wind)shader.uniforms.windTime=wind
  let v=`attribute float surf;uniform vec4 finishes[${FINISH_NAMES.length}];
varying float vSurf;varying vec4 vFinish;varying vec3 vPaint;varying vec3 vPaintN;\n`+WETNESS
  let begin=`#include <begin_vertex>
vPaint=position;vPaintN=normal;
{float code=floor(surf+.5),extra=floor(code/16.);vSurf=code-extra*16.;
vFinish=finishes[int((extra>.5?extra:vSurf)+.5)];
vec4 spot=vec4(position,1.);
#ifdef USE_INSTANCING
spot=instanceMatrix*spot;
#endif
if(vFinish.w>0.)vFinish.w*=wetness((modelMatrix*spot).xyz);}`
  let f='varying float vSurf;varying vec4 vFinish;varying vec3 vPaint;varying vec3 vPaintN;\n'
  // zacienienie: shade.x z wypalenia zakamarków, shade.y to wysokość (co 4 m), do której sięga cień u podstawy
  v+='attribute vec2 shade;varying vec2 vShade;\n';f+='varying vec2 vShade;\n';begin+='\nvShade=shade;'
  if(relief){
   v+='varying vec3 vAxisX;varying vec3 vAxisY;varying vec3 vAxisZ;\n'
   // osie bryły widziane z kamery: działają też dla obróconych instancji
   begin+=`
   {mat3 axes=mat3(modelViewMatrix);
   #ifdef USE_INSTANCING
   axes=axes*mat3(instanceMatrix);
   #endif
   vAxisX=normalize(axes[0]);vAxisY=normalize(axes[1]);vAxisZ=normalize(axes[2]);}`
   f+='uniform mediump sampler2DArray reliefMap;varying vec3 vAxisX;varying vec3 vAxisY;varying vec3 vAxisZ;\n'+SLOPE
  }else f+='uniform sampler2D detailMap;\n'
  if(wall){v+='attribute vec3 tower;varying vec3 vTower;\n';f+='varying vec3 vTower;\n';begin+='\nvTower=tower;'}
  shader.vertexShader=v+(wind?'attribute float sway;\n'+WIND:'')+shader.vertexShader.replace('#include <begin_vertex>',begin)
  if(wind)shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',swayed('mvPosition.xz+=wind(mvPosition.xyz)*sway;'))
  const sample=relief?`vec3 w=n*n;w*=w;w/=w.x+w.y+w.z+1e-4;
   float layer=k==1.?0.:(k==2.||k==5.||k==7.)?1.:(k==4.||k==6.)?4.:2.;
   vec3 sx=texture(reliefMap,vec3(p.zy*sc,layer)).rgb,sy=texture(reliefMap,vec3(p.xz*sc,layer)).rgb,sz=texture(reliefMap,vec3(p.xy*sc,layer)).rgb;
   float d=sx.b*w.x+sy.b*w.y+sz.b*w.z;
   vec2 gx=slopeOf(sx.rg),gy=slopeOf(sy.rg),gz=slopeOf(sz.rg);
   vec3 slope=vec3(0.,gx.y,gx.x)*w.x+vec3(gy.x,0.,gy.y)*w.y+vec3(gz.x,gz.y,0.)*w.z;
   if(k==3.)d=mix(d,texture(reliefMap,vec3((p.xy+p.zz*.6)*1.5,2.)).b,.4);
   if(k==2.)slope=slope.xzy;else if(k==5.)slope=slope.yxz;
   paintSlope=slope*(k==1.?2.1:(k==2.||k==5.||k==7.)?1.7:k==3.?1.05:k==0.?.14:0.);
   ${wall?`if(k==8.){ // ciosy: u biegnie dookoła wieży albo wzdłuż ściany, v w górę
    vec3 along;float u;
    if(vTower.z>0.){vec2 q=vPaint.xz-vTower.xy;float a=atan(q.x,q.y);u=a*vTower.z;along=vec3(cos(a),0.,-sin(a));}
    else{along=normalize(cross(normalize(vPaintN),vec3(0.,1.,0.))+vec3(1e-5,0.,0.));u=dot(vPaint,along);}
    vec3 block=texture(reliefMap,vec3(u*.42,vPaint.y*.42,3.)).rgb;vec2 g=slopeOf(block.rg);
    d=block.b;paintSlope=(along*g.x+vec3(0.,g.y,0.));}`:''}`
  :low?`vec2 uv=n.y>.65?p.xz:vec2(p.x+p.z,p.y);
   float d=dot(texture2D(detailMap,uv*sc),mask);
   if(k==3.||k==8.)d=clamp((d-.5)*1.6+.5,0.,1.);`:`vec3 w=n*n;w*=w;w/=w.x+w.y+w.z+1e-4;
   float d=dot(texture2D(detailMap,p.zy*sc)*w.x+texture2D(detailMap,p.xz*sc)*w.y+texture2D(detailMap,p.xy*sc)*w.z,mask);
   if(k==3.)d=mix(d,texture2D(detailMap,(p.xy+p.zz*.6)*1.5).b,.4);`
  shader.fragmentShader=f+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 paintSlope=vec3(0.);
   {float k=floor(vSurf+.5);
   vec3 p=vPaint,n=abs(normalize(vPaintN));
   if(k==2.){p=p.xzy;n=n.xzy;}else if(k==5.){p=p.yxz;n=n.yxz;}
   vec4 mask=k==1.?vec4(1,0,0,0):(k==2.||k==5.||k==7.)?vec4(0,1,0,0):(k==4.||k==6.)?vec4(0,0,0,1):vec4(0,0,1,0);
   float sc=k==1.?1.1:(k==2.||k==5.||k==7.)?.85:(k==3.||k==8.)?.6:k==4.?.75:k==6.?2.4:.3;
   ${sample}
   ${low?'':'if(k==3.)d=clamp((d-.5)*1.6+.5,0.,1.);'}
   float amp=k==0.?.42:k==6.?.55:k==8.?.6:1.;
   // cienie chłodne, światła ciepłe: jak farby, nie jak brud
   diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.5,.47,.68),vec3(1.5,1.4,1.17),d),amp);}
   diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.57,.66),vFinish.w); // mokre ciemnieje
   if(vFinish.z>1.2)paintSlope=vec3(0.); // kryształ ma gładkie ścianki
   float ao=vShade.x*${SHADE.world.baked.toFixed(3)};
   if(vShade.y>0.)ao+=${SHADE.world.contact.toFixed(3)}*(1.-smoothstep(0.,vShade.y*4.,vPaint.y));
   vec3 aoDim=mix(vec3(1.),${shadeTint},clamp(ao,0.,1.));`)
   // przygasa głównie światło rozproszone; słońce tylko częściowo, żeby bajka została jasna
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
   reflectedLight.indirectDiffuse*=aoDim;reflectedLight.directDiffuse*=mix(vec3(1.),aoDim,${SHADE.world.direct.toFixed(3)});`)
  if(pbr)shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>','#include <common>\n'+SURROUNDINGS)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(vFinish.x,.16,vFinish.w);')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vFinish.y;')
   .replace('#include <lights_physical_fragment>',MATTE)
   // odbicie liczone tylko tam, gdzie coś błyszczy: metale, szkło, kryształy i mokre
   .replace('#include <opaque_fragment>',`{float shine=max(vFinish.z,vFinish.w*.9);
   if(shine>0.)outgoingLight+=mirrored(normal,vViewPosition,mix(material.specularColor,vec3(.1),vFinish.w),roughnessFactor)*shine;}
   if(vFinish.z>1.2){ // kryształy: żar od środka, jasne krawędzie i błyski wędrujące po ściankach przy ruchu
    vec3 eye=normalize(vViewPosition),look=(vec4(reflect(-eye,normal),0.)*viewMatrix).xyz;
    float edge=pow(1.-saturate(dot(normal,eye)),2.),glint=pow(max(0.,sin(dot(look,vec3(5.,8.,6.))+dot(vPaint,vec3(1.2,3.5,1.2)))),30.);
    outgoingLight+=diffuseColor.rgb*.28+vec3(.72,.84,1.)*(edge*.4+glint*.65);}
   #include <opaque_fragment>`)
  if(relief)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
   tilt('vAxisX*paintSlope.x+vAxisY*paintSlope.y+vAxisZ*paintSlope.z'))
 }
 material.customProgramCacheKey=()=>'painted'+[pbr,low,relief,wall,!!wind].map(Number).join('')
 return material
}
// ziemia: trawa i ścieżka w jednym materiale, z poszarpaną, wydeptaną krawędzią.
// relief: mapa normalnych ścieżki (kamyki, koleiny); wind: przez łąkę przechodzą delikatne podmuchy.
function earth(material,textures,{low=false,relief=false,wind=null,shade=null}={}){
 material.onBeforeCompile=shader=>{
  if(shade)shader.uniforms.shadeMap={value:shade}
  shader.uniforms.grassMap={value:textures.grass};shader.uniforms.pathMap={value:textures.path}
  if(relief)shader.uniforms.pathNormal={value:textures.relief.path}
  if(wind)shader.uniforms.windTime=wind
  shader.vertexShader='attribute vec3 ground;varying vec3 vGround;varying vec2 vSpot;\n'+
   shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGround=ground;vSpot=position.xz;')
  shader.fragmentShader='uniform sampler2D grassMap;uniform sampler2D pathMap;varying vec3 vGround;varying vec2 vSpot;\n'+
   (relief?'uniform sampler2D pathNormal;\n'+SLOPE:'')+(wind?'uniform float windTime;\n':'')+(shade?'uniform sampler2D shadeMap;\n':'')+
   shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float dirt=0.;vec2 dirtUv=vec2(vGround.x/8.8+.5,vGround.y/8.8);
   {vec3 blade=texture2D(grassMap,vSpot*.23).rgb;
   ${low?'vec3 far=blade.brg;':'vec3 far=texture2D(grassMap,vSpot*.029+vec2(.37,.11)).rgb;'}
   vec3 soil=texture2D(pathMap,dirtUv).rgb;
   float a=abs(vGround.x),grassy=vGround.z;
   float ragged=a+(far.r-.5)*${low?'.9':'2.4'}+(blade.g-.5)*1.1;
   float edge=(1.-smoothstep(3.85,4.25,ragged))*grassy;
   vec3 meadow=diffuseColor.rgb*pow(blade*2.,vec3(1.6))${low?'':'*mix(vec3(1.),far*2.,.85)'};
   meadow=mix(diffuseColor.rgb*(.5+blade),meadow,grassy);
   meadow*=1.-.17*smoothstep(5.4,4.2,ragged)*grassy;
   ${wind?'meadow*=1.+.07*grassy*(blade.r-.35)*2.*sin(windTime*1.45+vSpot.x*.55+vSpot.y*.35+far.g*5.);':''}
   float rim=edge*(1.-edge)*4.;dirt=edge;
   diffuseColor.rgb=mix(meadow,soil*vec3(.95,.91,.88),edge)*(1.-.22*rim);}
   ${shade?`// miękkie cienie pod drzewami, krzewami, skałami i mostami (mapa z buildWorld)
   diffuseColor.rgb*=mix(vec3(1.),${shadeTint},texture2D(shadeMap,
    vec2((vGround.x+${SHADE_MAP.side.toFixed(1)})/${(2*SHADE_MAP.side).toFixed(1)},(-vSpot.y-(${WORLD_FROM.toFixed(1)}))/${(WORLD_TO-WORLD_FROM).toFixed(1)})).r);`:''}`)
  if(relief)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
   tilt('(viewMatrix*vec4(slopeOf(texture2D(pathNormal,dirtUv).rg).x,0.,-slopeOf(texture2D(pathNormal,dirtUv).rg).y,0.)).xyz*dirt*1.7'))
  if(material.isMeshStandardMaterial)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',MATTE)
 }
 material.customProgramCacheKey=()=>'earth'+[low,relief,!!wind,!!shade].map(Number).join('')
 return material
}
// karty listowia: instancje z własnym kafelkiem atlasu i normalną skierowaną na zewnątrz korony
function foliage(textures,{wind=null}={}){
 const material=new T.MeshLambertMaterial({map:textures.leaves,alphaTest:.45,emissive:0x0d1406})
 material.alphaToCoverage=true
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 tile;attribute vec3 outward;\n'+shader.vertexShader
   .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=uv*.5+tile;')
   .replace('#include <defaultnormal_vertex>','vec3 transformedNormal=normalize(normalMatrix*outward);')
  if(wind){shader.uniforms.windTime=wind
   // cała kępa kołysze się razem z koroną (góra bardziej), a liście lekko drżą
   shader.vertexShader='attribute float sway;\n'+WIND+shader.vertexShader.replace('#include <project_vertex>',swayed(
    `vec3 centre=instanceMatrix[3].xyz;
    mvPosition.xz+=wind(centre)*sway*mix(.45,1.,position.y+.5);
    mvPosition.y+=sin(windTime*3.4+centre.x*5.+centre.z*3.)*position.x*sway*.7;`))}
 }
 material.customProgramCacheKey=()=>'foliage'+Number(!!wind)
 return material
}
// słabszy telefon: faktury o połowie rozdzielczości (zwalnia pamięć karty graficznej)
function shrink(textures){
 // mapy normalnych i dno rzeki nie są rysowane na low: zwalniamy pamięć karty (wrócą, gdyby były potrzebne)
 textures.relief.layers.dispose();textures.relief.path.dispose();textures.bed.dispose()
 if(!textures.made||textures.small)return
 textures.small=true
 for(const t of [textures.grass,textures.path,textures.sky]){ // niebo zostaje to samo, w połowie rozdzielczości
  const from=t.image,c=document.createElement('canvas');c.width=from.width/2;c.height=from.height/2
  c.getContext('2d').drawImage(from,0,0,c.width,c.height);t.dispose();t.image=c;t.needsUpdate=true}
 for(const t of [textures.leaves,textures.decals]){t.dispose();t.mipmaps=t.mipmaps.slice(1);t.image=t.mipmaps[0];t.needsUpdate=true}
 const t=textures.detail,{data,width}=t.image,w=width/2,half=new Uint8Array(w*w*4)
 for(let y=0;y<w;y++)for(let x=0;x<w;x++)for(let ch=0;ch<4;ch++){
  const at=(dx,dy)=>data[((y*2+dy)*width+x*2+dx)*4+ch]
  half[(y*w+x)*4+ch]=(at(0,0)+at(1,0)+at(0,1)+at(1,1))/4}
 t.dispose();t.image={data:half,width:w,height:w};t.needsUpdate=true
}

function buildWorld(scene,textures=paintTextures(),relief=true){
 let seed=4321
 const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
 const between=(a,b)=>a+(b-a)*rand()
 // osobne ziarno dla ozdób dodanych później: nie przestawia drzew, domków ani płotów
 let extra=977
 const deco=()=>(extra=(extra*16807)%2147483647)/2147483647
 const TAU=Math.PI*2,up=V(0,1,0)
 const root=new T.Group();scene.add(root)
 const solid={vertexColors:true}
 const time={value:0},windTime={value:0}
 // mocniejszy sprzęt: mapy normalnych i wiatr; słabszy telefon: tańsze materiały bez nich
 const plain=MATERIALS.world.plaster,look=name=>16*FINISH_NAMES.indexOf(name)
 const std=painted(new T.MeshStandardMaterial({...solid,roughness:plain.roughness,metalness:plain.metalness}),textures,{relief,wind:windTime})
 const cheap=painted(new T.MeshLambertMaterial(solid),textures,{low:true})
 const soil=new T.MeshStandardMaterial({...solid,...MATERIALS.ground})
 const soilCheap=earth(new T.MeshLambertMaterial(solid),textures,{low:true})
 const leafMat=foliage(textures,{wind:windTime}),leafCheap=foliage(textures)
 const decalMat=new T.MeshLambertMaterial({map:textures.decals,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.04,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})

 // --- pomocnicze bryły ---
 const mix=(a,b,t)=>a.clone().lerp(b,Math.max(0,Math.min(1,t)))
 const matrix=(x,y,z,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0)=>
  new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz))
 // numer powierzchni (surf) dla wierzchołków dodanych od pozycji from
 const fill=(b,to)=>{b.surf??=[];while(b.surf.length<to)b.surf.push(0)}
 const tag=(b,from,surf)=>{fill(b,from);for(let i=from;i<b.pos.length/3;i++)b.surf[i]=surf}
 const surfaced=(b,surf,build)=>{const from=b.pos.length/3;build();tag(b,from,surf)}
 // wychylenie na wietrze dla wierzchołków dodanych od pozycji from; weight(y) w metrach
 const fillSway=(b,to)=>{b.sway??=[];while(b.sway.length<to)b.sway.push(0)}
 const swaying=(b,from,weight)=>{fillSway(b,from);for(let i=from;i<b.pos.length/3;i++)b.sway[i]=weight(b.pos[i*3+1])}
 // deska ze ściętymi górnymi krawędziami (płaskie ścianki), żeby każda czytała się osobno
 function plank(w,h,d,c){
  const ring=(y,i)=>[[-w/2+i,y,-d/2+i],[w/2-i,y,-d/2+i],[w/2-i,y,d/2-i],[-w/2+i,y,d/2-i]]
  const low=ring(-h/2,0),mid=ring(h/2-c,0),top=ring(h/2,c),pos=[]
  const face=(a,b,e,f)=>pos.push(...a,...b,...e,...a,...e,...f)
  face(top[0],top[3],top[2],top[1]);face(low[0],low[1],low[2],low[3])
  for(let i=0;i<4;i++){const j=(i+1)%4;face(low[i],mid[i],mid[j],low[j]);face(mid[i],top[i],top[j],mid[j])}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g
 }
 // doklejenie gotowej bryły razem z jej numerami powierzchni
 function insert(b,geo,color,at){
  const from=b.pos.length/3,{surf,sway}=geo.attributes;fill(b,from);fillSway(b,from);put(b,geo,color,at)
  if(surf)for(let i=0;i<surf.count;i++)b.surf.push(surf.getX(i))
  if(sway)for(let i=0;i<sway.count;i++)b.sway.push(sway.getX(i))
 }
 // pofałdowana kula, jaśniejsza od góry
 function blob(b,[x,y,z],[rx,ry,rz],top,bottom=top,{lump=0,nu=8,nv=12,surf=0}={}){
  const hi=C(top),lo=C(bottom)
  surfaced(b,surf,()=>grid(b,nu,nv,(u,a)=>{
   const th=u*Math.PI,s=Math.sin(th),dx=s*Math.cos(a),dy=Math.cos(th),dz=s*Math.sin(a)
   const r=1+lump*s*Math.sin(3*a+x*7)*Math.sin(5*th+z*3)
   return [V(x+dx*rx*r,y+dy*ry*r,z+dz*rz*r),mix(lo,hi,dy*.6+.5)]}))
 }
 // nieregularna bryła: szum wypycha wierzchołki; colour(kierunek, normalna, punkt); floor przycina spód
 function lumpy(b,[x,y,z],[rx,ry,rz],colour,{detail=1,rough=.25,freq=1.7,surf=3,floor=-2,facet=0}={}){
  const {v,f}=icosphere(detail),pos=[],norm=[],col=[],shift=x*3.1+y*1.7+z*2.3
  const points=v.map(u=>{
   const r=1+rough*(noise3(u.x*freq+shift,u.y*freq,u.z*freq)*2-1)+rough*.55*(noise3(u.x*freq*2.4,u.y*freq*2.4+shift,u.z*freq*2.4)*2-1)
   return V(x+u.x*rx*r,y+Math.max(floor,u.y*r)*ry,z+u.z*rz*r)})
  const normals=points.map(()=>V()),a=V(),c=V()
  for(const [i,j,k] of f){a.copy(points[j]).sub(points[i]);c.copy(points[k]).sub(points[i]);a.cross(c);for(const q of [i,j,k])normals[q].add(a)}
  for(const n of normals)n.normalize()
  const vertex=(i,n,p=points[i])=>{const shade=colour(v[i],n,p);pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);col.push(shade.r,shade.g,shade.b)}
  if(!facet){points.forEach((p,i)=>vertex(i,normals[i]));surfaced(b,surf,()=>put(b,geometry(pos,norm,col,f.flat())));return}
  // każdy trójkąt ma własne wierzchołki, więc skała ma widoczne płaszczyzny i krawędzie
  for(const [i,j,k] of f){
   const face=a.copy(points[j]).sub(points[i]).cross(c.copy(points[k]).sub(points[i])).normalize().clone()
   for(const q of [i,j,k])vertex(q,normals[q].clone().lerp(face,facet).normalize())}
  surfaced(b,surf,()=>put(b,geometry(pos,norm,col,pos.map((x,i)=>i).slice(0,pos.length/3))))
 }
 // skała: ciemniejsza od spodu, plamy, a na płaskich wierzchach mech
 function rock(b,centre,radii,{light=0xcdbfae,dark=0x71667a,moss=0x4f8f2f,cover=.62,...shape}={}){
  const hi=C(light),lo=C(dark),green=C(moss),bright=C(0xa9d04a)
  lumpy(b,centre,radii,(u,n,p)=>{
   const patch=noise3(p.x*2.6,p.y*2.6,p.z*2.6),layer=Math.sin(p.y*6.5+noise3(p.x*1.3,p.y,p.z*1.3)*4)
   const c=mix(lo,hi,n.y*.5+.35+(patch-.5)*.9+layer*.22)
   const grown=ease(cover-.12,cover+.14,n.y+(noise3(p.x*4.3,p.y*4.3,p.z*4.3)-.5)*.9)
   return c.lerp(mix(green,bright,patch*1.4-.4),grown)},{rough:.34,floor:-.45,facet:.32,...shape})
 }
 // bryła obrotowa z profilu [promień,wysokość]
 function lathe(b,[x,y,z],profile,nv,color){
  const paintAt=typeof color==='function'?color:(c=>()=>c)(C(color))
  grid(b,profile.length-1,nv,(u,a,i)=>{
   const [r,h]=profile[i];return [V(x+Math.cos(a)*r,y+h,z+Math.sin(a)*r),paintAt(i,a)]})
 }
 const tube=(b,points,r0,r1,color,out=V(1,0,0),seg=6,around=7,surf=0)=>
  surfaced(b,surf,()=>sweep(b,points.map(p=>V(...p)),{out,radius:u=>r0+(r1-r0)*u,color:C(color),seg,around}))
 const box=(b,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,surf=0)=>surfaced(b,surf,()=>put(b,new T.BoxGeometry(w,h,d),C(color),matrix(x,y,z,1,1,1,rx,ry,rz)))
 const finish=b=>{const g=geometry(b.pos,b.norm,b.col,b.idx);fill(b,b.pos.length/3)
  g.setAttribute('surf',new T.Float32BufferAttribute(b.surf,1))
  fillSway(b,b.pos.length/3);g.setAttribute('sway',new T.Float32BufferAttribute(b.sway,1))
  g.setAttribute('shade',new T.BufferAttribute(new Uint8Array(b.pos.length/3*2),2,true))
  if(b.tower){while(b.tower.length<b.pos.length)b.tower.push(0);g.setAttribute('tower',new T.Float32BufferAttribute(b.tower,3))}
  return g}
 const make=fn=>{const b=bag();b.cards=[];fn(b);const g=finish(b);g.userData.cards=b.cards;return g}

 // --- karty listowia: kępy liści, igieł, kwiatów i jabłek z atlasu ---
 const LEAF=0,NEEDLE=1,BLOSSOM=2,FRUIT=3
 // point i out w układzie bryły; face to strona, w którą patrzy płaszczyzna karty
 const card=(b,point,out,face,size,color,tile,roll=0,sway=0)=>b.cards.push({point,out,face,size,color,tile,roll,sway})
 // równomiernie rozłożone kierunki na kuli
 const around=(i,n,turn)=>{const y=1-(i+.5)/n*1.7,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.399963+turn;return V(Math.cos(a)*r,y,Math.sin(a)*r)}
 // korona z kłębów: ciemniejsze wnętrze z fakturą liści i karty, które dają postrzępiony obrys
 function crown(b,clumps,{top,bottom,per=1,flower=0,flowerColour=0xffffff,fruit=0,core=.72,detail=1,rough=.4,sway=.075}){
  const hi=C(top),lo=C(bottom),bloom=C(flowerColour)
  const ys=clumps.map(c=>c[1]),low=Math.min(...ys)-1,high=Math.max(...ys)+1
  clumps.forEach(([x,y,z,r],n)=>{
   const inner=mix(lo,hi,(y-low)/(high-low)*.8)
   const from=b.pos.length/3
   lumpy(b,[x,y,z],[r*core,r*core*.9,r*core],u=>mix(inner.clone().multiplyScalar(.72),inner,u.y*.6+.5),{detail,rough,surf:4})
   swaying(b,from,h=>sway*ease(0,2.5,h))
   const count=Math.round(r*r*7.5*per)
   for(let i=0;i<count;i++){
    const u=around(i,count,n*1.9),p=V(x+u.x*r*.84,y+u.y*r*.76,z+u.z*r*.84)
    const height=(p.y-low)/(high-low),jitter=hash3(p.x,p.y,p.z)
    const c=mix(lo,hi,height*1.15+(u.y-.2)*.35+(jitter-.5)*.5).multiplyScalar(1.5)
    const face=u.clone().add(V(hash3(p.z,p.x,p.y)-.5,hash3(p.y,p.z,p.x)-.3,jitter-.5).multiplyScalar(.9)).normalize()
    const special=flower&&u.y>-.35&&i%flower===1?BLOSSOM:fruit&&i%fruit===2&&u.y<.6?FRUIT:LEAF
    card(b,p.addScaledVector(u,special===FRUIT?r*.17:0),u.clone().add(V(0,.35,0)).normalize(),face,
     r*(special===FRUIT?.6:1.02+jitter*.3),special===FRUIT?C(0xffffff):special===BLOSSOM?mix(bloom,c,.18):c,special,(jitter-.5)*2.4,sway*ease(0,2.5,p.y))}
  })
 }
 // pień z nabiegami korzeni i konary sięgające w koronę
 function trunk(b,{height=3.1,girth=.3,bend=.14,limbs=[],colour=0x96664a}){
  const bark=C(colour),pale=mix(bark,C(0xd9b48a),.35)
  const spine=[V(0,-.2,0),V(bend*.5,height*.3,-bend*.3),V(-bend*.4,height*.65,bend*.4),V(bend*.2,height,0)]
  surfaced(b,1,()=>sweep(b,spine,{out:V(0,0,1),radius:u=>girth*(1.1-.6*u+.9*Math.pow(Math.max(0,1-u*5),2)),color:(u,a)=>mix(bark,pale,noise3(u*9,a*1.6,girth*7)*1.4-.5),seg:8,around:9}))
  for(let i=0;i<3;i++){const a=i*2.2+girth*9 // korzenie
   tube(b,[[0,.32,0],[Math.cos(a)*girth*1.5,.08,Math.sin(a)*girth*1.5],[Math.cos(a)*girth*3,-.08,Math.sin(a)*girth*3]],girth*.55,.025,colour,up,3,5,1)}
  for(const [from,x,y,z] of limbs)tube(b,[[0,from,0],[x*.35,from+(y-from)*.5,z*.35],[x*.7,y-.25,z*.7],[x,y,z]],girth*.52,.045,colour,V(0,0,1),5,6,1)
 }

 // --- wzorce powtarzane przez instancing ---
 const kinds={
  treeGreen:make(b=>{ // jabłoń
   trunk(b,{limbs:[[1.5,-1.15,3.1,.25],[1.8,1.2,3.3,-.2],[2.2,.2,3.4,.9],[2.5,-.1,4.4,-.3]]})
   crown(b,[[0,3.9,0,1.35],[-1.25,3.15,.25,.98],[1.25,3.35,-.2,1.05],[.15,3.15,.95,.9],[-.15,4.75,-.15,.92],[.2,3.2,-.95,.85]],
    {top:0xb4e65a,bottom:0x2f8a58,fruit:7,per:1.05})}),
  treePink:make(b=>{ // kwitnące drzewo o szerokiej koronie
   trunk(b,{height:2.9,girth:.27,bend:.22,limbs:[[1.2,-1.35,3,0],[1.5,1.4,3.25,.1],[2,.1,3.5,.95],[2,-.3,3.9,-.8]],colour:0x8a5a52})
   crown(b,[[0,3.7,0,1.3],[-1.42,3.15,0,.92],[1.48,3.35,0,.95],[0,3.5,1,.85],[.25,4.5,-.1,.92],[-.5,3.9,-.85,.8]],
    {top:0xffc6e0,bottom:0xc9508f,flower:2,flowerColour:0xffe6f2,per:1.05})}),
  treeTall:make(b=>{ // świerk: piętra zwisających gałęzi
   trunk(b,{height:5.4,girth:.24,bend:.05,colour:0x7d5540})
   const hi=C(0x6fd6a2),lo=C(0x17685f)
   for(let t=0;t<6;t++){
    const y=1.75+t*.78,r=1.72-t*.25,c=mix(lo,hi,t/6),count=10-t
    const from=b.pos.length/3
    surfaced(b,4,()=>lathe(b,[0,y-.35,0],[[0,.05],[r*.72,0],[r*.34,.5],[0,1.05]],9,(i)=>mix(c.clone().multiplyScalar(.6),c,i/3)))
    swaying(b,from,()=>.008+t*.007)
    for(let i=0;i<count;i++){
     const a=i/count*TAU+t*.9,out=V(Math.cos(a),0,Math.sin(a)),jitter=hash3(a,t,r)
     const face=out.clone().add(V(0,.75+jitter*.3,0)).normalize()
     card(b,V(out.x*r*.62,y+(jitter-.5)*.22,out.z*r*.62),out.clone().add(V(0,.8,0)).normalize(),face,r*(1.2+jitter*.3),mix(c,hi,jitter*.6).multiplyScalar(1.55),NEEDLE,(jitter-.5)*.5,.02+t*.01)}}
   for(let i=0;i<5;i++)card(b,V(0,6.15+(i%2)*.1,0),V(Math.cos(i*2.5),.7,Math.sin(i*2.5)).normalize(),V(Math.cos(i*1.25),.15,Math.sin(i*1.25)).normalize(),.75,C(0x8fe6b4).multiplyScalar(1.4),NEEDLE,0,.085)}),
  bush:make(b=>{
   crown(b,[[0,.46,0,.62],[-.58,.28,.14,.42],[.58,.32,-.12,.46]],{top:0xa9e266,bottom:0x2c8f58,flower:5,flowerColour:0xffd9ef,per:3,core:.8,sway:.085})}),
  mushrooms:make(b=>{
   for(const [x,z,k,cap,tilt] of [[0,0,1,0xff4f6d,0],[.5,.22,.65,0xb06cf0,-.18],[-.36,.4,.48,0xffa63d,.2]]){
    const m=bag(),white=C(0xfff3e0)
    lathe(m,[0,0,0],[[.17,-.05],[.13,.18],[.105,.42],[.15,.6]],9,white)
    const edge=C(0xffe6d0),hi=mix(C(cap),C(0xffffff),.18),lo=C(cap)
    surfaced(m,look('mushroom'),()=>lathe(m,[0,.55,0],[[0,.06],[.34,0],[.47,.04],[.46,.13],[.36,.28],[.2,.38],[0,.42]],14,i=>i<2?edge:mix(lo,hi,(i-2)/4)))
    for(const [a,r,h] of [[0,0,.42],[.4,.29,.33],[2.4,.3,.32],[4.3,.28,.33],[5.5,.43,.18]])
     blob(m,[Math.cos(a)*r,.55+h,Math.sin(a)*r],[.075,.035,.075],0xffffff,0xfff0f0,{nu:3,nv:6})
    insert(b,finish(m),null,matrix(x,0,z,k,k,k,0,0,tilt))}}),
  flowers:make(b=>{
   const hues=[0xff6fae,0xfff08a,0xffffff,0xb98cff,0xff8a5c,0x6fd0ff]
   for(let i=0;i<3;i++){
    const a=i*2.4,r=.14+.2*i,x=Math.cos(a)*r,z=Math.sin(a)*r*.9,h=.22+.16*((i*3)%4)/3
    const from=b.pos.length/3
    tube(b,[[x,-.02,z],[x+.02,h*.6,z],[x,h,z+.02]],.02,.015,0x4fa84a,V(1,0,0),2,3)
    const petal=C(hues[(i*2+1)%6]),core=C(i===1?0xff9f1c:0xffd12e)
    // pięć płatków: pofalowany krążek lekko pochylony do kamery
    grid(b,2,10,(u,t,ring,j)=>{
     const rr=ring?(ring>1?.16*(j%2?.6:1):.06):0,y=ring>1?.01:.03
     const px=Math.cos(t)*rr,pz=Math.sin(t)*rr
     return [V(x+px,h+y*1.4+pz*-.3,z+pz+.02),ring>1?petal:core]})
    tag(b,from,look('petal'))
    swaying(b,from,y=>.05*Math.pow(clamp01(y/h),1.6))}}),
  tuft:make(b=>{
   for(let i=0;i<7;i++){
    const a=i*2.4,r=.04+.035*i,h=.22+.04*(i%3)*2
    const cone=new T.ConeGeometry(.045,h,3,1,true);cone.translate(0,h/2,0)
    put(b,cone,C(i%2?0x74c247:0xa8e25e),matrix(Math.cos(a)*r,-.02,Math.sin(a)*r,1,1,1,Math.sin(a)*.35,0,-Math.cos(a)*.35))}
   tag(b,0,look('petal'));swaying(b,0,y=>.085*Math.pow(clamp01(y/.36),1.6))}),
  fence:make(b=>{ // jedno przęsło długości 2 m wzdłuż osi z; drewno lekko krzywe
   surfaced(b,7,()=>lathe(b,[0,0,0],[[.105,-.1],[.084,.34],[.093,.78],[.112,.82],[.085,.93],[0,.97]],7,(i)=>C(i>3?0xd9a469:0xb57b49)))
   tube(b,[[0,.38,0],[.028,.35,-.65],[-.012,.365,-1.35],[0,.36,-2]],.052,.048,0xcd9560,up,5,6,2)
   tube(b,[[0,.68,0],[-.022,.7,-.7],[.018,.665,-1.4],[0,.67,-2]],.05,.054,0xdca66c,up,5,6,2)}),
  crystals:make(b=>{
   const g=bag()
   for(const [x,z,h,r,tx,tz,c] of [[0,0,1.25,.2,0,0,0x7fe9ff],[.3,.12,.8,.14,.1,-.35,0xd39bff],[-.28,.08,.7,.13,.1,.38,0xff9ad5],[.05,.3,.5,.11,.45,0,0x8ff0d0],[-.12,-.24,.65,.12,-.4,.15,0xa9b8ff]]){
    const one=bag(),base=C(c),light=mix(base,C(0xffffff),.65)
    lathe(one,[0,0,0],[[r*.75,-.05],[r,h*.68],[0,h]],6,i=>i===2?light:i?mix(base,light,.35):base)
    put(g,finish(one),null,matrix(x,0,z,1,1,1,tx,0,tz))}
   const flat=finish(g).toNonIndexed();flat.computeVertexNormals();surfaced(b,look('crystal'),()=>put(b,flat))
   for(const [x,z,r] of [[.2,-.1,.24],[-.25,.25,.2],[.3,.35,.14]])rock(b,[x,.04,z],[r,r*.65,r],{detail:0,cover:.8})}),
  pebbles:make(b=>{ // drobne kamienie na skraju drogi
   for(const [x,z,r,c] of [[0,0,.17,0xe8d6c0],[.16,.5,.1,0xc9ada0],[-.12,.88,.08,0xf2e4c8],[.08,1.5,.12,0xbfa8a6]])
    rock(b,[x,.02,z],[r,r*.55,r*.85],{detail:0,light:c,dark:0x93776e,cover:1.5})}),
  rock:make(b=>{rock(b,[0,.14,0],[.52,.38,.44]);rock(b,[.42,.02,.2],[.24,.2,.22],{detail:0})}),
  boulder:make(b=>{ // większa grupa głazów z mchem i trawą u stóp
   rock(b,[0,.42,0],[1.02,.9,.86],{detail:2,rough:.36,light:0xd6c7b4,cover:.55})
   rock(b,[.92,.18,.34],[.6,.48,.55],{light:0xc0b4ae})
   rock(b,[-.8,.1,.46],[.45,.34,.42],{light:0xd9cabb})
   for(let i=0;i<9;i++){const a=i*.75,u=V(Math.cos(a),.5,Math.sin(a)).normalize()
    card(b,V(u.x*1.25,.12,u.z*1.1),u,u,.55,C(i%3?0x8fd455:0x66b84c).multiplyScalar(1.4),i%4===1?BLOSSOM:LEAF,(i%3-1)*.5,.03)}}),
 }
 kinds.grove=make(b=>{ // trzy dalekie drzewa w jednej siatce
  for(const [x,z,k,top,bottom,flower] of [[0,0,1.1,0xb4e65a,0x2f8a58,0],[1.8,-3.6,.9,0xffc6e0,0xc9508f,2],[-1.2,3.4,1,0x7fe0c0,0x1f7a73,0]]){
   surfaced(b,1,()=>lathe(b,[x,0,z],[[.4*k,-.3],[.22*k,1.1*k],[.16*k,3*k]],6,0x8d6048))
   const own=bag();own.cards=[]
   crown(own,[[0,3.7,0,1.55],[-1,3,0,1.05],[1,3.1,0,1.05],[0,4.8,0,.98]],{top,bottom,flower,flowerColour:0xffe6f2,per:.75,core:.72,rough:.45})
   insert(b,finish(own),null,matrix(x,0,z,k))
   for(const c of own.cards)b.cards.push({...c,point:c.point.multiplyScalar(k).add(V(x,0,z)),size:c.size*k*1.2})}})
 function cottage(b,roofColor,wallColor){
  const wall=C(wallColor),base=mix(wall,C(0x8a6a8c),.28),roof=C(roofColor),light=mix(roof,C(0xffffff),.3)
  surfaced(b,0,()=>lathe(b,[0,0,0],[[1.62,-.1],[1.6,.25],[1.48,.3],[1.4,1.3],[1.46,2.15]],20,i=>i<3?base:wall))
  surfaced(b,3+look('roof'),()=>lathe(b,[0,2.02,0],[[1.4,.12],[2.08,0],[2.1,.14],[1.62,.42],[1.05,.92],[.55,1.55],[.2,1.95],[0,2.08]],20,(i,a)=>mix(roof,light,(i%2)*.55+i*.04)))
  blob(b,[0,4.14,0],[.17,.17,.17],0xffe066,0xffb02c,{nu:4,nv:8,surf:look('gold')})
  box(b,-.75,3.05,-.45,.38,1.05,.38,0xd9775f,0,0,0,3);box(b,-.75,3.62,-.45,.52,.14,.52,0xfff0d6,0,0,0,3)
  // drzwi i okna patrzą w stronę +z
  const door=(w,h,color,z)=>{box(b,0,h/2,z,w,h,.12,color,0,0,0,7);surfaced(b,7,()=>put(b,new T.CylinderGeometry(w/2,w/2,.12,14,1,false,Math.PI/2,Math.PI),C(color),matrix(0,h,z,1,1,1,Math.PI/2,0,0)))}
  door(.92,.95,0xfff0d6,1.4);door(.72,.93,0x8d4f8f,1.46)
  blob(b,[.2,.68,1.55],[.065,.065,.05],0xffe066,0xffc02c,{nu:3,nv:6,surf:look('gold')})
  for(const a of [-.85,.85,Math.PI-.9]){
   const x=Math.sin(a)*1.43,z=Math.cos(a)*1.43,at=(dx,dy,dz)=>[x+Math.cos(a)*dx+Math.sin(a)*dz,1.22+dy,z-Math.sin(a)*dx+Math.cos(a)*dz]
   surfaced(b,look('glass'),()=>put(b,new T.CircleGeometry(.3,16),C(0xffe9a0),matrix(...at(0,0,.07),1,1,1,0,a,0)))
   put(b,new T.TorusGeometry(.32,.07,6,18),C(0xfffaf0),matrix(...at(0,0,.07),1,1,1,0,a,0))
   box(b,...at(0,0,.09),.6,.05,.04,0xfffaf0,0,a);box(b,...at(0,0,.09),.05,.6,.04,0xfffaf0,0,a)
   box(b,...at(0,-.43,.13),.72,.17,.22,0xa5643f,0,a,0,7)
   for(let i=-1;i<2;i++)card(b,V(...at(i*.22,-.28,.24)),V(Math.sin(a),.6,Math.cos(a)).normalize(),V(Math.sin(a),.35,Math.cos(a)).normalize(),.34,C(i?0xffa8cf:0xfff3b0),BLOSSOM,i,.012)}
 }
 kinds.cottageRed=make(b=>cottage(b,0xf25f6b,0xffedd0))
 kinds.cottagePurple=make(b=>cottage(b,0x8f6fe0,0xffe0ea))
 // łukowy most w poprzek rzeki, wzdłuż osi x: osobne deski ze słojami, belki i poręcze
 const SPAN=3.3,arch=x=>.05+.95*Math.cos(x/SPAN*Math.PI/2)
 kinds.bridge=make(b=>{
  const woods=[0xd99a60,0xc0804c,0xcf9058,0xe0a86c,0xb9774a]
  for(let i=0;i<20;i++){
   const x=-SPAN+(i+.5)*SPAN/10,slope=Math.atan((arch(x+.05)-arch(x-.05))*10),j=hash3(i,3,7),k=hash3(i,11,5)
   surfaced(b,2,()=>put(b,plank(SPAN/10-.055,.11,2.12+(j-.5)*.16,.028),C(woods[(i*3+(j>.6?1:0))%5]),matrix(x,arch(x)+(j-.5)*.03,(k-.5)*.12,1,1,1,0,(k-.5)*.035,slope)))
   for(const z of [-.82,.82])box(b,x,arch(x)+.06+(j-.5)*.03,z,.05,.02,.05,0x6a4030,0,0,slope)} // kołki
  const xs=[-1,-.66,-.33,0,.33,.66,1].map(s=>s*SPAN)
  for(const z of [-1.02,1.02]){
   surfaced(b,5,()=>sweep(b,xs.map(x=>V(x,arch(x)-.1,z)),{out:up,radius:()=>.13,color:C(0x8f5a3e),seg:16,around:6}))
   surfaced(b,5,()=>sweep(b,xs.map(x=>V(x,arch(x)+.82,z)),{out:up,radius:()=>.082,color:C(0xeab276),seg:16,around:7}))
   surfaced(b,5,()=>sweep(b,xs.map(x=>V(x,arch(x)+.44,z)),{out:up,radius:()=>.045,color:C(0xd89a62),seg:12,around:5}))
   for(const x of xs){
    surfaced(b,7,()=>lathe(b,[x,arch(x),z],[[.085,-.1],[.068,.85],[.108,.9],[.085,1.02],[0,1.06]],7,0xae7046))}}})
 kinds.cliff=make(b=>{ // urwisko: woda spada w stronę +x
  for(const [x,y,z,rx,ry,rz] of [[-.4,1.3,0,1.75,2.5,2.05],[.15,.6,1.75,1.3,1.6,1.35],[-.1,.7,-1.85,1.4,2,1.4],[-1.5,2.4,.8,1.45,2.3,1.45],[-1.2,3.1,-.8,1.4,2,1.5]])
   rock(b,[x,y,z],[rx,ry,rz],{detail:2,rough:.4,freq:2.3,light:0xc6b4a8,dark:0x645a74,cover:.6,floor:-.75})
  for(const [x,y,z,r] of [[-.4,3.7,0,1.35],[-1.6,4.65,.8,1.2],[-1.3,5.1,-.8,1.1],[-.2,2.65,-1.9,.95],[0,2.1,1.75,.85]]){
   const hi=C(0xa9e05c),lo=C(0x3f9a52)
   lumpy(b,[x,y,z],[r*.86,r*.26,r*.86],u=>mix(lo,hi,u.y*.7+.2),{rough:.3,surf:4})
   for(let i=0;i<13;i++){const a=i*.52+x,k=i%4===3?.4:.9,u=V(Math.cos(a)*k,.6,Math.sin(a)*k).normalize()
    card(b,V(x+u.x*r,y+.2,z+u.z*r),u,u,r*.8,mix(lo,hi,.4+(i%3)*.3).multiplyScalar(1.5),i%7===3?BLOSSOM:LEAF,(i%3-1)*.6,.04)}}
  for(let i=0;i<7;i++)rock(b,[2.7+Math.sin(i*2.1)*.4,-.24,Math.cos(i*2.4)*1.05],[.34,.26,.34],{detail:0,light:0xe6edf6,dark:0x93a7c4,cover:1.5})})
 kinds.island=make(b=>{
  grid(b,8,18,(u,a)=>{ // skalisty, poszarpany spód
   const rough=(noise3(Math.cos(a)*2.4,u*5,Math.sin(a)*2.4)-.5)*1.1*(u<1)
   const r=2.7*Math.pow(1-u,.75)*(1+.16*Math.sin(a*5+u*9)*(u<1)+rough)+.02,y=-u*3.4-rough*.4*Math.sin(u*Math.PI)
   return [V(Math.cos(a)*r,y,Math.sin(a)*r*.9),mix(C(0xc3a6cf),C(0x6a5790),u*1.4-.1+.25*Math.sin(u*14))]})
  tag(b,0,3)
  const hi=C(0xb6e862),lo=C(0x4aa257)
  lumpy(b,[0,0,0],[2.9,.55,2.6],u=>mix(lo,hi,u.y*.7+.35),{detail:2,rough:.14,surf:4})
  for(let i=0;i<20;i++){const a=i/20*TAU,u=V(Math.cos(a),.45,Math.sin(a)).normalize()
   card(b,V(u.x*3,.05,u.z*2.65),u,u,.85,mix(lo,hi,.3+(i%4)*.2).multiplyScalar(1.5),i%5===2?BLOSSOM:LEAF,(i%3-1)*.5,.035)}
  insert(b,kinds.treePink,null,matrix(-.8,.3,-.3,.55))
  for(const c of kinds.treePink.userData.cards)b.cards.push({...c,point:c.point.clone().multiplyScalar(.55).add(V(-.8,.3,-.3)),size:c.size*.55})
  insert(b,kinds.crystals,null,matrix(1.5,.35,.6,.9))
  insert(b,kinds.mushrooms,null,matrix(.5,.45,1.4,.8))
  insert(b,kinds.flowers,null,matrix(-1.2,.42,1.1,1.1))
  for(const [x,y,z,s] of [[2.4,-2.3,.6,.35],[-2.5,-1.6,-.8,.28]])rock(b,[x,y,z],[s,s*1.3,s],{detail:0,light:0xc3a6cf,dark:0x6a5790})})
 // odległe, łagodne pagórki; kolor nadaje instancja
 kinds.knoll=make(b=>lumpy(b,[0,0,0],[1,.72,1],u=>mix(C(0xc4d4e0),C(0xffffff),u.y*.6+.5),{detail:2,rough:.16,freq:2.2,surf:6,floor:-.5}))

 for(const [kind,options] of Object.entries(BAKE))bakeShade(kinds[kind],options)

 // --- rozmieszczenie ---
 const count=Math.ceil((WORLD_TO-WORLD_FROM)/CHUNK),chunks=[]
 for(let i=0;i<count;i++){
  const group=new T.Group();root.add(group)
  chunks.push({from:WORLD_FROM+i*CHUNK,group,lists:new Map(),fine:[],leaves:[]})
 }
 const chunkAt=d=>chunks[Math.max(0,Math.min(count-1,Math.floor((d-WORLD_FROM)/CHUNK)))]
 // turn obraca względem kierunku drogi
 function place(kind,off,d,{y,scale=1,sy=scale,turn=0,color}={}){
  const lists=chunkAt(d).lists
  if(!lists.has(kind))lists.set(kind,[])
  lists.get(kind).push({m:matrix(path(d)+off,y??groundY(off,d),-d,scale,sy,scale,0,-yaw(d)+turn,0),color})
 }
 const near=(d,every,first,gap)=>Math.abs(((d-first)%every+every*1.5)%every-every/2)<gap
 const cliffAt=d=>near(d,84,50,5),bridgeAt=d=>near(d,56,20,3)&&Math.abs(d-FINISH)>10
 const castleZone=(off,d)=>Math.abs(d-CASTLE_D)<24&&Math.abs(off)<20
 const trees=['treeGreen','treeGreen','treePink','treeTall']
 const tree=(off,d,scale)=>{if(!castleZone(off,d))place(trees[Math.floor(rand()*4)],off,d,{scale,turn:rand()*TAU})}
 const homes=[] // domki: drzewa i krzewy ich nie zasłaniają
 for(let d=14,i=0;d<WORLD_TO-20;d+=44,i++){
  if(castleZone(9,d))continue
  homes.push([9.6,d]);place(i%2?'cottagePurple':'cottageRed',9.6,d,{turn:-Math.PI/2+.45,scale:between(.92,1.08)})
  if(i%2&&!cliffAt(d+20))place(i%4===1?'cottageRed':'cottagePurple',-13.6,d+22,{turn:Math.PI/2-.4})
 }
 const homeAt=(off,d,gap=5)=>homes.some(([o,h])=>Math.abs(o-off)<3&&Math.abs(h-d)<gap)
 for(let d=WORLD_FROM+2;d<WORLD_TO;d+=5){
  const o=between(7.6,10.4),dd=d+between(-1,1)
  if(!homeAt(o,dd,6))tree(o,dd,between(.8,1.15))
  if(!cliffAt(d))tree(-between(11.8,14.5),d+2.5+between(-1,1),between(.75,1.1))
 }
 const grove=(off,d)=>{if(!castleZone(off,d)&&!(off<0&&cliffAt(d)))place('grove',off,d,{scale:between(.9,1.35),turn:(rand()-.5)*.8+(rand()<.5?Math.PI:0)})}
 for(let d=WORLD_FROM;d<WORLD_TO;d+=11){
  grove(between(14,19),d+between(-1.5,1.5));grove(-between(17,23),d+5+between(-1.5,1.5))
  if(d%2===0)grove((d%4?1:-1)*between(28,36),d+between(0,8))
 }
 const pastel=[0x8fd97a,0x74d3a4,0xa9e07c,0x86c9d9,0xb9b4ee,0x67c79a]
 for(let d=WORLD_FROM;d<WORLD_TO;d+=16)for(const s of [-1,1]){
  const off=s*between(31,50),dd=d+between(-5,5),k=between(7,13)
  if(Math.abs(dd-CASTLE_D)>30)
  place('knoll',off,dd,{y:groundY(off,dd)-k*.2,scale:k,sy:k*between(.65,1.15),color:C(pastel[Math.floor(rand()*pastel.length)])})
 }
 for(let d=WORLD_FROM;d<WORLD_TO;d+=5.5){
  const o=between(6,7.2)
  if(!homeAt(o,d,4)&&!castleZone(o,d))place('bush',o,d+between(-1,1),{scale:between(.7,1.15),turn:rand()*TAU})
  if(!bridgeAt(d+2)&&!cliffAt(d+2))place('bush',-between(11,12),d+2,{scale:between(.7,1.2),turn:rand()*TAU})
 }
 for(let d=WORLD_FROM;d<WORLD_TO;d+=2.4){
  place('flowers',between(4.9,5.6),d+between(-.7,.7),{scale:between(.8,1.15),turn:rand()*TAU})
  if(!bridgeAt(d+1.2))place('flowers',-between(4.55,4.95),d+1.2,{scale:between(.65,.9),turn:rand()*TAU})
  if(rand()<.75)place('flowers',between(6,9),d+between(-1,1),{scale:between(.9,1.3),turn:rand()*TAU})
  if(rand()<.35&&!cliffAt(d))place('flowers',-between(10.8,12.5),d,{scale:between(.9,1.3),turn:rand()*TAU})
 }
 for(let d=WORLD_FROM;d<WORLD_TO;d+=1.5)for(const s of [-1,1]){
  if(!(s<0&&bridgeAt(d)))place('tuft',s*between(4.35,4.65),d+between(-.5,.5),{scale:between(.65,1.1),turn:rand()*TAU})
  if(rand()<.5){const off=s>0?between(5,11):-between(10.5,13);place('tuft',off,d+between(-.7,.7),{scale:between(1,1.7),turn:rand()*TAU})}
 }
 for(let d=WORLD_FROM;d<WORLD_TO;d+=2.6){ // drobne kamienie tylko na skraju drogi
  const p=between(-3.6,3.4);place('pebbles',(p<0?-1:1)*(3.5+Math.abs(p)*.17),d,{y:0,scale:between(.6,1),turn:rand()*TAU})}
 for(let d=WORLD_FROM;d<WORLD_TO;d+=3.1){ // kamienie i trzciny nad wodą
  const off=rand()<.5?-between(5.5,5.9):-between(9.8,10.4)
  if(bridgeAt(d))continue
  if(rand()<.55)place('rock',off,d,{y:-.3,scale:between(.35,.8),turn:rand()*TAU})
  else place('tuft',off,d,{y:-.4,scale:1.5,sy:2.4,turn:rand()*TAU})
 }
 for(let d=7,i=0;d<WORLD_TO;d+=13,i++){
  const right=i%3!==2,off=right?between(4.85,5.4):-4.75
  if(!bridgeAt(d))place('mushrooms',off,d,{scale:right?between(.85,1.35):.75,turn:between(-.8,.8)})
 }
 for(let d=23,i=0;d<WORLD_TO;d+=29,i++){
  const right=i%2===0
  if(!bridgeAt(d))place('crystals',right?between(5,5.5):-4.75,d,{scale:right?between(.85,1.2):.7,turn:rand()*TAU})
  place('crystals',right?-between(11,12):between(11,13),d+9,{scale:between(1.4,2.2),turn:rand()*TAU})
 }
 for(let d=0;d<FINISH-8;d+=2){ // płotki odcinkami
  if(near(d,72,16,17)&&!homeAt(9,d,2))place('fence',4.62,d)
  if(near(d,72,52,11)&&!bridgeAt(d)&&!bridgeAt(d+2)&&!bridgeAt(d+1))place('fence',-4.5,d)
 }
 for(let d=12,i=0;d<WORLD_TO;d+=15,i++){ // omszałe głazy na poboczach
  const right=i%2===0,off=right?6.35+deco()*.9:-(4.95+deco()*.15),dd=d+deco()*5
  const size=right?.75+deco()*.5:.5+deco()*.12
  if(homeAt(off,dd,3.5)||castleZone(off,dd)||(!right&&(bridgeAt(dd)||cliffAt(dd)||near(dd,72,52,12))))continue
  place('boulder',off,dd,{scale:size,turn:deco()*TAU})
 }
 for(let d=-36;d<WORLD_TO;d+=56)if(bridgeAt(d))place('bridge',(RIVER_NEAR+RIVER_FAR)/2,d,{y:0})
 const falls=[]
 for(let d=50;d<WORLD_TO;d+=84){
  place('cliff',-12.9,d,{y:0})
  falls.push([-12.9,d,0,1,1])
 }
 for(let d=34,i=0;d<WORLD_TO;d+=58,i++){
  const off=i%2?-between(10.5,13):between(10,13),y=between(6.6,8.6)
  if(castleZone(0,d))continue
  place('island',off,d,{y,turn:rand()*TAU,scale:between(.85,1.1)})
  falls.push([off+(off>0?-2.3:2.3),d+.5,y-5.35,off>0?-1:1,.55])
 }

 // --- cienie na ziemi pod wszystkim, co stoi ---
 const ground=shadeMapper(),spot=V()
 for(const chunk of chunks)for(const [kind,list] of chunk.lists)for(const {m} of list){
  if(kind==='bridge'){const d=-m.elements[14];ground.slab(m.elements[12]-path(d),d-.8,SPAN+.4,1.8,SHADE.ground.bridge);continue}
  const scale=Math.hypot(m.elements[0],m.elements[1],m.elements[2])
  for(const [x,z,r,type] of FOOTPRINTS[kind]??[]){
   spot.set(x,0,z).applyMatrix4(m);const d=-spot.z
   ground.disc(spot.x-path(d),d,r*scale,SHADE.ground[type])}
 }
 // brama i zamek stoją poza instancjami
 for(const s of [-1,1])ground.disc(s*4.55,FINISH,.7,SHADE.ground.gate)
 {const castleAt=(x,z,r)=>{const d=CASTLE_D-z;ground.disc(path(CASTLE_D-6)+x-path(d),d,r,SHADE.ground.castle)}
  for(const s of [-1,1]){castleAt(s*10.2,0,2.7);castleAt(s*3.4,.3,2.2);castleAt(s*4.6,-3.6,2);castleAt(s*13,.5,3)
   for(let x=1;x<9;x+=1.6)castleAt(s*x,0,1.6)}
  castleAt(0,-4.6,4)}
 const soilShade=ground.texture(relief)
 earth(soil,textures,{relief,wind:windTime,shade:soilShade})

 // --- woda: rzeka i wodospady ---
 function water(fragment,soft,uniforms={}){
  const m=new T.ShaderMaterial({fog:true,transparent:!!soft,side:T.DoubleSide,depthWrite:!soft,
   uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog)},
   vertexShader:`varying vec2 vUv;varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){vUv=uv;vec4 p=vec4(position,1.);
    #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    #endif
    vec4 w=modelMatrix*p;vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
   fragmentShader:`uniform float time;varying vec2 vUv;varying vec3 vW;
    ${uniforms.waveMap?'uniform sampler2D waveMap;\nvec2 ripple(vec2 uv){return (texture2D(waveMap,uv).rg*255.-128.)/127.;}':''}
    ${uniforms.bedMap?'uniform sampler2D bedMap;':''}
    #include <fog_pars_fragment>
    void main(){${fragment}
    #include <colorspace_fragment>
    #include <fog_fragment>
    }`})
  Object.assign(m.uniforms,uniforms,{time}) // wspólny zegar
  return m
 }
 const linear=hex=>{const c=C(hex);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`}
 const waveMap={value:textures.relief.waves}
 // cień pomostu na wodzie: mosty stoją co 56 m od 20. metra (d wzdłuż trasy)
 const underDeck=d=>`c*=mix(vec3(1.),${shadeTint},${SHADE.water.toFixed(3)}*(1.-smoothstep(.7,2.,abs(mod(${d}-19.2+28.,56.)-28.))));`
 // rzeka: trzy skale fal z jednej mapy nachyleń (drobne zmarszczki, nurt wzdłuż koryta, łagodna fala),
 // odbicie nieba zależne od kąta i słoneczne błyski, które z daleka gasną (bez migotania).
 // Przezroczystość jest udawana w shaderze: dno (piasek i otoczaki z paint.js) leży w głębi pod taflą,
 // płycej przy brzegach, więc nie ma sortowania przezroczystych siatek ani drugiego rysowania pikseli.
 // Prędkości razy 1000 są całkowite, więc zegar zawija się bez skoku.
 const {river,fall}=MATERIALS.water,glint=Math.round(1/(river.roughness*river.roughness))
 const riverMat=water(`vec2 p=vec2(vUv.x*4.85,vUv.y);
  vec2 small=ripple(p*.82+vec2(.06,.31)*time);
  vec2 flow=ripple(vec2(p.x*.43+sin(p.y*.27)*.07,p.y*.11+time*.13));
  vec2 wave=ripple(vec2(p.x*.12+p.y*.058,p.y*.135-p.x*.047)+vec2(.023,.037)*time);
  vec3 view=cameraPosition-vW;float dist=length(view);view/=dist;
  // w oddali fale łagodnieją, żeby rzeka nie śnieżyła i została niebieska
  float near=1.-.6*smoothstep(12.,45.,dist);
  vec2 lean=(small*.11+flow*vec2(.22,.1)+wave*.17)*near;
  vec3 n=normalize(vec3(-lean.x,1.,lean.y));
  vec3 mirror=reflect(-view,n);
  float fresnel=pow(1.-max(dot(n,view),0.),3.),mid=sin(vUv.x*3.1416),bank=min(vUv.x,1.-vUv.x);
  float depth=.1+.8*smoothstep(0.,.34,bank);
  vec2 under=vW.xz-view.xz/max(view.y,.22)*depth*.6+lean*.45;
  vec3 floor_=texture2D(bedMap,under*.52).rgb;floor_*=floor_; // do przestrzeni liniowej
  floor_*=1.35*exp(-depth*vec3(1.5,.3,.14)); // woda pochłania czerwień
  vec3 body=mix(${linear(0x52d6ee)},${linear(0x1795dc)},mid*mid);
  body*=1.+(flow.x*.14+flow.y*.06+wave.x*.12+small.y*.04)*near;
  body=mix(body,floor_,mix(.86,.16,smoothstep(.1,.8,depth)));
  vec3 sky=mix(${linear(0xd9dcf8)},${linear(0x4aa4ee)},clamp(mirror.y*1.8,0.,1.));
  vec3 c=mix(body,sky,clamp((.03+fresnel*.72+(mirror.x*.5-lean.y*.35)*.28*near)*(.55+.45*smoothstep(.02,.24,bank)),0.,.55));
  float sun=max(dot(mirror,${glsl(SUN)}),0.);
  // złota ścieżka światła na wodzie w stronę niskiego słońca
  c+=vec3(1.,.86,.6)*(pow(sun,${glint}.)*(1.-smoothstep(20.,55.,dist))*.6+pow(sun,14.)*.13);
  ${underDeck('vUv.y')}
  float foam=smoothstep(.06,.008,bank+flow.x*.03+small.y*.01);
  gl_FragColor=vec4(mix(c,vec3(.92,.97,1.),foam*.55),1.);`,false,{waveMap,bedMap:{value:textures.bed}})
 const fallMat=water(`vec2 slow=ripple(vec2(vUv.x*1.4,vUv.y*.8-time*.72)),fast=ripple(vec2(vUv.x*3.1+.37,vUv.y*2.1-time*1.7));
  float s=sin(vUv.x*23.+sin(vUv.x*9.)*2.+slow.x*4.)*.5+.5;
  float run=slow.y*.75+fast.y*.5;
  vec3 c=mix(${linear(0x45bcee)},vec3(1.),clamp(s*.34+run*.75+.16+smoothstep(.8,1.,vUv.y)*.8,0.,1.));
  c+=pow(max(fast.x,0.),2.)*${((1-fall.roughness)*.45).toFixed(2)};
  float edge=smoothstep(0.,.16,vUv.x+slow.x*.06)*smoothstep(1.,.84,vUv.x+slow.x*.06);
  gl_FragColor=vec4(c,edge*.93);`,true,{waveMap})
 // słabszy telefon: kilka sinusów bez faktur
 const riverCheap=water(`float w=sin(vW.z*1.7+time*2.4+sin(vW.x*2.1+time))*sin(vW.x*1.9-vW.z*.6+time*1.3);
  vec3 c=mix(${linear(0x2fb4e8)},${linear(0x72dcf2)},sin(vUv.x*3.1416)*.7+w*.3);
  ${underDeck('(-vW.z)')}
  float foam=smoothstep(.11,.03,min(vUv.x,1.-vUv.x)+.025*sin(vW.z*3.+time*2.));
  gl_FragColor=vec4(mix(c,vec3(1.),foam*.8),1.);`)
 const fallCheap=water(`float s=sin(vUv.x*23.+sin(vUv.x*9.)*2.)*.5+.5;
  float run=sin(vUv.y*17.-time*7.+vUv.x*31.)*sin(vUv.y*7.-time*4.3+vUv.x*13.);
  vec3 c=mix(${linear(0x4cc4f0)},vec3(1.),clamp(s*.45+run*.5+smoothstep(.8,1.,vUv.y)*.8,0.,1.));
  float edge=smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x);
  gl_FragColor=vec4(c,edge*.93);`,true)
 // wstęga wodospadu w układzie urwiska: od krawędzi w dół, w stronę +x
 const fallGeo=(()=>{
  const curve=new T.CatmullRomCurve3([V(.3,4.25,0),V(1.5,4.2,0),V(2.15,3.5,0),V(2.5,1.7,0),V(2.75,-.35,0)]),g=new T.PlaneGeometry(1,1,6,14),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const across=p.getX(i),t=.5-p.getY(i),q=curve.getPoint(t)
   p.setXYZ(i,q.x+.22*Math.cos(across*Math.PI),q.y,across*(1.25+t*.7));g.attributes.uv.setXY(i,across+.5,t)}
  g.computeVertexNormals();return g})()
 for(const [off,d,y,dir,scale] of falls){
  const lists=chunkAt(d).lists;if(!lists.has('fall'))lists.set('fall',[])
  lists.get('fall').push({m:matrix(path(d)+off,y,-d,scale,scale*(scale<1?2.2:1),scale,0,-yaw(d)+(dir>0?0:Math.PI),0)})
 }
 kinds.fall=fallGeo

 // --- teren i droga: pasy wierzchołków biegnące wzdłuż trasy ---
 const columns=[-90,-65,-46,-34,-26,-20,-15.5,-13,-11.2,-10.4,-9.7,-8,-6.1,-5.4,-4.75,-4.2,-4,-3,-1.9,-.8,.8,1.9,3,4,4.2,4.75,6,8,10,12,15,19,24,30,38,48,64,90]
 const meadow=[C(0x7cc84b),C(0x9ad653),C(0x62b95c),C(0xb4df60)],bed=C(0xd9c58e),hill=[C(0x5cc18a),C(0x8ad3a8),C(0xa3cfd8)]
 const inRiver=off=>off<RIVER_NEAR-.05&&off>RIVER_FAR+.05
 // barwa łąki w wierzchołkach; fakturę trawy i drogę dokłada materiał ziemi
 function groundColor(off,d){
  const a=Math.abs(off),wave=Math.sin(d*.19+off*.7)*.5+Math.sin(d*.071-off*.31)*.5
  if(inRiver(off))return bed
  let c=mix(meadow[0],meadow[1],wave+.35);c=mix(c,meadow[2],Math.sin(d*.043+off*.19)*.9)
  c=mix(c,meadow[3],Math.sin(d*.31+off*1.3)*Math.sin(off*.9-d*.13)*.6)
  return mix(mix(c,hill[Math.floor(d/90+9)%2],ease(14,34,a)*.8),hill[2],ease(34,80,a))
 }
 function terrain(from){
  const rows=CHUNK/2,n=columns.length,pos=[],norm=[],col=[],idx=[],ground=[]
  const base=Math.floor(from/8.8)*8.8 // mniejsze liczby dla faktury drogi
  for(let j=0;j<=rows;j++){
   const d=from+j*2,x=path(d)
   for(let i=0;i<n;i++){
    const off=columns[i],y=groundY(off,d)
    pos.push(x+off,y,-d);ground.push(off,d-base,inRiver(off)?0:1)
    const a=columns[Math.max(0,i-1)],b=columns[Math.min(n-1,i+1)]
    const nv=V(-(groundY(b,d)-groundY(a,d))/(b-a),1,(groundY(off,d+1)-groundY(off,d-1))/2).normalize()
    norm.push(nv.x,nv.y,nv.z)
    const c=groundColor(off,d);col.push(c.r,c.g,c.b)}}
  for(let j=0;j<rows;j++)for(let i=0;i<n-1;i++){
   const a=j*n+i;idx.push(a,a+1,a+n,a+1,a+n+1,a+n)}
  const g=geometry(pos,norm,col,idx);g.setAttribute('ground',new T.Float32BufferAttribute(ground,3));return g
 }
 function riverStrip(from){
  const pos=[],uv=[],idx=[]
  for(let j=0;j<=CHUNK/2;j++){
   const d=from+j*2
   pos.push(path(d)+RIVER_FAR+.15,-.26,-d,path(d)+RIVER_NEAR-.1,-.26,-d);uv.push(0,d,1,d)}
  for(let a=0;a<CHUNK;a+=2)idx.push(a,a+1,a+2,a+1,a+3,a+2)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals();return g
 }

 // --- ślady kopyt, kamyczki, koniczyna i kwiaty namalowane na ziemi ---
 const HOOF=[0,0],GRAVEL=[1,0],CLOVER=[0,1],PATCH=[1,1]
 function decal(off,d,size,turn,[tx,ty],tint,alpha=1){
  const chunk=chunkAt(d),b=chunk.decals??={pos:[],norm:[],col:[],uv:[],idx:[]}
  const x=path(d)+off,h=yaw(d)+turn,right=[Math.cos(h),Math.sin(h)],ahead=[Math.sin(h),-Math.cos(h)],at=b.pos.length/3,c=C(tint)
  for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const px=x+(right[0]*sx+ahead[0]*sy)*size/2,pz=-d+(right[1]*sx+ahead[1]*sy)*size/2
   b.pos.push(px,groundY(px-path(-pz),-pz)+.014,pz);b.norm.push(0,1,0);b.col.push(...shaded(c,ground.at(px-path(-pz),-pz)),alpha)
   b.uv.push(tx*.5+(sx+1)*.25,ty*.5+(1-sy)*.25)}
  b.idx.push(at,at+1,at+2,at,at+2,at+3)
 }
 // tropy: ślady na zmianę lewą i prawą nogą, w rozstawie kopyt, z łagodnym początkiem i końcem
 let walk=3119
 const pace=()=>(walk=(walk*16807)%2147483647)/2147483647
 for(let d=WORLD_FROM+3,i=0;d<WORLD_TO;d+=10,i++){
  const lane=[-1.5,.9,2.3,-2.5,.1][i%5]+(pace()-.5)*.6,drift=(pace()-.5)*.035
  for(let k=0,steps=11+Math.floor(pace()*8);k<steps;k++){
   const fade=Math.min(1,(k+1)/4,(steps-k)/4)
   decal(lane+drift*k+(k%2?.17:-.17)+(pace()-.5)*.04,d+k*.43+(pace()-.5)*.05,.23,(pace()-.5)*.14,HOOF,0xffffff,fade)}
 }
 for(let d=WORLD_FROM;d<WORLD_TO;d+=2.1){ // kamyczki, gęściej przy krawędziach
  const side=deco()<.5?-1:1,off=side*(deco()<.7?2.7+deco()*.95:deco()*2.6)
  decal(off,d+deco(),.65+deco()*.65,deco()*TAU,GRAVEL,0xe2cbb4)
 }
 const greens=[0xffffff,0xe4ffd0,0xfff6c8]
 for(let d=WORLD_FROM;d<WORLD_TO;d+=1.9){
  const right=deco()<.62,off=right?4.5+deco()*4.6:-(4.3+deco()*.75),size=right?1+deco()*1.1:.8+deco()*.35
  if(!castleZone(off,d)&&!(!right&&bridgeAt(d)))decal(off,d+deco(),size,deco()*TAU,deco()<.62?CLOVER:PATCH,greens[Math.floor(deco()*3)])
  if(deco()<.3)decal(-(11+deco()*1.4),d,1.2+deco(),deco()*TAU,PATCH,0xffffff)
 }

 // --- karty listowia: po jednej siatce instancji na kawałek ---
 const quad=new T.BufferGeometry()
 quad.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
 quad.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3))
 quad.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
 quad.setIndex([0,1,2,0,2,3])
 // items: [macierz bryły, karta]; co druga karta na końcu, żeby słabszy telefon mógł ją pominąć
 function leafMesh(items,material){
  const ordered=[...items.filter((q,i)=>i%2===0),...items.filter((q,i)=>i%2===1)],n=ordered.length
  const g=new T.BufferGeometry();for(const key of ['position','normal','uv'])g.setAttribute(key,quad.attributes[key])
  g.setIndex(quad.index)
  const tiles=new Float32Array(n*2),outward=new Float32Array(n*3),sway=new Float32Array(n),mesh=new T.InstancedMesh(g,material,n)
  const x=V(),y=V(),out=V(),basis=new T.Matrix4(),turned=new T.Quaternion(),roll=new T.Quaternion(),m=new T.Matrix4(),size=V(),front=V(0,0,1)
  ordered.forEach(([base,c],i)=>{
   x.crossVectors(up,c.face);if(x.lengthSq()<1e-4)x.set(1,0,0);x.normalize();y.crossVectors(c.face,x)
   turned.setFromRotationMatrix(basis.makeBasis(x,y,c.face)).multiply(roll.setFromAxisAngle(front,c.roll))
   mesh.setMatrixAt(i,m.compose(c.point,turned,size.setScalar(c.size)).premultiply(base))
   mesh.setColorAt(i,c.color)
   out.copy(c.out).transformDirection(base);outward.set([out.x,out.y,out.z],i*3)
   tiles.set([(c.tile%2)*.5,Math.floor(c.tile/2)*.5],i*2);sway[i]=c.sway})
  g.setAttribute('tile',new T.InstancedBufferAttribute(tiles,2));g.setAttribute('outward',new T.InstancedBufferAttribute(outward,3))
  g.setAttribute('sway',new T.InstancedBufferAttribute(sway,1))
  mesh.userData={all:n,half:Math.ceil(n/2)};mesh.computeBoundingSphere()
  return mesh
 }

 // --- chmury: malowane płaszczyzny zwrócone do kamery ---
 const cloudMaterial=()=>new T.MeshBasicMaterial({map:textures.cloud,color:0xfff1e8,transparent:true,opacity:.88,depthWrite:false,alphaTest:.02})
 function billboards(spots,material){
  const pos=[],uv=[],idx=[]
  spots.forEach(([x,y,z,w,h,flip],i)=>{
   pos.push(x-w/2,y-h/2,z,x+w/2,y-h/2,z,x+w/2,y+h/2,z,x-w/2,y+h/2,z)
   uv.push(flip?1:0,0,flip?0:1,0,flip?0:1,1,flip?1:0,1)
   const a=i*4;idx.push(a,a+1,a+2,a,a+2,a+3)})
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
  return still(new T.Mesh(g,material))
 }

 // --- złożenie kawałków ---
 const fine=new Set(['flowers','tuft','rock','pebbles']),lit=[]
 const still=m=>{m.matrixAutoUpdate=false;m.updateMatrix();return m}
 const tiers=(m,high,low)=>{m.userData.high=high;m.userData.low=low;lit.push(m);return m}
 // low: zamiennik materiału na słabszy telefon
 const solidMesh=(g,parent,material=std,low=cheap)=>{const m=still(new T.Mesh(g,material));parent.add(m);tiers(m,material,low);return m}
 for(const chunk of chunks){
  solidMesh(terrain(chunk.from),chunk.group,soil,soilCheap)
  solidMesh(riverStrip(chunk.from),chunk.group,riverMat,riverCheap)
  for(const [kind,list] of chunk.lists){
   const material=kind==='fall'?fallMat:std,mesh=still(new T.InstancedMesh(kinds[kind],material,list.length))
   list.forEach((it,i)=>{mesh.setMatrixAt(i,it.m);if(it.color)mesh.setColorAt(i,it.color)})
   mesh.computeBoundingSphere();chunk.group.add(mesh)
   tiers(mesh,material,kind==='fall'?fallCheap:cheap)
   if(fine.has(kind))chunk.fine.push(mesh)
  }
  const cards=[]
  for(const [kind,list] of chunk.lists)for(const c of kinds[kind].userData.cards??[])for(const it of list)cards.push([it.m,c])
  if(cards.length){const leaves=leafMesh(cards,leafMat);still(leaves);tiers(leaves,leafMat,leafCheap);chunk.group.add(leaves);chunk.leaves.push(leaves)}
  if(chunk.decals){
   const b=chunk.decals,g=geometry(b.pos,b.norm,null,b.idx);g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
   g.setAttribute('color',new T.Float32BufferAttribute(b.col,4)) // czwarta składowa: zanikanie tropu
   const m=still(new T.Mesh(g,decalMat));m.renderOrder=-1;chunk.group.add(m);chunk.fine.push(m)}
  chunk.lists=null;chunk.decals=null
 }

 // --- linia i brama mety ---
 const gate=make(b=>{
  for(let row=0;row<2;row++)for(let i=0;i<16;i++){
   const x=-4+i*.5+.25
   box(b,x,.012,-.25+row*.5,.5,.012,.5,(i+row)%2?0x6a3f8f:0xfffaf0,0,0,0,look('paint'))}
  for(const s of [-1,1]){
   for(let i=0;i<10;i++)surfaced(b,look('paint'),()=>lathe(b,[s*4.55,i*.6,0],[[.2,0],[.2,.6]],12,i%2?0xfffaf0:0xff6fae))
   blob(b,[s*4.55,6.35,0],[.42,.42,.42],0xffe884,0xffae18,{nu:8,nv:14,surf:look('gold')})
   for(const [x,y,c] of [[.35,6.75,0x45c3f7],[-.3,7.05,0xa978f5],[.1,7.45,0xff6185]]){
    blob(b,[s*4.55+x,y,0],[.3,.38,.3],c,c,{nu:7,nv:10,surf:look('paint')})}}
  for(let i=0;i<18;i++)for(let row=0;row<2;row++)
   box(b,-4.25+i*.5,5.38+row*.44,0,.5,.44,.1,(i+row)%2?0x6a3f8f:0xfffaf0,0,0,0,look('cloth'))
  for(const y of [5.12,6.1])tube(b,[[-4.5,y,0],[0,y,0],[4.5,y,0]],.09,.09,0xffc42e,up,8,8,look('gold'))
  for(let i=0;i<13;i++){ // chorągiewki
   const flag=new T.ConeGeometry(.2,.45,4);flag.rotateX(Math.PI)
   surfaced(b,look('cloth'),()=>put(b,flag,C([0xff5c9d,0xff9a3c,0xffd93d,0x5fd98a,0x45c3f7,0xa978f5][i%6]),matrix(-3.9+i*.65,4.82,0,1,1,.25)))}
 })
 bakeShade(gate,{reach:.8,contact:.7,under:.3})
 const gateMesh=solidMesh(gate,root);gateMesh.position.set(path(FINISH),0,-FINISH);gateMesh.rotation.y=-yaw(FINISH);gateMesh.updateMatrix()

 // --- bajkowy zamek; własny materiał, bo ma być widoczny z daleka mimo mgły ---
 const castleGeo=make(b=>{
  const wall=C(0xfff0e4),shade=C(0xd9c4ec),trim=C(0xffc93d)
  function tower(x,z,r,h,roof,flag){
   const from=b.pos.length/3
   surfaced(b,8,()=>lathe(b,[x,0,z],[[r*1.18,-.2],[r*1.15,.8],[r,1],[r,h-.7],[r*1.22,h-.35],[r*1.22,h],[r*.9,h]],18,i=>i<2?shade:wall))
   b.tower??=[];while(b.tower.length<from*3)b.tower.push(0)
   for(let i=from;i<b.pos.length/3;i++)b.tower.push(x,z,r)
   const c=C(roof),light=mix(c,C(0xffffff),.35),rh=r*2.7
   surfaced(b,look('roof'),()=>lathe(b,[x,h,z],[[r*.7,.05],[r*1.48,0],[r*1.12,rh*.14],[r*.6,rh*.45],[r*.22,rh*.8],[0,rh]],18,(i,a)=>mix(c,light,(i%2)*.4+i*.09)))
   box(b,x,h+rh+r*.5,z,.09,r*1.15,.09,0xfff0d6)
   const pennant=new T.ConeGeometry(.42,1.4,3);pennant.rotateZ(-Math.PI/2)
   surfaced(b,look('cloth'),()=>put(b,pennant,C(flag),matrix(x+.72,h+rh+r*.9,z,1,1,.15)))
   blob(b,[x,h+rh+r*1.12,z],[.14,.14,.14],0xffe884,0xffae18,{nu:4,nv:8,surf:look('gold')})
   for(let k=0;k<3;k++){
    const y=h*(.3+k*.22)
    box(b,x,y,z+r+.02,r*.34,r*.55,.1,0x6a4aa8,0,0,0,look('glass'));blob(b,[x,y+r*.27,z+r+.02],[r*.17,r*.17,.06],0x6a4aa8,0x6a4aa8,{nu:4,nv:8,surf:look('glass')})}
  }
  function curtain(x,z,w,h){
   box(b,x,h/2,z,w,h,1.4,wall,0,0,0,8);box(b,x,h,z,w+.1,.25,1.6,shade)
   for(let i=0;i<Math.floor(w/1.1);i++)box(b,x-w/2+.55+i*1.1,h+.42,z+.55,.6,.65,.45,wall,0,0,0,8)
  }
  curtain(-6.4,0,6.4,4.4);curtain(6.4,0,6.4,4.4)
  curtain(0,-.3,6,6.2)
  // brama: łuk ze złotą obwódką
  box(b,0,1.75,.45,3.5,3.5,.12,0x6a3f7f,0,0,0,look('paint'))
  surfaced(b,look('paint'),()=>put(b,new T.CylinderGeometry(1.75,1.75,.12,24,1,false,Math.PI/2,Math.PI),C(0x6a3f7f),matrix(0,3.5,.45,1,1,1,Math.PI/2,0,0)))
  surfaced(b,look('gold'),()=>put(b,new T.TorusGeometry(1.86,.22,8,28,Math.PI),trim,matrix(0,3.5,.55)))
  for(const s of [-1,1])box(b,s*1.86,1.75,.55,.4,3.5,.35,0xffc93d,0,0,0,look('gold'))
  blob(b,[0,5.75,.5],[.55,.55,.2],0xffe884,0xffae18,{nu:6,nv:10,surf:look('gold')})
  tower(-3.4,.3,1.25,8.2,0xff6fae,0x45c3f7);tower(3.4,.3,1.25,8.2,0xff6fae,0x45c3f7)
  tower(-10.2,0,1.6,7,0x8f6fe0,0xff6185);tower(10.2,0,1.6,7,0x8f6fe0,0xff6185)
  // donżon z tyłu
  box(b,0,5,-4.5,8,10,4,wall,0,0,0,8);box(b,0,10,-4.5,8.4,.4,4.4,shade)
  for(const x of [-2.4,0,2.4]){box(b,x,8.2,-2.45,.8,1.3,.1,0x6a4aa8,0,0,0,look('glass'));blob(b,[x,8.85,-2.45],[.4,.4,.06],0x6a4aa8,0x6a4aa8,{nu:4,nv:8,surf:look('glass')})}
  tower(0,-4.6,2.1,13,0x4fb4f0,0xffd93d)
  tower(-4.6,-3.6,1.05,11.4,0xa978f5,0xff9a3c);tower(4.6,-3.6,1.05,11.4,0xa978f5,0xff9a3c)
  for(const s of [-1,1]){
   for(const [x,y,z,r] of [[13,.6,.5,2],[15,1.2,-2,2.4],[12,.2,2,1.1]])blob(b,[s*x,y,z],[r,r*.85,r],0x9be06a,0x34a06a,{lump:.08,nu:8,nv:12,surf:4})
   insert(b,kinds.treePink,null,matrix(s*8,0,3,.7));insert(b,kinds.flowers,null,matrix(s*3.5,0,2,1.8))
   for(const c of kinds.treePink.userData.cards)b.cards.push({...c,point:c.point.clone().multiplyScalar(.7).add(V(s*8,0,3)),size:c.size*.7,sway:c.sway*.7})}
 })
 bakeShade(castleGeo,{reach:2.2,contact:1.8,under:.35})
 const haze={value:0}
 // dokłada do materiału mgiełkę zamku zamiast zwykłej mgły
 function hazed(material){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material)
  const name=before===T.Material.prototype.onBeforeCompile?'':key()
  material.fog=false
  material.onBeforeCompile=(shader,gl)=>{
   before.call(material,shader,gl);shader.uniforms.haze=haze
   shader.fragmentShader='uniform float haze;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',
    `gl_FragColor.rgb=mix(gl_FragColor.rgb,${glsl(horizonParts(0))},haze);`) // zamek stoi na wprost
  }
  material.customProgramCacheKey=()=>'haze-'+name
  return material
 }
 // mocniejszy sprzęt: Standard, żeby złocenia, dachy i okna błyszczały jak w reszcie świata
 const stoneWalls=(Kind,options,finish={})=>hazed(painted(new Kind({vertexColors:true,emissive:0x3a2430,...finish}),textures,options))
 const {roughness,metalness}=MATERIALS.world.castle
 const castleMat=stoneWalls(T.MeshStandardMaterial,{relief,wall:relief,low:!relief},{roughness,metalness})
 const castle=new T.Mesh(castleGeo,castleMat),castleX=path(CASTLE_D-6)
 castle.position.set(castleX,0,-CASTLE_D);root.add(castle);tiers(castle,castleMat,stoneWalls(T.MeshLambertMaterial,{low:true}))
 castle.add(still(leafMesh(castleGeo.userData.cards.map(c=>[new T.Matrix4(),c]),hazed(foliage(textures)))))

 // --- niebo ze słońcem, chmurami, górami i daleką tęczą ---
 root.add(skyMesh(textures))

 let level='high'
 return {
  castle,chunks,shadeAt:ground.at,
  // obłoki u stóp tęczowych bram (spots: [x,y,z,szerokość,wysokość,odbicie])
  clouds(spots){root.add(billboards(spots,cloudMaterial()))},
  update(dist,dt,camera){
   time.value=(time.value+dt)%1000
   windTime.value=(windTime.value+dt)%(400*Math.PI)
   const ahead=level==='low'?62:80
   for(let i=0;i<chunks.length;i++){
    const c=chunks[i];c.group.visible=c.from<dist+ahead&&c.from+CHUNK>dist-14}
   gateMesh.visible=FINISH-dist<ahead+6
   // daleki zamek rysujemy bliżej (przed płaszczyzną obcinania), jako małą sylwetkę w mgiełce
   const dx=castleX-camera.position.x,dz=-CASTLE_D-camera.position.z,far=Math.hypot(dx,dz)
   const k=Math.min(1,112/far)
   castle.position.set(camera.position.x+dx*k,0,camera.position.z+dz*k)
   castle.scale.setScalar(Math.max(k,.42))
   haze.value=ease(60,240,far)*.5
  },
  setQuality(value){
   level=value
   const low=value==='low'
   for(const m of lit)m.material=low?m.userData.low:m.userData.high
   for(const c of chunks){
    for(const m of c.fine)m.visible=!low
    for(const m of c.leaves)m.count=low?m.userData.half:m.userData.all}
   // mapa cieni ziemi nie jest rysowana na low (wróci sama po powrocie na high)
   if(low){shrink(textures);soilShade.dispose()}
  }
 }
}
