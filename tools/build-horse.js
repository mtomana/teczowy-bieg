#!/usr/bin/env node
// Zamienia model „Bay Horse” (vinish.dev, CC BY 4.0) z assets/ w klasyczny skrypt dist/horse-data.js,
// który działa także po otwarciu index.html z dysku (file:// nie pozwala pobierać plików).
// Do samej gry nie jest potrzebny. Uruchomienie (raz, poza repozytorium instalujemy bibliotekę):
//   npm i --prefix /tmp/hb meshoptimizer@1.2.0
//   NODE_PATH=/tmp/hb/node_modules node tools/build-horse.js
'use strict'
const fs=require('node:fs'),path=require('node:path')
const {MeshoptSimplifier}=require('meshoptimizer')

const SRC=path.join(__dirname,'../assets/bay-horse-CC-BY-4.0.glb'),OUT=path.join(__dirname,'../dist/horse-data.js')
const SCALE=1.1
// przestrzeń gry: koń patrzy w -Z, podeszwy na y=0, nogi wyśrodkowane wokół z=0
const MID_Z=-.155
const toPony=([x,y,z])=>[-x*SCALE,(y-.01)*SCALE,-(z-MID_Z)*SCALE]
const toPonyDir=([x,y,z])=>[-x,y,-z]
// trójkąty po redukcji
const COAT_HIGH=21000,COAT_LOW=11000

// --- GLB ---
const glb=fs.readFileSync(SRC),jsonLength=glb.readUInt32LE(12)
const gltf=JSON.parse(glb.subarray(20,20+jsonLength)),bin=glb.subarray(28+jsonLength)
const COMPONENT={5120:[Int8Array,127],5121:[Uint8Array,255],5122:[Int16Array,32767],5123:[Uint16Array,65535],5125:[Uint32Array,1],5126:[Float32Array,1]}
const WIDTH={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}
function accessor(index){
 const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView],[Type,max]=COMPONENT[a.componentType],n=WIDTH[a.type]
 const bytes=Type.BYTES_PER_ELEMENT,stride=view.byteStride||n*bytes,start=(view.byteOffset||0)+(a.byteOffset||0),out=[]
 const data=new DataView(bin.buffer,bin.byteOffset,bin.byteLength)
 const read={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType]
 for(let i=0;i<a.count;i++){
  const row=[];for(let k=0;k<n;k++){const v=data[read](start+i*stride+k*bytes,true);row.push(a.normalized?v/max:v)}
  out.push(row)}
 return out
}
const material=p=>gltf.materials[p.material].name
const prims=Object.fromEntries(gltf.meshes[0].primitives.map(p=>[material(p),p]))
const read=name=>{
 const p=prims[name],a=p.attributes
 return {pos:accessor(a.POSITION),nrm:accessor(a.NORMAL),uv:a.TEXCOORD_0===undefined?null:accessor(a.TEXCOORD_0),
  joints:accessor(a.JOINTS_0),weights:accessor(a.WEIGHTS_0),idx:Uint32Array.from(accessor(p.indices),r=>r[0])}
}

// --- kości ---
const skin=gltf.skins[0],joints=skin.joints
const nodes=gltf.nodes,parentOf={}
nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parentOf[c]=i))
const add=(a,b)=>a.map((v,i)=>v+b[i])
const restWorld=i=>i===undefined?[0,0,0]:add(restWorld(parentOf[i]),nodes[i].translation||[0,0,0])
for(const i of joints)if(nodes[i].rotation||nodes[i].scale)throw new Error('spoczynek z obrotem nie jest obsługiwany: '+nodes[i].name)
const bones=joints.map(i=>[nodes[i].name,joints.indexOf(parentOf[i]),...toPony(restWorld(i)).map(v=>+v.toFixed(5))])
const boneModel=Object.fromEntries(joints.map(i=>[nodes[i].name,restWorld(i)]))

// --- spawanie i redukcja ---
function weld(m){
 const seen=new Map(),map=new Uint32Array(m.pos.length),keep=[]
 for(let i=0;i<m.pos.length;i++){
  const key=[...m.pos[i].map(v=>Math.round(v*2e4)),...m.nrm[i].map(v=>Math.round(v*40)),...(m.uv?m.uv[i].map(v=>Math.round(v*2e3)):[]),...m.joints[i],...m.weights[i].map(v=>Math.round(v*50))].join()
  let k=seen.get(key);if(k===undefined){k=keep.length;keep.push(i);seen.set(key,k)}map[i]=k}
 const pick=a=>a&&keep.map(i=>a[i])
 return {pos:pick(m.pos),nrm:pick(m.nrm),uv:pick(m.uv),joints:pick(m.joints),weights:pick(m.weights),idx:m.idx.map(i=>map[i])}
}
function simplify(m,triangles,error){
 if(m.idx.length/3<=triangles)return m.idx
 const pos=Float32Array.from(m.pos.flat()),nrm=Float32Array.from(m.nrm.flat())
 return MeshoptSimplifier.simplifyWithAttributes(m.idx,pos,3,nrm,3,[.4,.4,.4],null,triangles*3,error)[0]
}
// wyrzuca nieużywane wierzchołki; lods to kolejne listy indeksów na tych samych wierzchołkach
function compact(m,lods){
 const map=new Map(),keep=[]
 const out=lods.map(idx=>Array.from(idx,i=>{let k=map.get(i);if(k===undefined){k=keep.length;keep.push(i);map.set(i,k)}return k}))
 const pick=a=>a&&keep.map(i=>a[i])
 return {pos:pick(m.pos),nrm:pick(m.nrm),uv:pick(m.uv),joints:pick(m.joints),weights:pick(m.weights),col:pick(m.col),lods:out}
}
function merge(list){
 const out={pos:[],nrm:[],uv:[],joints:[],weights:[],col:[],idx:[]}
 for(const m of list){
  const base=out.pos.length
  for(const key of ['pos','nrm','joints','weights','col'])out[key].push(...m[key])
  out.uv.push(...(m.uv||m.pos.map(()=>[0,0])))
  for(const i of m.idx)out.idx.push(i+base)}
 out.idx=Uint32Array.from(out.idx)
 return out
}

// --- wektory ---
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const scale=(a,k)=>a.map(v=>v*k),norm=a=>scale(a,1/(Math.hypot(...a)||1))
const lerp=(a,b,t)=>a+(b-a)*t,mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

// --- promień na siatce skóry (przestrzeń modelu) ---
const coatRaw=weld(read('Coat'))
const triangles=[];for(let i=0;i<coatRaw.idx.length;i+=3)triangles.push([0,1,2].map(k=>coatRaw.pos[coatRaw.idx[i+k]]))
function cast(origin,dir){
 const d=norm(dir);let best=null,bestT=1e9
 for(const [a,b,c] of triangles){
  const e1=sub(b,a),e2=sub(c,a),p=cross(d,e2),det=dot(e1,p)
  if(Math.abs(det)<1e-12)continue
  const s=sub(origin,a),u=dot(s,p)/det;if(u<0||u>1)continue
  const q=cross(s,e1),v=dot(d,q)/det;if(v<0||u+v>1)continue
  const t=dot(e2,q)/det
  if(t>0&&t<bestT){bestT=t;let n=norm(cross(e1,e2));if(dot(n,d)>0)n=scale(n,-1);best={p:add(origin,scale(d,t)),n}}}
 return best
}

// --- cieniowanie zagłębień (AO) przez woksele ---
const VOXEL=.022,LOW=[-.5,-.05,-1.3],SIZE=[Math.ceil(1/VOXEL),Math.ceil(2.5/VOXEL),Math.ceil(3.1/VOXEL)]
const grid=new Uint8Array(SIZE[0]*SIZE[1]*SIZE[2])
const cell=p=>{const c=p.map((v,i)=>Math.floor((v-LOW[i])/VOXEL));return c.some((v,i)=>v<0||v>=SIZE[i])?-1:c[0]+SIZE[0]*(c[1]+SIZE[1]*c[2])}
for(const [a,b,c] of triangles){
 const steps=Math.max(1,Math.ceil(Math.max(Math.hypot(...sub(a,b)),Math.hypot(...sub(a,c)),Math.hypot(...sub(b,c)))/(VOXEL*.5)))
 for(let i=0;i<=steps;i++)for(let j=0;j<=steps-i;j++){
  const q=cell(add(a,add(scale(sub(b,a),i/steps),scale(sub(c,a),j/steps))));if(q>=0)grid[q]=1}}
const RAYS=[];for(let i=0;i<64;i++){const y=1-(i+.5)/32,r=Math.sqrt(1-y*y),a=i*2.399963;RAYS.push([Math.cos(a)*r,y,Math.sin(a)*r])}
function occlusion(p,n){
 let sum=0,hit=0
 const start=add(p,scale(n,VOXEL*2.2))
 for(const d of RAYS){
  const w=dot(d,n);if(w<.15)continue
  sum+=w
  for(let t=VOXEL;t<.5;t+=VOXEL){const q=cell(add(start,scale(d,t)));if(q>=0&&grid[q]){hit+=w*(1-t/.5*.6);break}}}
 return sum?hit/sum:0
}

// --- barwa sierści: perłowa biel, ciemniejsze chrapy i oprawa oczu jak u siwych koni ---
const srgb=hex=>[hex>>16&255,hex>>8&255,hex&255]
const noise=p=>{const s=Math.sin(p[0]*37.1+Math.sin(p[2]*23.3))*Math.sin(p[1]*29.7+p[2]*11.9)*Math.sin(p[2]*31.3+p[0]*17.7);return s}
const eyeRaw=read('Eye_Brown')
const eyes=[1,-1].map(side=>{
 const v=eyeRaw.pos.filter(p=>p[0]*side>0),lo=[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))
 return {side,centre:mix(lo,hi,.5),radius:Math.max(...hi.map((h,k)=>(h-lo[k])/2))}})
function coatColor(p,n){
 let c=srgb(0xfaf6f7)
 const muzzle=smooth(.25,.08,Math.hypot(p[0]*1.3,p[1]-1.57,p[2]-1.57))
 c=mix(c,srgb(0xb49aa0),muzzle*.85)
 for(const e of eyes)c=mix(c,srgb(0x8d7c86),smooth(.075,.034,Math.hypot(...sub(p,e.centre)))*.8)
 // wnętrze uszu
 if(p[1]>2.08&&Math.abs(p[0])<.11&&p[2]>1.1&&p[2]<1.3)c=mix(c,srgb(0xd9a9ac),smooth(.2,.8,n[2])*.7)
 // nogi i grzbiet ledwie widocznie chłodniejsze, delikatne cętki jak u siwka
 c=mix(c,srgb(0xe4dfe6),smooth(.75,.2,p[1])*.45)
 c=mix(c,srgb(0xe2dfe8),Math.max(0,noise(p))*smooth(1.05,1.4,p[1])*smooth(.5,-.2,p[2])*.16)
 let occ=occlusion(p,n),ao=(1-Math.min(.42,occ*.66))*lerp(.88,1,smooth(-1,.4,n[1]))
 // uszy są cienkie i wklęsłe: pełne cieniowanie robiło z nich ciemne plamy
 if(p[1]>2.08&&p[2]>1.05&&p[2]<1.35)ao=Math.max(ao,.9)
 // zagłębienia lekko chłodno-liliowe, nie szare
 return c.map((v,i)=>v*ao*[1,.985,1.012][i])
}

// --- zbieranie siatek ---
function encode(Type,values){return Buffer.from(Type.from(values).buffer).toString('base64')}
function pack(m){
 const n=m.pos.length,pos=m.pos.flatMap(toPony).map(v=>Math.round(v*8000)),nrm=m.nrm.flatMap(v=>toPonyDir(v)).map(v=>Math.round(v*127))
 const j=[],w=[]
 for(let i=0;i<n;i++){
  const q=m.weights[i].map(v=>Math.round(v*255)),rest=255-q.reduce((a,b)=>a+b,0),top=q.indexOf(Math.max(...q));q[top]+=rest
  j.push(...m.joints[i].map((v,k)=>q[k]?v:0));w.push(...q)}
 const out={count:n,pos:encode(Int16Array,pos),nrm:encode(Int8Array,nrm),joints:encode(Uint8Array,j),weights:encode(Uint8Array,w)}
 if(m.col)out.col=encode(Uint8Array,m.col.flatMap(c=>c.map(v=>Math.round(Math.max(0,Math.min(255,v))))))
 if(m.uv)out.uv=encode(Float32Array,m.uv.flat())
 out.idx=m.lods.map(l=>{if(n>65535)throw new Error('za dużo wierzchołków');return encode(Uint16Array,l)})
 return out
}

// --- klipy ruchu ---
const qmul=([ax,ay,az,aw],[bx,by,bz,bw])=>[aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz]
const rotate=(q,v)=>qmul(qmul(q,[...v,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3)
const clips=Object.fromEntries(gltf.animations.map(a=>{
 const tracks={};let duration=0
 for(const c of a.channels){
  const s=a.samplers[c.sampler],times=accessor(s.input).map(r=>r[0])
  duration=Math.max(duration,times.at(-1))
  tracks[nodes[c.target.node].name+'.'+c.target.path]={times,values:accessor(s.output)}}
 return [a.name,{tracks,duration}]}))
function sample(clip,key,t,fallback){
 const track=clip.tracks[key];if(!track)return fallback
 const {times,values}=track
 let k=0;while(k<times.length-2&&times[k+1]<t)k++
 if(times.length===1)return values[0]
 const u=Math.max(0,Math.min(1,(t-times[k])/(times[k+1]-times[k])))
 let a=values[k],b=values[k+1]
 if(a.length===4&&a.reduce((s,v,i)=>s+v*b[i],0)<0)b=scale(b,-1)
 const v=mix(a,b,u)
 return a.length===4?norm4(v):v
}
const norm4=q=>scale(q,1/Math.hypot(...q))
function pose(clip,t){
 const world={}
 const go=i=>{
  if(world[i])return world[i]
  const node=nodes[i],tr=sample(clip,node.name+'.translation',t,node.translation||[0,0,0]),q=sample(clip,node.name+'.rotation',t,node.rotation||[0,0,0,1])
  if(parentOf[i]===undefined)return world[i]={p:tr,q}
  const up=go(parentOf[i])
  return world[i]={p:add(up.p,rotate(up.q,tr)),q:qmul(up.q,q)}}
 return Object.fromEntries(joints.map(i=>[nodes[i].name,go(i)]))
}
const angleX=(clip,name,t)=>{const q=sample(clip,name+'.rotation',t,[0,0,0,1]);let a=2*Math.atan2(q[0],q[3]);while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
// kolejność nóg jak w grze: lewa przednia, lewa tylna, prawa przednia, prawa tylna
const LEGS=['Front_%_L','Hind_%_L','Front_%_R','Hind_%_R']
const TRACKS=['Hips','Spine','Chest','Neck1','Neck2','Neck3','Head','Jaw','Ear_L',...LEGS.flatMap(l=>['Upper','Lower','Cannon','Hoof'].map(s=>l.replace('%',s)))]
function bake(name,samples){
 const clip=clips[name],rows=[]
 for(let i=0;i<samples;i++){
  const t=clip.duration*i/(name==='Rear'?samples-1:samples),root=sample(clip,'Root.translation',t,[0,.01,0])
  // obrót wokół x zmienia znak po odwróceniu konia o 180°
  rows.push([(root[1]-.01)*SCALE,-root[2]*SCALE,...TRACKS.map(b=>-angleX(clip,b,t))])}
 // pojedyncze klatki z przeskokiem kąta (błąd w klipie źródłowym, np. we wspięciu): średnia sąsiadów
 const turn=a=>Math.atan2(Math.sin(a),Math.cos(a)),loop=name!=='Rear'
 for(let i=loop?0:1;i<(loop?samples:samples-1);i++){
  const prev=rows[(i+samples-1)%samples],next=rows[(i+1)%samples]
  for(let k=2;k<rows[i].length;k++){
   const a=turn(rows[i][k]-prev[k]),b=turn(rows[i][k]-next[k])
   if(Math.abs(a)>1.2&&Math.abs(b)>1.2)rows[i][k]=turn(prev[k]+turn(next[k]-prev[k])/2)}}
 return {samples,duration:clip.duration,data:encode(Int16Array,rows.flat().map(v=>Math.round(v*8000)))}
}
// okno podparcia: kopyto nisko i cofa się względem tułowia
function stance(name){
 const clip=clips[name],N=200
 return LEGS.map(l=>{
  const hoof=l.replace('%','Hoof'),track=[...Array(N)].map((_,i)=>pose(clip,clip.duration*i/N)[hoof].p)
  // staw pęcinowy leży około 0,19 m nad drogą; próg łapie też przetaczanie kopyta
  const down=track.map((p,i)=>p[1]<.225&&track[(i+1)%N][2]<p[2]-.001)
  let best=[0,0]
  for(let i=0;i<N;i++){if(down[(i+N-1)%N])continue;let n=0;while(n<N&&down[(i+n)%N])n++;if(n>best[1])best=[i,n]}
  const [from,length]=best,travel=track[from][2]-track[(from+length)%N][2]
  return {from:+(from/N).toFixed(3),length:+(length/N).toFixed(3),mid:+(-(track[(from+(length>>1))%N][2]-MID_Z)*SCALE).toFixed(3),
   travel:+(travel*SCALE).toFixed(3)}})
}

// --- zarys kopyta widziany z boku, względem stawu pęcinowego (do unoszenia przechylonego kopyta) ---
const hoofRaw=['Hoof','Hoof_Light','Sole'].map(name=>{const m=read(name);m.name=name;return m})
function hull(points){
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const turn=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
 const half=list=>{const h=[];for(const p of list){while(h.length>1&&turn(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p)}h.pop();return h}
 return [...half(points),...half(points.slice().reverse())]
}
const hoofShape=['Front_Hoof_L','Hind_Hoof_L'].map(name=>{
 const joint=joints.findIndex(i=>nodes[i].name===name),pivot=toPony(boneModel[name]),points=[]
 for(const m of hoofRaw)m.pos.forEach((p,i)=>{
  const own=m.joints[i].reduce((s,j,k)=>s+(j===joint?m.weights[i][k]:0),0)
  if(own>.5){const q=toPony(p);points.push([+(q[1]-pivot[1]).toFixed(3),+(q[2]-pivot[2]).toFixed(3)])}})
 return hull(points)})

// --- prowadnice włosia na powierzchni skóry ---
const round=a=>a.map(v=>+v.toFixed(4))
const surface=(origin,dir)=>{const h=cast(origin,dir);return h&&[...round(toPony(h.p)),...round(toPonyDir(h.n))]}
// grzebień szyi od potylicy po kłąb: środek przekroju i kierunek „w górę” przekroju
const SPINE=[[2.08,1.16,.85,-.52],[1.97,1.03,.78,-.62],[1.82,.9,.74,-.67],[1.66,.76,.76,-.65],[1.54,.6,.85,-.53],[1.47,.44,.97,-.24],[1.43,.28,1,-.05]]
const STATIONS=15
const crest=[...Array(STATIONS)].map((_,i)=>{
 const x=i/(STATIONS-1)*(SPINE.length-1),k=Math.min(SPINE.length-2,Math.floor(x)),t=x-k
 const [y,z,uy,uz]=SPINE[k].map((v,j)=>lerp(v,SPINE[k+1][j],t)),up=norm([0,uy,uz]),centre=[0,y,z]
 const top=surface(add(centre,scale(up,.8)),scale(up,-1))
 const height=(top[1]/SCALE+.01-y)/up[1]
 // boki: [prawa strona gry, lewa strona gry]; w modelu oś x jest odwrócona
 const sides=[-1,1].map(side=>[.03,.09,.17,.27,.38].map(drop=>{
  const from=add(centre,scale(up,height-drop));return surface(add(from,[side,0,0]),[-side,0,0])||surface(add(from,[side,0,.05]),[-side,0,0])}))
 return {top,left:sides[1],right:sides[0]}})
const forelock=[1.19,1.25,1.3,1.35,1.39,1.43].map(z=>[-.07,-.035,0,.035,.07].map(x=>surface([x,3,z+.5],[0,-1,-.5])))
const horn=surface([0,3,2.6],[0,-1.02,-1.3])

// --- kopyta: perłowy róż ---
for(const m of hoofRaw){
 const sole=m.name==='Sole'
 m.col=m.pos.map((p,i)=>{
  const wall=mix(srgb(0xd98ca6),srgb(0xefc3d0),smooth(.04,.1,p[1]))
  const streak=1+.05*Math.sin(Math.atan2(p[2],p[0])*40+p[1]*9)
  return (sole?srgb(0x9a6675):wall).map(v=>v*streak*(1-smooth(.015,.006,p[1])*.12))})
}

;(async()=>{
 await MeshoptSimplifier.ready
 // sierść
 console.error('AO i barwa sierści…')
 const coat=coatRaw
 const byPlace=new Map()
 coat.col=coat.pos.map((p,i)=>{
  const key=p.map(v=>Math.round(v*500)).join()+'|'+coat.nrm[i].map(v=>Math.round(v*6)).join()
  let c=byPlace.get(key);if(!c){c=coatColor(p,coat.nrm[i]);byPlace.set(key,c)}return c})
 // wygładzenie po sąsiadach: cieniowanie z wokseli daje drobne plamy
 const near=coat.pos.map(()=>new Set())
 for(let i=0;i<coat.idx.length;i+=3)for(let k=0;k<3;k++){const a=coat.idx[i+k],b=coat.idx[i+(k+1)%3];near[a].add(b);near[b].add(a)}
 for(let pass=0;pass<3;pass++)coat.col=coat.col.map((c,i)=>{
  const sum=c.map(v=>v*2);for(const j of near[i])coat.col[j].forEach((v,k)=>sum[k]+=v)
  return sum.map(v=>v/(2+near[i].size))})
 // nieco pełniejszy tułów i zad, żeby od tyłu koń nie wyglądał chudo; szyja, nogi i kości bez zmian
 const fuller=coat.pos.map(p=>1+.13*smooth(.82,1.12,p[1])*smooth(.4,0,p[2]))
 coat.pos=coat.pos.map((p,i)=>[p[0]*fuller[i],p[1],p[2]]);coat.nrm=coat.nrm.map((n,i)=>norm([n[0]/fuller[i],n[1],n[2]]))
 const high=simplify(coat,COAT_HIGH,.02),low=simplify(coat,COAT_LOW,.05)
 const coatMesh=compact(coat,[high,low])
 // kopyta: każda część osobno, potem jedna siatka
 const hoofParts=hoofRaw.map(m=>{const w=weld(m);w.col=[];const colour=new Map(m.pos.map((p,i)=>[p.join(),m.col[i]]));w.col=w.pos.map(p=>colour.get(p.join()))
  w.idx=simplify(w,Math.round(w.idx.length/3*(m.name==='Sole'?.5:.55)),.03);const c=compact(w,[w.idx]);return {...c,idx:c.lods[0]}})
 const hoofs=merge(hoofParts)
 // rzęsy
 const lashRaw=weld(read('Lash'));lashRaw.col=lashRaw.pos.map(()=>srgb(0x2a1c22))
 // oko (lekko powiększone, żeby było czytelne i wyraziste)
 const eyeW=weld(eyeRaw);eyeW.idx=simplify(eyeW,900,.02)
 for(const p of eyeW.pos){const e=eyes[p[0]>0?0:1];for(let k=0;k<3;k++)p[k]=e.centre[k]+(p[k]-e.centre[k])*1.12}

 const texture=name=>{
  const image=gltf.images.find(i=>i.name===name),view=gltf.bufferViews[image.bufferView]
  return 'data:'+image.mimeType+';base64,'+bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength).toString('base64')}

 const data={
  credit:gltf.asset.extras.credit+' — zmieniony',scale:SCALE,bones,
  coat:pack(coatMesh),hoofs:pack(compact(hoofs,[hoofs.idx])),lashes:pack(compact(lashRaw,[lashRaw.idx])),eyes:pack(compact(eyeW,[eyeW.idx])),
  eye:eyes.map(e=>({centre:round(toPony(e.centre)),radius:+(e.radius*1.12*SCALE).toFixed(4),side:toPony(e.centre)[0]<0?'L':'R'})),
  tracks:TRACKS,clips:{gallop:bake('Gallop',48),trot:bake('Trot',48),rear:bake('Rear',64)},
  stance:{gallop:stance('Gallop'),trot:stance('Trot')},hoofShape,crest,forelock,horn,
  textures:{coat:texture('fur'),coatNormal:texture('fur_normal'),eye:texture('eyeBrown')}
 }
 fs.writeFileSync(OUT,'// Wygenerowane przez tools/build-horse.js — nie edytuj ręcznie.\n'+
  '// Model: "Bay Horse" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0\n'+
  '// (https://creativecommons.org/licenses/by/4.0/). Zmieniony: mniej trójkątów, inne barwy, bez grzywy,\n'+
  '// ogona i podków, próbkowane klipy ruchu.\n'+
  "'use strict'\nconst HORSE_DATA="+JSON.stringify(data)+'\n')
 const tris=o=>Buffer.from(o,'base64').length/6
 console.error('sierść',tris(data.coat.idx[0]),'/',tris(data.coat.idx[1]),'trójkątów,',data.coat.count,'wierzchołków')
 console.error('kopyta',tris(data.hoofs.idx[0]),'rzęsy',tris(data.lashes.idx[0]),'oczy',tris(data.eyes.idx[0]))
 console.error('podparcie',JSON.stringify(data.stance))
 console.error(OUT,(fs.statSync(OUT).size/1024).toFixed(0)+' KB')
})()
