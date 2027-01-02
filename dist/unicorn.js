'use strict'
// Jednorożec i gwiazdki. Koń pochodzi z horse-data.js (model „Bay Horse” by vinish.dev, CC BY 4.0,
// przerobiony przez tools/build-horse.js); róg, powieki, grzywa i ogon powstają tutaj w kodzie.
// Korzysta z globalnych T (game.js) i HORSE_DATA dopiero w chwili wywołania.
// Nie wolno tu używać rnd(): to ziarno świata.

const V=(x,y,z)=>new THREE.Vector3(x,y,z),C=hex=>new THREE.Color(hex)
const clamp01=x=>Math.max(0,Math.min(1,x))
const ease=(a,b,x)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t)}

// --- zbieranie geometrii: jeden worek = jedna siatka = jedno wywołanie rysowania
const bag=()=>({pos:[],norm:[],col:[],idx:[]})
function put(b,geo,color,matrix){
 const p=geo.attributes.position,n=geo.attributes.normal,c=geo.attributes.color,base=b.pos.length/3
 const nm=matrix&&new T.Matrix3().getNormalMatrix(matrix),v=V()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);if(matrix)v.applyMatrix4(matrix);b.pos.push(v.x,v.y,v.z)
  v.fromBufferAttribute(n,i);if(nm)v.applyNormalMatrix(nm);b.norm.push(v.x,v.y,v.z)
  if(color)b.col.push(color.r,color.g,color.b);else b.col.push(c.getX(i),c.getY(i),c.getZ(i))}
 if(geo.index)for(const i of geo.index.array)b.idx.push(i+base)
 else for(let i=0;i<p.count;i++)b.idx.push(i+base)
}
function geometry(pos,norm,col,idx){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 if(norm)g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 g.setIndex(idx);if(!norm)g.computeVertexNormals()
 return g
}

// Siatka parametryczna nu x nv, zamknięta dookoła (v). fn(u,k) zwraca [punkt, kolor].
// Orientacja trójkątów jest dobierana tak, by normalne wskazywały na zewnątrz.
function grid(b,nu,nv,fn){
 const pos=[],col=[],idx=[],pts=[]
 for(let i=0;i<=nu;i++)for(let j=0;j<nv;j++){
  const [p,c]=fn(i/nu,j/nv*Math.PI*2,i,j);pts.push(p);pos.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b)}
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
  const a=i*nv+j,d=i*nv+(j+1)%nv;idx.push(a,a+nv,d,d,a+nv,d+nv)}
 const mid=V();for(const p of pts)mid.add(p);mid.divideScalar(pts.length)
 let volume=0;const x=V(),y=V(),z=V()
 for(let i=0;i<idx.length;i+=3){
  x.copy(pts[idx[i]]).sub(mid);y.copy(pts[idx[i+1]]).sub(mid);z.copy(pts[idx[i+2]]).sub(mid)
  volume+=x.dot(y.cross(z))}
 if(volume<0)for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]]
 put(b,geometry(pos,null,col,idx))
}

// Przeciągnięcie spłaszczonej elipsy wzdłuż krzywej (gałęzie, liny, drobne detale świata).
// out(t) wyznacza kierunek grubości, radius(t) półszerokość, flat stosunek grubości do szerokości.
function sweep(b,points,{out,radius,flat=1,color,seg=16,around=8,closed=false}){
 const curve=new T.CatmullRomCurve3(points,closed,'centripetal'),o=V(),w=V()
 grid(b,seg,around,(u,a)=>{
  const t=closed?u%1:u,p=curve.getPoint(t),d=curve.getTangent(t)
  o.copy(typeof out==='function'?out(t,p):out).addScaledVector(d,-o.dot(d)).normalize()
  w.crossVectors(d,o)
  const r=radius(u)
  p.addScaledVector(w,Math.cos(a)*r).addScaledVector(o,Math.sin(a)*r*flat)
  return [p,typeof color==='function'?color(u,a):color]})
}

// --- zakamarki: siatka trafia do kostek, a z punktu na powierzchni wychodzi wachlarz krótkich promieni ---
// reach: jak daleko szukać osłony (m); floor: wysokość ziemi, która też zasłania.
// Zwraca mark(x,y,z) i at(punkt, normalna): 0 otwarte niebo, 1 całkiem zasłonięte.
const RAYS=new Float64Array(Array.from({length:26},(_,i)=>{const y=1-(i+.5)/13,r=Math.sqrt(1-y*y),a=i*2.399963;return [Math.cos(a)*r,y,Math.sin(a)*r]}).flat())
function occluder(pos,idx,reach,floor=-Infinity){
 const cell=reach/5,low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<pos.length;i++){const k=i%3;low[k]=Math.min(low[k],pos[i]);high[k]=Math.max(high[k],pos[i])}
 const [x0,y0,z0]=low.map(v=>v-cell),[nx,ny,nz]=low.map((v,k)=>Math.ceil((high[k]-v)/cell)+3)
 const full=new Uint8Array(nx*ny*nz)
 const slot=(x,y,z)=>{const i=Math.floor((x-x0)/cell),j=Math.floor((y-y0)/cell),k=Math.floor((z-z0)/cell)
  return i<0||j<0||k<0||i>=nx||j>=ny||k>=nz?-1:(k*ny+j)*nx+i}
 const mark=(x,y,z)=>{const s=slot(x,y,z);if(s>=0)full[s]=1}
 for(let t=0;t<idx.length;t+=3){
  const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3
  const edge=(p,q)=>Math.hypot(pos[p]-pos[q],pos[p+1]-pos[q+1],pos[p+2]-pos[q+2])
  const n=Math.max(1,Math.ceil(Math.max(edge(a,b),edge(b,c),edge(c,a))/(cell*.75)))
  for(let i=0;i<=n;i++)for(let j=0;i+j<=n;j++){
   const u=i/n,v=j/n,w=1-u-v
   mark(pos[a]*w+pos[b]*u+pos[c]*v,pos[a+1]*w+pos[b+1]*u+pos[c+1]*v,pos[a+2]*w+pos[b+2]*u+pos[c+2]*v)}}
 function at(x,y,z,ax,ay,az){ // bez tablic i funkcji pomocniczych: to najgorętsza pętla budowy
  let hit=0,all=0
  const sx=x+ax*cell*1.2-x0,sy=y+ay*cell*1.2-y0,sz=z+az*cell*1.2-z0,under=floor-y0,per=1/cell
  for(let r=0;r<RAYS.length;r+=3){
   const dx=RAYS[r],dy=RAYS[r+1],dz=RAYS[r+2],w=dx*ax+dy*ay+dz*az
   if(w<.25)continue
   all+=w
   for(let s=1;s<=5;s++){
    const t=s*cell,py=sy+dy*t,i=Math.floor((sx+dx*t)*per),j=Math.floor(py*per),k=Math.floor((sz+dz*t)*per)
    if(py<under||i>=0&&j>=0&&k>=0&&i<nx&&j<ny&&k<nz&&full[(k*ny+j)*nx+i]){hit+=w*(1-(s-1)/6);break}}}
  // lekki próg: wypukłe powierzchnie nie powinny zacieniać same siebie
  return all?clamp01((hit/all-.08)/.8):0
 }
 return {mark,at}
}

// --- dane modelu ---
function unpack(text,Type){
 const raw=atob(text),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return new Type(bytes.buffer)
}

// --- szkielet: kości modelu i dodatkowe (oddech, dłuższy ogon, pasma grzywy, powieki) ---
const MANE_CHAINS=6,MANE_LEVELS=3
const TAIL_BONES=7
// przedłużenie ogona w przestrzeni gry [y, z]: długie włosie sięga prawie do ziemi
const TAIL_EXTRA=[[.62,1.46],[.36,1.48]],TAIL_TIP=[.1,1.43]
// która kość szyi niesie grzywę na danej stacji grzebienia (0 = potylica, 14 = kłąb)
const maneCarrier=s=>s<2.2?'Head':s<5.2?'Neck3':s<8?'Neck2':s<10.4?'Neck1':'Chest'

function horseRig(pony){
 const data=HORSE_DATA,bones=[],id={},at=[]
 function bone(name,parent,x,y,z){
  const b=new T.Bone(),p=parent===null?null:id[parent],base=p===null?{x:0,y:0,z:0}:at[p]
  b.name=name;b.position.set(x-base.x,y-base.y,z-base.z);(p===null?pony:bones[p]).add(b)
  id[name]=bones.length;bones.push(b);at.push(V(x,y,z));return b
 }
 for(const [name,parent,x,y,z] of data.bones)bone(name,parent<0?null:data.bones[parent][0],x,y,z)
 const spine=at[id.Spine],chest=at[id.Chest]
 bone('Breath','Spine',0,spine.y-.25,(spine.z+chest.z)/2)
 bone('Tail6','Tail5',0,...TAIL_EXTRA[0]);bone('Tail7','Tail6',0,...TAIL_EXTRA[1])
 // pasma grzywy: łańcuszki od grzebienia szyi w dół po stronie, na którą opada
 const crest=crestLine()
 for(let k=0;k<MANE_CHAINS;k++){
  const s=(k+.5)/MANE_CHAINS*(data.crest.length-1),p=crest(s)
  let parent=maneCarrier(s)
  for(let j=0;j<MANE_LEVELS;j++){
   const name='Mane'+k+'_'+j,q=j?p.left[j*2]:p.top
   bone(name,parent,q.x,q.y,q.z);parent=name}}
 // powieki: kość na górnej krawędzi oka, w układzie (bok, góra, na zewnątrz)
 for(const eye of data.eye){
  const {centre,out,right,up,radius}=eyeBasis(eye)
  const top=centre.clone().addScaledVector(up,radius*1.12)
  bone('Lid_'+eye.side,'Head',top.x,top.y,top.z).quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,out))}
 // feet: dla każdej nogi [x, z] podeszwy w układzie kucyka i jej wysokość nad drogą (animation.js)
 return {pony,bones,id,at,meshes:[],skeleton:null,feet:new Float32Array(12),setQuality(){}}
}
function eyeBasis(eye){
 const centre=V(...eye.centre),radius=eye.radius,side=Math.sign(centre.x)
 const out=V(side,.12,-.32).normalize(),right=V().crossVectors(V(0,1,0),out).normalize(),up=V().crossVectors(out,right)
 return {centre,radius,out,right,up,side}
}
// grzebień szyi jako funkcja stacji: punkt na górze i po pięć punktów w dół po obu stronach
function crestLine(){
 const list=HORSE_DATA.crest.map(c=>{
  const point=q=>q&&V(q[0],q[1],q[2]),top=point(c.top)
  const side=(points,sign)=>{let last=top;return points.map(q=>last=point(q)||last.clone().add(V(0,-.07,0)))}
  return {top,left:side(c.left,-1),right:side(c.right,1)}})
 return s=>{
  const x=Math.max(0,Math.min(list.length-1,s)),i=Math.min(list.length-2,Math.floor(x)),t=x-i,a=list[i],b=list[i+1]
  const mix=(p,q)=>p.clone().lerp(q,t)
  return {top:mix(a.top,b.top),left:a.left.map((p,k)=>mix(p,b.left[k])),right:a.right.map((p,k)=>mix(p,b.right[k]))}}
}

// --- wagi skóry: worek dostaje si/sw, po 4 kości na wierzchołek ---
function weigh(b,pairs){
 b.si??=[];b.sw??=[]
 const sum=new Map()
 for(const [i,w] of pairs)if(w>1e-4)sum.set(i,(sum.get(i)||0)+w)
 const top=[...sum].sort((p,q)=>q[1]-p[1]).slice(0,4),total=top.reduce((s,p)=>s+p[1],0)
 for(let j=0;j<4;j++){b.si.push(top[j]?top[j][0]:0);b.sw.push(top[j]?top[j][1]/total:0)}
}
function skinnedMesh(rig,g,material){
 const mesh=new T.SkinnedMesh(g,material)
 mesh.frustumCulled=false // koń jest zawsze w kadrze, a poza siatki zmienia się co klatkę
 rig.pony.add(mesh);rig.meshes.push(mesh)
 if(!rig.skeleton){rig.pony.updateMatrixWorld(true);rig.skeleton=new T.Skeleton(rig.bones)}
 mesh.bind(rig.skeleton,new T.Matrix4())
 return mesh
}
function skinned(b,extra){
 const g=geometry(b.pos,b.norm,b.col,b.idx)
 if(b.sw.length!==b.pos.length/3*4)throw new Error('wierzchołki bez wag')
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.si,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(b.sw,4))
 for(const key in extra)g.setAttribute(key,new T.Float32BufferAttribute(extra[key],2))
 return g
}
// siatka z horse-data.js rozpakowana do zwykłych tablic
function part(p){
 const pos=Array.from(unpack(p.pos,Int16Array),v=>v/8000),norm=Array.from(unpack(p.nrm,Int8Array),v=>v/127)
 const si=Array.from(unpack(p.joints,Uint8Array)),sw=Array.from(unpack(p.weights,Uint8Array),v=>v/255)
 // barwy zapisane są w sRGB, a materiały liczą w przestrzeni liniowej
 const linear=Array.from({length:256},(_,i)=>i>10?Math.pow((i/255+.055)/1.055,2.4):i/255/12.92)
 const col=p.col?Array.from(unpack(p.col,Uint8Array),v=>linear[v]):new Array(pos.length).fill(1)
 return {pos,norm,col,si,sw,uv:p.uv?Array.from(unpack(p.uv,Float32Array)):null,lods:p.idx.map(i=>Array.from(unpack(i,Uint16Array)))}
}

// --- materiały: delikatna poświata na obrysie, żeby biała sierść miała bryłę ---
// pearl: siła perłowego połysku zależnego od kąta patrzenia; fur: faktura krótkiej sierści;
// satin: miękki, satynowy połysk sierści z delikatną tęczą (kolor zostaje biały);
// gloss: jedwabisty połysk biegnący w poprzek włosów (anizotropowy, dwa pasy), bez dodatkowych atrybutów;
// polish: gładka, wypolerowana powierzchnia (róg, kopyta): odbicie otoczenia (materials.js) plus miękki błysk
function softLight(material,{rim=0,lift=0,flat=false,grain=1,pearl=0,satin=0,fur=null,gloss=0,polish=0}={}){
 material.onBeforeCompile=shader=>{
  let f=shader.fragmentShader
  if(fur){shader.uniforms.furMap={value:fur}
   f='uniform sampler2D furMap;\n'+f.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
   #ifdef USE_MAP
   diffuseColor.rgb*=.78+.44*texture2D(furMap,vMapUv*.9).r;
   #endif`)}
  if(pearl)f=f.replace('#include <opaque_fragment>',`{float facing=saturate(dot(normal,normalize(vViewPosition)));
   vec3 hue=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+facing*1.5+vViewPosition.x*.35+vViewPosition.y*.55));
   outgoingLight*=mix(vec3(1.),.8+.42*hue,${pearl.toFixed(2)}*(1.-.55*facing));}
   #include <opaque_fragment>`)
  if(satin)f=f.replace('#include <opaque_fragment>',`{vec3 eye=normalize(vViewPosition);
   float facing=saturate(dot(normal,eye)),toSun=saturate(dot(normal,normalize(directionalLights[0].direction+eye)));
   float sheen=pow(1.-facing,1.7)*.46+pow(toSun,7.)*.3;
   vec3 hue=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+facing*1.3+toSun*.7+vViewPosition.y*.4));
   outgoingLight=mix(outgoingLight,max(outgoingLight,mix(vec3(.88),hue,.68))+.04,sheen*${satin.toFixed(2)});}
   #include <opaque_fragment>`)
  if(polish)f=f.replace('#include <common>','#include <common>\n'+SURROUNDINGS).replace('#include <opaque_fragment>',
   `{vec3 eye=normalize(vViewPosition),mirror=reflect(-eye,normal);
   float facing=saturate(dot(normal,eye));
   vec3 around=surroundings((vec4(mirror,0.)*viewMatrix).xyz,roughnessFactor);
   // lakier na kopytach miesza się z odbiciem, metal rogu odbija otoczenie w swojej barwie
   outgoingLight=mix(outgoingLight,around,(.08+.55*pow(1.-facing,3.))*(1.-metalnessFactor)*${polish.toFixed(2)});
   // metal błyszczy tylko tam, gdzie jest złoty: jasna nasada rogu nie świeci na biało
   float gilt=metalnessFactor>.5?.2+.8*clamp((diffuseColor.r-diffuseColor.b)*2.5,0.,1.):1.;
   outgoingLight+=around*material.specularColor*metalnessFactor*gilt*${polish.toFixed(2)};
   float spot=max(dot(mirror,normalize(vec3(-.45,.36,.82))),0.);
   outgoingLight+=vec3(1.,.96,.9)*(pow(spot,28.)*.75+pow(spot,6.)*.1)*gilt*${polish.toFixed(2)};}
   #include <opaque_fragment>`)
  if(gloss)f=f.replace('#include <opaque_fragment>',`#ifdef USE_MAP
   {vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);vec2 du1=dFdx(vMapUv),du2=dFdy(vMapUv);
   vec3 along=normalize(dp2*du1.x-dp1*du2.x+vec3(0.,1e-8,0.));
   float strand=texture2D(map,vMapUv).g-.55;
   // kierunek z pochodnych jest stały w trójkącie, więc rzutujemy go na gładką normalną
   along=normalize(along-normal*dot(along,normal)+normal*strand*.6);
   vec3 halfway=normalize(directionalLights[0].direction+normalize(vViewPosition));
   // jedwab: wąski jasny pas i szerszy w barwie włosa, przesunięte wzdłuż pasma
   float a=dot(normalize(along+normal*.16),halfway),b=dot(normalize(along-normal*.24),halfway);
   float first=pow(sqrt(max(0.,1.-a*a)),90.),second=pow(sqrt(max(0.,1.-b*b)),20.);
   outgoingLight+=(first*vec3(.34)+second*diffuseColor.rgb*.5)*${gloss.toFixed(2)}*(.55+strand);
   outgoingLight*=.9+strand*.35;}
   #endif
   #include <opaque_fragment>`)
  // włosie widać z obu stron: normalna zawsze „na zewnątrz”, bez odwracania dla tylnej ścianki
  if(flat)f=f.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
  // faktura sierści przygaszona: w pełnej sile wygląda jak plamy, nie jak włos
  if(grain<1)f=f.replace('#include <map_fragment>',`#ifdef USE_MAP
   diffuseColor.rgb*=mix(vec3(1.0),texture2D(map,vMapUv).rgb,${grain.toFixed(2)});
   #endif`)
  shader.fragmentShader=f.replace('#include <opaque_fragment>',
   `{float edge=pow(1.0-saturate(dot(normal,normalize(vViewPosition))),3.0);
   // obrys od strony słońca świeci ciepło, od strony nieba chłodno
   float sunward=clamp(dot(normal,directionalLights[0].direction)*1.2+.55,0.,1.);
   outgoingLight+=mix(vec3(.62,.66,1.0),vec3(1.35,.9,.55),sunward)*edge*${rim.toFixed(2)}*(1.+.5*sunward)+diffuseColor.rgb*${lift.toFixed(2)};}
   #include <opaque_fragment>`)}
 material.customProgramCacheKey=()=>'soft'+rim+','+lift+flat+grain+','+pearl+!!fur+gloss+','+polish+','+satin
 return material
}
function picture(uri,apply,colour){
 if(typeof Image==='undefined')return
 const image=new Image(),texture=new T.Texture(image)
 texture.flipY=false;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4
 if(colour)texture.colorSpace=T.SRGBColorSpace
 image.onload=()=>{texture.needsUpdate=true;apply(texture)}
 image.src=uri
}

// --- zacienienie sierści: zakamarki z modelu, zagłębienia przy nasadach nóg i pas pod grzywą ---
// Wpisane w barwę wierzchołków, więc porusza się razem ze skórą i nic nie kosztuje w klatce.
function coatShade(rig,{pos,norm,si,sw},idx){
 const {joints,belly,neck}=SHADE.unicorn,near=occluder(pos,idx,.45),count=pos.length/3,out=new Float32Array(count)
 const named=names=>new Set(names.map(name=>rig.id[name]))
 const legs=named(['Front_Upper_L','Front_Upper_R','Hind_Upper_L','Hind_Upper_R']),torso=named(['Hips','Spine','Chest'])
 // linie grzebienia, pod którymi leży grzywa (lewa strona szyi szeroko, prawa wąsko)
 const crest=crestLine(),left=[],right=[]
 for(let s=0;s<HORSE_DATA.crest.length-1;s+=.25){const c=crest(s)
  for(const t of [0,.5,1]){left.push(c.top.clone().lerp(c.left[0],t),c.left[0].clone().lerp(c.left[1],t));right.push(c.top.clone().lerp(c.right[0],t))}}
 const closest=(list,p)=>list.reduce((d,q)=>Math.min(d,q.distanceToSquared(p)),Infinity),p=V()
 for(let k=0;k<count;k++){
  p.set(pos[k*3],pos[k*3+1],pos[k*3+2])
  let leg=0,body=0
  for(let j=0;j<4;j++){const i=si[k*4+j],w=sw[k*4+j];if(legs.has(i))leg+=w;else if(torso.has(i))body+=w}
  // skóra dzielona przez nogę i tułów to fałd między nimi; od spodu ciemniejszy
  const fold=Math.min(1,5*leg*body)*(1-.4*ease(1.1,1.6,p.y))
  // powierzchnie patrzące w dół dostają mniej światła z nieba
  const down=p.y>.6?Math.max(0,-norm[k*3+1]-.15):0
  let ao=Math.min(.85,Math.max(near.at(p.x,p.y,p.z,norm[k*3],norm[k*3+1],norm[k*3+2]),fold*.75)*joints+down*belly)
  if(p.y>1.3&&p.z<-.2){
   const under=Math.max(1-ease(.05,.3,Math.sqrt(closest(left,p))),.6*(1-ease(.02,.15,Math.sqrt(closest(right,p)))))
   ao=Math.max(ao,under*neck)}
  out[k]=ao}
 return out
}

// --- sierść ---
function coat(rig){
 const p=part(HORSE_DATA.coat),b={pos:p.pos,norm:p.norm,col:p.col,idx:p.lods[0]}
 // klatka piersiowa dostaje osobną kość, żeby oddech nie ruszał nóg
 const breath=rig.id.Breath,spine=rig.id.Spine,chest=rig.id.Chest,mid=rig.at[breath].z
 b.si=[];b.sw=[]
 for(let k=0;k<b.pos.length/3;k++){
  const f=.75*ease(.75,.15,Math.abs(b.pos[k*3+2]-mid))*ease(1.75,1.5,b.pos[k*3+1]),pairs=[]
  for(let j=0;j<4;j++){
   const i=p.si[k*4+j],w=p.sw[k*4+j],moved=i===spine||i===chest?w*f:0
   pairs.push([i,w-moved],[breath,moved])}
  weigh(b,pairs)}
 rig.coatShade=coatShade(rig,p,p.lods[0])
 for(let i=0;i<b.col.length;i++)b.col[i]*=1-rig.coatShade[i/3|0]*(1-SHADE.tint[i%3])
 const g=skinned(b,{uv:p.uv})
 const {roughness,metalness,satin}=MATERIALS.unicorn.coat
 const material=softLight(new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,color:0xeeebee}),{rim:.36,lift:.09,grain:.55,pearl:.55,satin,fur:furTexture()})
 material.normalScale.set(.3,.3)
 picture(HORSE_DATA.textures.coat,map=>{material.map=map;material.needsUpdate=true},true)
 // mapa nierówności doczytuje się później; słabszy telefon rysuje sierść bez niej
 let normals=null,plain=false
 const relief=()=>{const next=plain?null:normals;if(material.normalMap!==next){material.normalMap=next;material.needsUpdate=true}}
 picture(HORSE_DATA.textures.coatNormal,map=>{normals=map;relief()},false)
 skinnedMesh(rig,g,material)
 const full=g.index,low=new T.Uint16BufferAttribute(p.lods[1],1),high=new T.Uint16BufferAttribute(p.lods[0],1)
 return quality=>{plain=quality==='low';g.setIndex(plain?low:high);relief()}
}

// --- róg: smukły, ze skrętnym rowkiem i cieniutkim gwintem, wyrastający z czoła ---
function horn(b,rig){
 const [x,y,z]=HORSE_DATA.horn,axis=V(0,.8,-.6).normalize(),side=V(1,0,0),front=V().crossVectors(side,axis)
 const base=V(x,y,z).addScaledVector(axis,-.035),len=.56,from=b.pos.length/3
 const deep=C(0xb46a00),light=C(0xffd65c),skin=C(0xd9cfd0)
 grid(b,72,24,(u,a)=>{
  // dwa splecione zwoje i drobniejszy gwint, który biegnie tym samym skrętem
  const ridge=.5+.5*Math.cos(a*2-u*38),fine=.5+.5*Math.cos(a*6-u*114),collar=1+.5*ease(.14,0,u)
  const r=(.046*Math.pow(1-u,.85)+.0035)*(.72+.34*Math.pow(ridge,.6)+.05*fine)*collar*(u>.999?0:1)
  const p=base.clone().addScaledVector(axis,u*len).addScaledVector(side,Math.cos(a)*r).addScaledVector(front,Math.sin(a)*r)
  const c=deep.clone().lerp(light,ease(.1,.95,ridge)*.72+u*.22+fine*.1)
  return [p,c.lerp(skin,ease(.13,.04,u))]})
 for(let k=from;k<b.pos.length/3;k++)weigh(b,[[rig.id.Head,1]])
}
// powieki: czasza na gałce ocznej; skala kości w pionie zwija ją pod górną krawędź
function eyelids(b,rig){
 const skin=C(0xc9b9c2),edge=C(0x3a2730)
 for(const eye of HORSE_DATA.eye){
  const {centre,out,right,up,radius}=eyeBasis(eye),bone=rig.id['Lid_'+eye.side],from=b.pos.length/3
  grid(b,14,24,(u,a)=>{
   const t=u*1.38,r=radius*(1.13-(u>.999?.08:0))
   const p=centre.clone().addScaledVector(out,Math.cos(t)*r).addScaledVector(right,Math.cos(a)*Math.sin(t)*r).addScaledVector(up,Math.sin(a)*Math.sin(t)*r)
   // ciemna linia rzęs w poprzek dolnej części: zamknięte oko czyta się jako oko, nie guzik
   const line=1-ease(.05,.14,Math.abs(p.clone().sub(centre).dot(up)/radius+.28+.3*Math.pow(p.clone().sub(centre).dot(right)/radius,2)))
   return [p,skin.clone().lerp(edge,line)]})
  for(let k=from;k<b.pos.length/3;k++)weigh(b,[[bone,1]])}
}
// kopyta, rzęsy z powiekami i róg: jedna siatka z kolorami wierzchołków, trzy grupy materiałów
// (wypolerowane kopyta, matowe powieki, perłowozłoty róg); słabszy telefon rysuje całość jednym
function details(rig){
 const b={pos:[],norm:[],col:[],idx:[],si:[],sw:[]}
 const copy=data=>{const p=part(data),base=b.pos.length/3
  b.pos.push(...p.pos);b.norm.push(...p.norm);b.col.push(...p.col);b.si.push(...p.si);b.sw.push(...p.sw)
  for(const i of p.lods[0])b.idx.push(i+base)}
 copy(HORSE_DATA.hoofs);const hoofs=b.idx.length
 copy(HORSE_DATA.lashes);eyelids(b,rig);const skin=b.idx.length
 horn(b,rig)
 const geo=skinned(b);geo.addGroup(0,hoofs,0);geo.addGroup(hoofs,skin-hoofs,1);geo.addGroup(skin,b.idx.length-skin,2)
 const surface=({roughness,metalness},options,extra)=>softLight(new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,...extra}),options)
 const {hoof,lashes,horn:gilt}=MATERIALS.unicorn
 const matt=surface(lashes,{rim:.16,lift:.06})
 const polished=[surface(hoof,{rim:.14,lift:.05,polish:.62*hoof.reflect}),matt,surface(gilt,{rim:.12,lift:.08,polish:gilt.reflect},{emissive:0x4a2e00})]
 const mesh=skinnedMesh(rig,geo,polished)
 return quality=>{mesh.material=quality==='low'?matt:polished}
}
function eyes(rig){
 const p=part(HORSE_DATA.eyes)
 const material=new T.MeshStandardMaterial({color:0x8b7480,...MATERIALS.unicorn.eye})
 picture(HORSE_DATA.textures.eye,map=>{material.map=map;material.needsUpdate=true},true)
 skinnedMesh(rig,skinned({pos:p.pos,norm:p.norm,col:p.col,idx:p.lods[0],si:p.si,sw:p.sw},{uv:p.uv}),material)
 // błysk w oku: to on sprawia, że spojrzenie jest żywe
 const shine=bag();shine.si=[];shine.sw=[]
 for(const eye of HORSE_DATA.eye){
  const {centre,out,right,up,radius,side}=eyeBasis(eye)
  for(const [x,y,size] of [[-.28*side,.38,.17],[.3*side,-.22,.08]]){
   const at=centre.clone().addScaledVector(right,x*radius).addScaledVector(up,y*radius).addScaledVector(out,radius*Math.sqrt(1-x*x-y*y)*1.01)
   const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),at.clone().sub(centre).normalize()),r=radius*size
   put(shine,new T.SphereGeometry(1,7,5),C(0xffffff),new T.Matrix4().compose(at,q,V(r,r,r*.35)))}}
 for(let k=0;k<shine.pos.length/3;k++)weigh(shine,[[rig.id.Head,1]])
 skinnedMesh(rig,skinned(shine),new T.MeshBasicMaterial({vertexColors:true}))
}

// faktura sierści: tysiące krótkich, jaśniejszych i ciemniejszych włosków (kafel bez szwów)
function furTexture(){
 const S=128,rand=dice(5501),value=new Float32Array(S*S).fill(.5)
 for(let n=0;n<1500;n++){
  const x=rand()*S,y=rand()*S,len=4+rand()*9,lean=(rand()-.5)*.55,shade=rand()<.5?.12+rand()*.2:.68+rand()*.3
  for(let j=0;j<len;j++){
   const k=((y+j|0)%S)*S+((x+lean*j+S|0)%S)
   value[k]+=(shade-value[k])*.75*Math.sin(Math.PI*(j+.5)/len)}}
 const data=new Uint8Array(S*S*4);for(let i=0;i<S*S;i++)data.fill(Math.round(value[i]*255),i*4,i*4+4)
 const texture=new T.DataTexture(data,S,S)
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true
 return texture
}

// --- włosie: wstążki z teksturą cienkich włosów ---
const RAINBOW=[0xff6fae,0xff9d5c,0xffd75e,0x6fdc9a,0x55bdf5,0xa784f2]
// własne losowanie grzywy i ogona: zawsze ten sam układ, bez rnd()
function dice(seed){return ()=>(seed=seed*16807%2147483647)/2147483647}
// tekstura pasma: kilkadziesiąt włosów o różnej grubości, jasności i długości
function strandTexture(){
 const W=128,H=256,rand=dice(9241),alpha=new Float32Array(W*H),light=new Float32Array(W*H).fill(.82)
 const tint=new Float32Array(W*H) // perłowe odchyłki barwy pojedynczych włosów: cieplej albo chłodniej
 for(let n=0;n<104;n++){
  const x=6+rand()*(W-12),width=.55+rand()*1.25,end=.62+rand()*.38,shade=.5+rand()*.5,wave=rand()*6.3,bend=(rand()-.5)*7,warm=rand()*2-1
  for(let y=0;y<H*end;y++){
   const v=y/H,cx=x+Math.sin(v*5+wave)*1.6+bend*v*v,w=width*(1-Math.pow(v/end,3)*.75)
   for(let i=Math.floor(cx-w-1);i<=cx+w+1;i++){
    if(i<0||i>=W)continue
    const a=clamp01(w+.5-Math.abs(i-cx)),k=y*W+i
    if(a>alpha[k]*.9){light[k]=shade+(1-shade)*Math.max(0,1-Math.abs(i-cx)/w)*.6;tint[k]=warm}
    alpha[k]=Math.max(alpha[k],a)}}}
 // u nasady pasmo jest pełne, dalej rozdziela się na włosy
 for(let y=0;y<H;y++){
  const v=y/H,solid=ease(.34,.03,v)
  for(let x=0;x<W;x++){
   const k=y*W+x,side=Math.min(x,W-1-x)/(W*.16)
   // także pełna nasada ma prążki pojedynczych włosów
   if(solid>0&&alpha[k]<.4){light[k]=.66+.34*Math.abs(Math.sin(x*1.9+Math.sin(x*.7+v*6)*1.4));tint[k]=Math.sin(x*.61)}
   alpha[k]=Math.max(alpha[k],solid*clamp01(side))}}
 // mipmapy ręcznie: z daleka włosie nie może znikać, więc pilnujemy pokrycia
 const covered=a=>a.reduce((s,v)=>s+(v>.4),0)/a.length,target=covered(alpha),mipmaps=[]
 let w=W,h=H,a=alpha,l=light,c=tint
 for(;;){
  let lo=.2,hi=6
  if(mipmaps.length)for(let i=0;i<9;i++){const m=(lo+hi)/2;if(a.reduce((s,v)=>s+(v*m>.4),0)/a.length<target)lo=m;else hi=m}
  const k=mipmaps.length?(lo+hi)/2:1,rgba=new Uint8Array(w*h*4)
  for(let i=0;i<w*h;i++){for(let n=0;n<3;n++)rgba[i*4+n]=Math.round(clamp01(l[i]*(1+(n-1)*-.09*c[i]))*255);rgba[i*4+3]=Math.round(clamp01(a[i]*k)*255)}
  mipmaps.push({data:rgba,width:w,height:h})
  if(w===1&&h===1)break
  const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),na=new Float32Array(nw*nh),nl=new Float32Array(nw*nh),nc=new Float32Array(nw*nh)
  for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
   let sa=0,sl=0,sc=0
   for(const dy of [0,1])for(const dx of [0,1]){const j=Math.min(h-1,y*2+dy)*w+Math.min(w-1,x*2+dx);sa+=a[j];sl+=l[j];sc+=c[j]}
   na[y*nw+x]=sa/4;nl[y*nw+x]=sl/4;nc[y*nw+x]=sc/4}
  w=nw;h=nh;a=na;l=nl;c=nc}
 const texture=new T.DataTexture(mipmaps[0].data,W,H)
 texture.mipmaps=mipmaps;texture.generateMipmaps=false
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true
 return texture
}
// pasmo wzdłuż punktów: trzy rzędy wierzchołków (lekko wypukłe), u w poprzek, v od nasady do końca.
// outward(t,p) wskazuje, w którą stronę pasmo jest „na zewnątrz”, colour(t) i bind(t,p) dają barwę i wagi.
function ribbon(b,points,{width,seg,outward,colour,bind,depth=t=>t}){
 const curve=new T.CatmullRomCurve3(points,false,'centripetal'),base=b.pos.length/3,side=V(),n=V()
 for(let i=0;i<=seg;i++){
  const t=i/seg,p=curve.getPoint(t),d=curve.getTangent(t),out=outward(t,p)
  side.crossVectors(d,out).normalize();n.crossVectors(side,d).normalize()
  const w=width*(.55+.45*ease(0,.25,t))*(1-.8*t*t*t),c=colour(t),pairs=bind(t,p)
  // nasada pasma, przy skórze, leży w cieniu pozostałych
  const dim=SHADE.unicorn.hair*(1-ease(0,.4,depth(t)))
  c.r*=1-dim*(1-SHADE.tint[0]);c.g*=1-dim*(1-SHADE.tint[1]);c.b*=1-dim*(1-SHADE.tint[2])
  for(let j=0;j<3;j++){
   const u=j/2,q=p.clone().addScaledVector(side,(u-.5)*w).addScaledVector(n,j===1?w*.22:0)
   const m=n.clone().addScaledVector(side,(u-.5)*.7).normalize()
   b.pos.push(q.x,q.y,q.z);b.norm.push(m.x,m.y,m.z);b.col.push(c.r,c.g,c.b);b.uv.push(u,t);weigh(b,pairs)}}
 for(let i=0;i<seg;i++)for(let j=0;j<2;j++){const a=base+i*3+j;b.idx.push(a,a+3,a+1,a+1,a+3,a+4)}
}
// miękka tęcza: x biegnie po kolejnych barwach i zawija się
function rainbow(x){
 const n=RAINBOW.length,u=((x%n)+n)%n,i=Math.floor(u)
 return C(RAINBOW[i]).lerp(C(RAINBOW[(i+1)%n]),ease(.15,.85,u-i))
}
// barwa pasma: u nasady prawie perłowa, dalej nasycona
const hairColour=(hue,jitter)=>t=>rainbow(hue+t*2.4).lerp(C(0xfff4fb),.5*ease(.4,0,t)).multiplyScalar(jitter)

function maneLocks(b,rig){
 const crest=crestLine(),rand=dice(3571),last=HORSE_DATA.crest.length-1
 const chain=(k,j)=>rig.id['Mane'+k+'_'+j]
 // wagi: nasada trzyma się szyi, dalej przejmują ją kolejne kości dwóch sąsiednich pasm
 const bind=(s,hold)=>t=>{
  const x=Math.max(0,Math.min(MANE_CHAINS-1,s/last*MANE_CHAINS-.5)),k=Math.floor(x),k2=Math.min(MANE_CHAINS-1,k+1),f=x-k
  const free=ease(.08,.3,t)*hold,mid=ease(.28,.55,t),low=ease(.55,.85,t)
  const pairs=[[rig.id[maneCarrier(s)],1-free]]
  for(const [j,w] of [[0,1-mid],[1,mid*(1-low)],[2,mid*low]])pairs.push([chain(k,j),free*w*(1-f)],[chain(k2,j),free*w*f])
  return pairs}
 const outward=side=>()=>V(side,.25,.1).normalize()
 function lock(i,layer){
  // opadająca kurtyna po lewej stronie szyi (tę widać z kamery gry razem z grzbietem)
  const s=(i+rand()*.8)/46*last*.98,c=crest(s),off=.018+layer*.022+rand()*.018,length=(.3+.34*rand())*(.65+.35*ease(0,4,s))
  const out=q=>q.clone().add(V(-off,off*.25,0))
  const end=out(c.left[3]),sweep=.16+.16*rand(),curl=(rand()-.35)*.09,fan=.3+rand()*.9
  const points=[c.top.clone().add(V(.015,-.012,0)),c.top.clone().add(V(-.02-off*.5,.035+off*.5,.02)),out(c.left[0]),out(c.left[1]).add(V(-.015*fan,0,0)),out(c.left[2]).add(V(-.01-.045*fan,0,sweep*.25)),
   end.clone().add(V(-.035-curl-.08*fan,-length*.3,sweep*.65)),end.clone().add(V(-.01+curl-.11*fan,-length*.62,sweep*1.15)),end.clone().add(V(-.06-curl-.13*fan,-length*.78,sweep*1.75))]
  ribbon(b,points,{width:.085+rand()*.05,seg:9,outward:outward(-1),colour:hairColour(s*.4+rand()*.45,.9+rand()*.16),bind:bind(s,1)})
 }
 function fringe(i){
  // krótsze pasma po prawej stronie, żeby grzywa miała objętość także z drugiej strony
  const s=(i+rand()*.8)/18*last*.97,c=crest(s),off=.016+rand()*.018
  const out=q=>q.clone().add(V(off,off*.2,0)),sweep=.1+.1*rand()
  ribbon(b,[c.top.clone().add(V(-.015,-.012,0)),c.top.clone().add(V(.025,.04,.02)),out(c.right[0]),out(c.right[1]),out(c.right[2]).add(V(.01,0,sweep*.5)),out(c.right[3]).add(V(.035,-.02,sweep))],
   {width:.09+rand()*.04,seg:7,outward:outward(1),colour:hairColour(s*.4+.9+rand()*.4,.88+rand()*.14),bind:bind(s,.25)})
 }
 function ridge(i){
  // pasma kładące się wzdłuż grzebienia: widoczne z góry i z tyłu
  const s=(i+rand()*.9)/28*(last-1.5),lift=.02+rand()*.04,lean=.03-rand()*.12
  const at=(d,y,x)=>crest(s+d).top.clone().add(V(x,y,0))
  ribbon(b,[at(0,-.015,0),at(.5,lift,lean*.3),at(1.6,lift*1.1,lean),at(2.8,lift*.4,lean*1.6),at(3.8,-.03,lean*2.2)],
   {width:.06+rand()*.045,seg:7,outward:()=>V(-.35,1,0).normalize(),colour:hairColour(s*.4+rand()*.6,.92+rand()*.14),bind:bind(s+1.5,.5)})
 }
 // najpierw pasma podstawowe (tyle rysuje też słabszy telefon), potem zagęszczające
 for(let i=0;i<46;i+=2)lock(i,0)
 for(let i=0;i<18;i+=2)fringe(i)
 for(let i=0;i<28;i+=2)ridge(i)
 const low=b.idx.length
 for(let i=1;i<46;i+=2)lock(i,1)
 for(let i=0;i<24;i++)lock(i*1.9+.4,2)
 for(let i=1;i<18;i+=2)fringe(i)
 for(let i=1;i<28;i+=2)ridge(i)
 return low
}
function forelock(b,rig){
 const rand=dice(1187),head=[[rig.id.Head,1]],top=HORSE_DATA.forelock[0][2]
 for(let i=0;i<20;i++){
  // spomiędzy uszu, za rogiem, i w dół obok oka: głównie na tę stronę, co grzywa
  const side=i%3===0?1:-1,wide=rand()*.055,length=.35+rand()*.65,back=rand()*.035
  const at=(x,y,z)=>V(side*x,y,z+back)
  const points=[V(side*rand()*.025,top[1]-.012,top[2]+.02+back),at(.03+wide*.3,top[1]+.028+rand()*.022,-1.55),
   at(.09+wide*.6,top[1]-.005,-1.585),at(.128+wide,2.18,-1.59),at(.135+wide,2.17-.15*length,-1.57),at(.13+wide*1.3,2.15-.3*length,-1.53)]
  ribbon(b,points,{width:.032+rand()*.032,seg:8,outward:()=>V(side,.35,-.3).normalize(),colour:hairColour(rand()*1.6+(side>0?.6:0),.92+rand()*.12),bind:()=>head})
 }
}
// oś ogona: nasada i kolejne stawy aż po koniec włosia
function tailAxis(rig){
 const joints=[1,2,3,4,5,6,7].map(i=>rig.at[rig.id['Tail'+i]].clone());joints.push(V(0,...TAIL_TIP))
 const lengths=[0];for(let i=1;i<joints.length;i++)lengths.push(lengths[i-1]+joints[i].distanceTo(joints[i-1]))
 const total=lengths.at(-1)
 return {joints,u:lengths.map(l=>l/total),curve:new T.CatmullRomCurve3(joints,false,'centripetal')}
}
function tailLocks(b,rig){
 const {u:stops,curve}=tailAxis(rig),rand=dice(7717),bones=[1,2,3,4,5,6,7].map(i=>rig.id['Tail'+i])
 const bind=v=>{
  const pairs=[[rig.id.Hips,ease(.08,0,v)]]
  for(let i=0;i<TAIL_BONES;i++){
   const from=i?ease(stops[i]-.05,stops[i]+.05,v):1,to=i<TAIL_BONES-1?ease(stops[i+1]-.05,stops[i+1]+.05,v):0
   pairs.push([bones[i],from-to])}
  return pairs}
 function lock(i,count,spread){
  const angle=i/count*Math.PI*2+rand()*.5,from=rand()*rand()*.3,to=.72+rand()*.28,turn=(rand()-.5)*1.3,phase=rand()*6.3
  const points=[],values=[]
  for(let k=0;k<7;k++){
   const v=from+(to-from)*k/6,p=curve.getPointAt(v),d=curve.getTangentAt(v),side=V(1,0,0),top=V().crossVectors(d,side).normalize()
   const a=angle+turn*v,r=(.04+spread*Math.sin(Math.PI*Math.min(1,v*.93))+.012*Math.sin(v*11+phase))*(.25+.75*ease(0,.22,v))
   points.push(p.addScaledVector(side,Math.sin(a)*r*1.15).addScaledVector(top,Math.cos(a)*r*.8));values.push(v)}
  const colour=hairColour(angle/(Math.PI*2)*6+rand()*.6,.88+rand()*.16)
  ribbon(b,points,{width:.09+rand()*.065,seg:13,colour:t=>colour(t*.8),bind:t=>bind(from+(to-from)*t),depth:t=>(from+(to-from)*t)*1.5,
   outward:(t,p)=>{const v=from+(to-from)*t,o=p.clone().sub(curve.getPointAt(v));return o.lengthSq()<1e-6?V(0,0,1):o.normalize()}})
 }
 for(let i=0;i<32;i++)lock(i,32,.18+rand()*.09)
 const low=b.idx.length
 for(let i=0;i<24;i++)lock(i+.5,24,.11+rand()*.08)
 for(let i=0;i<20;i++)lock(i+.2,20,.04+rand()*.06)
 return low
}
function hair(rig){
 const strands=strandTexture()
 // słabszy telefon: włosie bez połysku liczonego dla każdego piksela
 const [material,simple]=[1,0].map(gloss=>{
  const {roughness,metalness,silk}=MATERIALS.unicorn.hair
  const m=softLight(new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide,alphaTest:.4}),{rim:.14,lift:.2,flat:true,gloss:gloss*silk})
  m.alphaToCoverage=true;m.map=strands;return m})
 // grzywa z grzywką i ogon to jedna siatka; słabszy telefon rysuje tylko pasma podstawowe
 const make=()=>({pos:[],norm:[],col:[],uv:[],idx:[],si:[],sw:[]})
 const mane=make(),tail=make()
 forelock(mane,rig)
 const maneLow=maneLocks(mane,rig),tailLow=tailLocks(tail,rig)
 const meshes=[[mane,maneLow],[tail,tailLow]].map(([b,low])=>{
  const g=skinned(b,{uv:b.uv});return [g,low,b.idx.length,skinnedMesh(rig,g,material)]})
 return quality=>{for(const [g,low,all,mesh] of meshes){g.setDrawRange(0,quality==='low'?low:all);mesh.material=quality==='low'?simple:material}}
}

// Buduje konia w grupie pony. W trybie uproszczonym powstaje sam szkielet (rysuje go lite.js).
function unicornModel(pony,lite){
 const rig=horseRig(pony)
 if(lite){pony.updateMatrixWorld(true);return rig}
 const coatQuality=coat(rig)
 const detailQuality=details(rig);eyes(rig)
 const hairQuality=hair(rig)
 rig.setQuality=quality=>{coatQuality(quality);detailQuality(quality);hairQuality(quality)}
 return rig
}

// --- miękkie cienie kontaktowe: kilka krążków z zanikającym brzegiem w jednej siatce ---
// set(numer, x, z, promień w bok, promień wzdłuż, obrót, krycie w środku); bez alokacji w klatce
function contactShadows(count,colour){
 // profile [promień, krycie]: krążek 0 (tułów) ma szerszy środek, kopyta bardziej miękki
 const BODY=[[0,1],[.62,.86],[.84,.42],[1,0]],HOOFS=[[0,1],[.45,.8],[.74,.34],[1,0]],SEG=20,SIZE=1+(HOOFS.length-1)*SEG
 const pos=new Float32Array(count*SIZE*3),col=new Float32Array(count*SIZE*4).fill(1),idx=[]
 for(let d=0;d<count;d++){
  const base=d*SIZE,at=(r,i)=>base+1+(r-1)*SEG+i%SEG
  for(let i=0;i<SEG;i++){
   idx.push(base,at(1,i+1),at(1,i))
   for(let r=1;r<HOOFS.length-1;r++)idx.push(at(r,i),at(r,i+1),at(r+1,i),at(r,i+1),at(r+1,i+1),at(r+1,i))}}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,4));g.setIndex(idx)
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:colour,vertexColors:true,transparent:true,depthWrite:false}))
 mesh.frustumCulled=false
 function set(d,x,z,rx,rz,turn,alpha){
  const cos=Math.cos(turn),sin=Math.sin(turn),RINGS=d?HOOFS:BODY
  let k=d*SIZE
  for(let r=0;r<RINGS.length;r++){
   const [radius,weight]=RINGS[r],n=r?SEG:1
   for(let i=0;i<n;i++,k++){
    const a=i/SEG*Math.PI*2,lx=Math.cos(a)*radius*rx,lz=Math.sin(a)*radius*rz
    pos[k*3]=x+cos*lx+sin*lz;pos[k*3+1]=.021+d*.001;pos[k*3+2]=z-sin*lx+cos*lz
    col[k*4+3]=alpha*weight}}
 }
 const update=()=>{g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true}
 return {mesh,set,update}
}

// --- pulchna gwiazdka: zaokrąglony obrys i wypukły przekrój po obu stronach
function starGeometry(){
 const corner=i=>{const a=i*Math.PI/5,r=i%2?.34:.68;return new T.Vector2(Math.sin(a)*r,Math.cos(a)*r)}
 const outline=[]
 for(let i=0;i<10;i++){
  const p=corner(i),round=i%2?.24:.3
  const from=p.clone().lerp(corner((i+9)%10),round),to=p.clone().lerp(corner((i+1)%10),round)
  const curve=new T.QuadraticBezierCurve(from,p,to)
  for(let j=0;j<5;j++)outline.push(curve.getPoint(j/4))}
 const n=outline.length,rings=[1,.95,.84,.66,.44,.22],pos=[],idx=[]
 const add=(x,y,z)=>pos.push(x,y,z)/3-1
 const rim=outline.map(p=>add(p.x,p.y,0))
 for(const side of [1,-1]){
  const loops=rings.map((s,r)=>r?outline.map(p=>add(p.x*s,p.y*s,side*.17*Math.sqrt(1-Math.pow(s,2.4)))):rim)
  const centre=add(0,0,side*.17)
  const tri=(a,b,c)=>side>0?idx.push(a,c,b):idx.push(a,b,c)
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   for(let r=0;r<rings.length-1;r++){
    tri(loops[r][i],loops[r][j],loops[r+1][i]);tri(loops[r+1][i],loops[r][j],loops[r+1][j])}
   tri(loops[rings.length-1][i],loops[rings.length-1][j],centre)}}
 return geometry(pos,null,null,idx)
}
