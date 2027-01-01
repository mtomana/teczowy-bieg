'use strict'
// Krajobraz: teren, rzeka, roślinność, domki, mosty, wodospady, latające wyspy, meta i zamek.
// Korzysta z pomocników z unicorn.js (bag, put, grid, sweep, V, C, ease) oraz z path i yaw z game.js.
// Świat ma własne ziarno losowe, więc jest za każdym razem taki sam.

const WORLD_FROM=-48,WORLD_TO=624,CHUNK=48,FOG=0xc3ebff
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

function buildWorld(scene){
 let seed=4321
 const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
 const between=(a,b)=>a+(b-a)*rand()
 const TAU=Math.PI*2,up=V(0,1,0)
 const root=new T.Group();scene.add(root)
 const std=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0})
 const cheap=new T.MeshLambertMaterial({vertexColors:true})
 const time={value:0}

 // --- pomocnicze bryły ---
 const mix=(a,b,t)=>a.clone().lerp(b,Math.max(0,Math.min(1,t)))
 const matrix=(x,y,z,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0)=>
  new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz))
 // pofałdowana kula, jaśniejsza od góry
 function blob(b,[x,y,z],[rx,ry,rz],top,bottom=top,{lump=0,nu=8,nv=12}={}){
  const hi=C(top),lo=C(bottom)
  grid(b,nu,nv,(u,a)=>{
   const th=u*Math.PI,s=Math.sin(th),dx=s*Math.cos(a),dy=Math.cos(th),dz=s*Math.sin(a)
   const r=1+lump*s*Math.sin(3*a+x*7)*Math.sin(5*th+z*3)
   return [V(x+dx*rx*r,y+dy*ry*r,z+dz*rz*r),mix(lo,hi,dy*.6+.5)]})
 }
 // bryła obrotowa z profilu [promień,wysokość]
 function lathe(b,[x,y,z],profile,nv,color){
  const paintAt=typeof color==='function'?color:(c=>()=>c)(C(color))
  grid(b,profile.length-1,nv,(u,a,i)=>{
   const [r,h]=profile[i];return [V(x+Math.cos(a)*r,y+h,z+Math.sin(a)*r),paintAt(i,a)]})
 }
 const tube=(b,points,r0,r1,color,out=V(1,0,0),seg=6,around=7)=>
  sweep(b,points.map(p=>V(...p)),{out,radius:u=>r0+(r1-r0)*u,color:C(color),seg,around})
 const box=(b,x,y,z,w,h,d,color,rx=0,ry=0,rz=0)=>put(b,new T.BoxGeometry(w,h,d),C(color),matrix(x,y,z,1,1,1,rx,ry,rz))
 const finish=b=>geometry(b.pos,b.norm,b.col,b.idx)
 const make=fn=>{const b=bag();fn(b);return finish(b)}

 // --- wzorce powtarzane przez instancing ---
 function crownTree(b,{blobs,top,bottom,fruit,count=14}){
  sweep(b,[V(0,-.15,0),V(.1,1.1,0),V(-.04,2.2,.02),V(0,3.1,0)],{out:V(0,0,1),radius:u=>.36-.17*u+.2*Math.max(0,1-u*6),color:C(0x9a5f45),seg:7,around:8})
  tube(b,[[0,1.6,0],[-.55,2.2,.1],[-1.05,2.85,.15]],.17,.08,0x9a5f45,V(0,0,1),4,6)
  tube(b,[[0,1.85,0],[.6,2.4,-.05],[1.05,3,-.1]],.16,.08,0x9a5f45,V(0,0,1),4,6)
  for(const [x,y,z,r,ry] of blobs)blob(b,[x,y,z],[r,ry||r*.9,r],top,bottom,{lump:.09,nu:6,nv:11})
  for(let i=0;i<count;i++){
   const [x,y,z,r,ry]=blobs[i%blobs.length],a=i*2.4,h=Math.sin(i*1.7)*.75,s=Math.sqrt(1-h*h)
   blob(b,[x+Math.cos(a)*s*r*1.02,y+h*(ry||r*.9)*1.02,z+Math.sin(a)*s*r*1.02],[.15,.15,.15],fruit,fruit,{nu:3,nv:6})}
 }
 const kinds={
  treeGreen:make(b=>crownTree(b,{blobs:[[0,3.8,0,1.55],[-1.15,3.05,.2,1.1],[1.15,3.2,-.15,1.15],[.1,3,.85,1],[0,4.75,-.1,1]],top:0xa6e45c,bottom:0x2f9e6a,fruit:0xff5a70})),
  treePink:make(b=>crownTree(b,{blobs:[[0,3.5,0,1.5,1.15],[-1.3,3.15,0,1.05],[1.35,3.3,0,1.05],[0,3.6,.85,.95],[.2,4.5,0,1.05]],top:0xffc4e0,bottom:0xe86aa8,fruit:0xfff3fa,count:18})),
  treeTall:make(b=>crownTree(b,{blobs:[[0,3,0,1.45,1.25],[0,4.4,0,1.12,1.1],[0,5.6,0,.75,.95],[.65,3.2,.45,.8],[-.7,3.4,-.35,.8]],top:0x7fe0c0,bottom:0x2b8a93,fruit:0xffe066,count:12})),
  bush:make(b=>{
   for(const [x,y,z,r] of [[0,.42,0,.68],[-.55,.26,.12,.45],[.55,.28,-.1,.48]])blob(b,[x,y,z],[r,r*.85,r],0x9be06a,0x34a06a,{lump:.08,nu:5,nv:9})
   for(let i=0;i<7;i++)blob(b,[Math.cos(i*2.4)*.5,.75+Math.sin(i*3)*.17,Math.sin(i*2.4)*.45],[.085,.07,.085],i%2?0xffd1ea:0xfff7c2,0xffa8d4,{nu:2,nv:5})}),
  mushrooms:make(b=>{
   for(const [x,z,k,cap,tilt] of [[0,0,1,0xff4f6d,0],[.5,.22,.65,0xb06cf0,-.18],[-.36,.4,.48,0xffa63d,.2]]){
    const m=bag(),white=C(0xfff3e0)
    lathe(m,[0,0,0],[[.17,-.05],[.13,.18],[.105,.42],[.15,.6]],9,white)
    const edge=C(0xffe6d0),hi=mix(C(cap),C(0xffffff),.18),lo=C(cap)
    lathe(m,[0,.55,0],[[0,.06],[.34,0],[.47,.04],[.46,.13],[.36,.28],[.2,.38],[0,.42]],14,i=>i<2?edge:mix(lo,hi,(i-2)/4))
    for(const [a,r,h] of [[0,0,.42],[.4,.29,.33],[2.4,.3,.32],[4.3,.28,.33],[5.5,.43,.18]])
     blob(m,[Math.cos(a)*r,.55+h,Math.sin(a)*r],[.075,.035,.075],0xffffff,0xfff0f0,{nu:3,nv:6})
    put(b,finish(m),null,matrix(x,0,z,k,k,k,0,0,tilt))}}),
  flowers:make(b=>{
   const hues=[0xff6fae,0xfff08a,0xffffff,0xb98cff,0xff8a5c,0x6fd0ff]
   for(let i=0;i<5;i++){
    const a=i*2.4,r=.12+.14*i,x=Math.cos(a)*r,z=Math.sin(a)*r*.9,h=.22+.16*((i*3)%4)/3
    tube(b,[[x,-.02,z],[x+.02,h*.6,z],[x,h,z+.02]],.02,.015,0x4fa84a,V(1,0,0),2,3)
    const petal=C(hues[i%6]),core=C(i===1?0xff9f1c:0xffd12e)
    // pięć płatków: pofalowany krążek lekko pochylony do kamery
    grid(b,2,10,(u,t,ring,j)=>{
     const rr=ring?(ring>1?.15*(j%2?.6:1):.055):0,y=ring>1?.01:.03
     const px=Math.cos(t)*rr,pz=Math.sin(t)*rr
     return [V(x+px,h+y*1.4+pz*-.3,z+pz+.02),ring>1?petal:core]})}}),
  tuft:make(b=>{
   for(let i=0;i<7;i++){
    const a=i*2.4,r=.04+.035*i,h=.22+.04*(i%3)*2
    const cone=new T.ConeGeometry(.045,h,3,1,true);cone.translate(0,h/2,0)
    put(b,cone,C(i%2?0x7fd04f:0xa8e25e),matrix(Math.cos(a)*r,-.02,Math.sin(a)*r,1,1,1,Math.sin(a)*.35,0,-Math.cos(a)*.35))}}),
  fence:make(b=>{ // jedno przęsło długości 2 m wzdłuż osi z
   lathe(b,[0,0,0],[[.095,-.1],[.085,.78],[.115,.8],[.105,.9],[.06,.97],[0,.99]],8,0xc98a55)
   for(const y of [.36,.66])tube(b,[[0,y,0],[.015,y-.035,-1],[0,y,-2]],.05,.05,0xe3aa70,up,4,6)}),
  crystals:make(b=>{
   const g=bag()
   for(const [x,z,h,r,tx,tz,c] of [[0,0,1.25,.2,0,0,0x7fe9ff],[.3,.12,.8,.14,.1,-.35,0xd39bff],[-.28,.08,.7,.13,.1,.38,0xff9ad5],[.05,.3,.5,.11,.45,0,0x8ff0d0],[-.12,-.24,.65,.12,-.4,.15,0xa9b8ff]]){
    const one=bag(),base=C(c),light=mix(base,C(0xffffff),.65)
    lathe(one,[0,0,0],[[r*.75,-.05],[r,h*.68],[0,h]],6,i=>i===2?light:i?mix(base,light,.35):base)
    put(g,finish(one),null,matrix(x,0,z,1,1,1,tx,0,tz))}
   const flat=finish(g).toNonIndexed();flat.computeVertexNormals();put(b,flat)
   for(const [x,z,r] of [[.2,-.1,.24],[-.25,.25,.2],[.3,.35,.14]])blob(b,[x,.02,z],[r,r*.6,r],0xc9c2e8,0x8d83b8,{lump:.12,nu:4,nv:7})}),
  pebbles:make(b=>{ // płaskie kamyki na drodze
   for(const [x,z,r,c] of [[0,0,.16,0xfff0cf],[.34,.5,.1,0xf0ae72],[-.22,.85,.07,0xfff6df],[.12,1.5,.09,0xf4b9a0]])blob(b,[x,0,z],[r,.022,r*.8],c,c,{nu:3,nv:7})}),
  rock:make(b=>blob(b,[0,.12,0],[.5,.34,.42],0xd9d3ee,0x9a90bd,{lump:.16,nu:5,nv:9})),
 }
 kinds.grove=make(b=>{ // trzy dalekie drzewa w jednej siatce
  for(const [x,z,k,top,bottom] of [[0,0,1.1,0xa6e45c,0x2f9e6a],[1.8,-3.6,.9,0xffc4e0,0xe86aa8],[-1.2,3.4,1,0x7fe0c0,0x2b8a93]]){
   lathe(b,[x,0,z],[[.34*k,-.3],[.24*k,1.2*k],[.18*k,3*k]],6,0x9a5f45)
   for(const [dx,y,r] of [[0,3.7,1.6],[-1,3,1.1],[1,3.1,1.1],[0,4.8,1]])blob(b,[x+dx*k,y*k,z],[r*k,r*k*.92,r*k],top,bottom,{lump:.08,nu:5,nv:8})}})
 function cottage(b,roofColor,wallColor){
  const wall=C(wallColor),base=mix(wall,C(0x8a6a8c),.28),roof=C(roofColor),light=mix(roof,C(0xffffff),.3)
  lathe(b,[0,0,0],[[1.62,-.1],[1.6,.25],[1.48,.3],[1.4,1.3],[1.46,2.15]],20,i=>i<3?base:wall)
  lathe(b,[0,2.02,0],[[1.4,.12],[2.08,0],[2.1,.14],[1.62,.42],[1.05,.92],[.55,1.55],[.2,1.95],[0,2.08]],20,(i,a)=>mix(roof,light,(i%2)*.55+i*.04))
  blob(b,[0,4.14,0],[.17,.17,.17],0xffe066,0xffb02c,{nu:4,nv:8})
  box(b,-.75,3.05,-.45,.38,1.05,.38,0xd9775f);box(b,-.75,3.62,-.45,.52,.14,.52,0xfff0d6)
  // drzwi i okna patrzą w stronę +z
  const door=(w,h,color,z)=>{box(b,0,h/2,z,w,h,.12,color);put(b,new T.CylinderGeometry(w/2,w/2,.12,14,1,false,Math.PI/2,Math.PI),C(color),matrix(0,h,z,1,1,1,Math.PI/2,0,0))}
  door(.92,.95,0xfff0d6,1.4);door(.72,.93,0x8d4f8f,1.46)
  blob(b,[.2,.68,1.55],[.065,.065,.05],0xffe066,0xffc02c,{nu:3,nv:6})
  for(const a of [-.85,.85,Math.PI-.9]){
   const x=Math.sin(a)*1.43,z=Math.cos(a)*1.43,at=(dx,dy,dz)=>[x+Math.cos(a)*dx+Math.sin(a)*dz,1.22+dy,z-Math.sin(a)*dx+Math.cos(a)*dz]
   put(b,new T.CircleGeometry(.3,16),C(0xffe9a0),matrix(...at(0,0,.07),1,1,1,0,a,0))
   put(b,new T.TorusGeometry(.32,.07,6,18),C(0xfffaf0),matrix(...at(0,0,.07),1,1,1,0,a,0))
   box(b,...at(0,0,.09),.6,.05,.04,0xfffaf0,0,a);box(b,...at(0,0,.09),.05,.6,.04,0xfffaf0,0,a)
   box(b,...at(0,-.43,.13),.72,.17,.22,0xa5643f,0,a)
   for(let i=-1;i<2;i++)blob(b,at(i*.22,-.3,.15),[.1,.1,.1],i?0xff6fae:0xfff08a,0xff5a8c,{nu:3,nv:6})}
 }
 kinds.cottageRed=make(b=>cottage(b,0xf25f6b,0xffedd0))
 kinds.cottagePurple=make(b=>cottage(b,0x8f6fe0,0xffe0ea))
 // łukowy most w poprzek rzeki, wzdłuż osi x
 const SPAN=3.3,arch=x=>.05+.95*Math.cos(x/SPAN*Math.PI/2)
 kinds.bridge=make(b=>{
  for(let i=0;i<18;i++){
   const x=-SPAN+(i+.5)*SPAN/9,slope=Math.atan((arch(x+.05)-arch(x-.05))*10)
   box(b,x,arch(x),0,SPAN/9-.03,.13,2.1,i%2?0xd99a60:0xc98550,0,0,slope)}
  const xs=[-1,-.66,-.33,0,.33,.66,1].map(s=>s*SPAN)
  for(const z of [-1.02,1.02]){
   sweep(b,xs.map(x=>V(x,arch(x)-.08,z)),{out:up,radius:()=>.12,color:C(0x9a5f45),seg:16,around:6})
   sweep(b,xs.map(x=>V(x,arch(x)+.82,z)),{out:up,radius:()=>.085,color:C(0xf0b878),seg:16,around:7})
   for(const x of xs){
    lathe(b,[x,arch(x),z],[[.075,0],[.065,.85],[.11,.9],[.085,1.02],[0,1.06]],7,0xb87445)}}})
 kinds.cliff=make(b=>{ // urwisko: woda spada w stronę +x
  for(const [x,y,z,rx,ry,rz] of [[-.4,1.3,0,1.9,2.6,2.2],[.1,.6,1.7,1.4,1.7,1.4],[-.1,.7,-1.8,1.5,2.1,1.5],[-1.5,2.4,.8,1.5,2.4,1.5],[-1.2,3.2,-.8,1.4,2.1,1.5]])
   blob(b,[x,y,z],[rx,ry,rz],0xcbbbe6,0x8573ad,{lump:.13,nu:9,nv:13})
  for(const [x,y,z,r] of [[-.2,3.8,0,1.5],[-1.5,4.7,.8,1.25],[-1.2,5.2,-.8,1.15],[-.1,2.75,-1.8,1.05],[.1,2.2,1.7,.95]])
   blob(b,[x,y,z],[r,r*.34,r],0xb4ea68,0x4fae5e,{lump:.1,nu:6,nv:12})
  for(let i=0;i<9;i++)blob(b,[2.75+Math.sin(i*2.1)*.35,-.22,Math.cos(i*2.4)*.9],[.34,.24,.34],0xffffff,0xd4f3ff,{nu:4,nv:8})})
 kinds.island=make(b=>{
  grid(b,8,18,(u,a)=>{ // skalisty spód
   const r=2.7*Math.pow(1-u,.75)*(1+.16*Math.sin(a*5+u*9)*(u<1))+.02,y=-u*3.4
   return [V(Math.cos(a)*r,y,Math.sin(a)*r*.9),mix(C(0xb89ad8),C(0x705c9e),u*1.4-.1+.25*Math.sin(u*14))]})
  blob(b,[0,0,0],[2.95,.55,2.65],0xbdf06e,0x55b662,{lump:.08,nu:8,nv:18})
  put(b,kinds.treePink,null,matrix(-.8,.3,-.3,.55))
  put(b,kinds.crystals,null,matrix(1.5,.35,.6,.9))
  put(b,kinds.mushrooms,null,matrix(.5,.45,1.4,.8))
  put(b,kinds.flowers,null,matrix(-1.2,.42,1.1,1.1))
  for(const [x,y,z,s] of [[2.4,-2.3,.6,.35],[-2.5,-1.6,-.8,.28]])blob(b,[x,y,z],[s,s*1.3,s],0xb89ad8,0x705c9e,{lump:.15,nu:4,nv:7})})
 // odległe, łagodne pagórki; kolor nadaje instancja
 kinds.knoll=make(b=>blob(b,[0,0,0],[1,.72,1],0xffffff,0xc4d4e0,{lump:.05,nu:8,nv:16}))

 // --- rozmieszczenie ---
 const count=Math.ceil((WORLD_TO-WORLD_FROM)/CHUNK),chunks=[]
 for(let i=0;i<count;i++){
  const group=new T.Group();root.add(group)
  chunks.push({from:WORLD_FROM+i*CHUNK,group,lists:new Map(),fine:[],extra:[]})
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
 for(let d=WORLD_FROM;d<WORLD_TO;d+=2.6)place('pebbles',between(-3.6,3.4),d,{y:0,scale:between(.7,1.25),turn:rand()*TAU})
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

 // --- woda: rzeka i wodospady z animowanym połyskiem ---
 function water(fragment,soft){
  const m=new T.ShaderMaterial({fog:true,transparent:!!soft,side:T.DoubleSide,depthWrite:!soft,
   uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),time},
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
    #include <fog_pars_fragment>
    void main(){${fragment}
    #include <colorspace_fragment>
    #include <fog_fragment>
    }`})
  m.uniforms.time=time // wspólny zegar
  return m
 }
 const linear=hex=>{const c=C(hex);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`}
 const riverMat=water(`float w=sin(vW.z*1.7+time*2.4+sin(vW.x*2.1+time))*sin(vW.x*1.9-vW.z*.6+time*1.3);
  vec3 c=mix(${linear(0x2fb4e8)},${linear(0x72dcf2)},sin(vUv.x*3.1416)*.7+w*.3);
  float glint=smoothstep(.72,.98,sin(vW.z*3.3+vW.x*1.3+time*3.1)*sin(vW.x*4.1-vW.z*1.1-time*1.7));
  float foam=smoothstep(.11,.03,min(vUv.x,1.-vUv.x)+.025*sin(vW.z*3.+time*2.));
  gl_FragColor=vec4(mix(c,vec3(1.),max(glint*.7,foam*.8)),1.);`)
 const fallMat=water(`float s=sin(vUv.x*23.+sin(vUv.x*9.)*2.)*.5+.5;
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
 const meadow=[C(0x86d553),C(0xa4e25a),C(0x6fc963),C(0xbbe96a)],sand=C(0xf6c682),sandDark=C(0xe5a566),sandLight=C(0xfdd899),bed=C(0xd9c58e),hill=[C(0x5cc18a),C(0x8ad3a8),C(0xa3cfd8)]
 function groundColor(off,d){
  const a=Math.abs(off),wave=Math.sin(d*.19+off*.7)*.5+Math.sin(d*.071-off*.31)*.5
  if(a<=4.01){
   const track=Math.max(0,1-Math.abs(a-1.9)*1.1),speck=Math.sin(d*1.7+off*5)*Math.sin(d*.53-off*2.3)
   const c=mix(sand,sandLight,track*.5+speck*.3);return a>3.5?mix(c,sandDark,.7):c}
  if(off<RIVER_NEAR-.05&&off>RIVER_FAR+.05)return bed
  let c=mix(meadow[0],meadow[1],wave+.35);c=mix(c,meadow[2],Math.sin(d*.043+off*.19)*.9)
  c=mix(c,meadow[3],Math.sin(d*.31+off*1.3)*Math.sin(off*.9-d*.13)*.6)
  if(a<4.3)c=mix(c,meadow[2],.45) // ciemniejsze pobocze
  return mix(mix(c,hill[Math.floor(d/90+9)%2],ease(14,34,a)*.8),hill[2],ease(34,80,a))
 }
 function terrain(from){
  const rows=CHUNK/2,n=columns.length,pos=[],norm=[],col=[],idx=[]
  for(let j=0;j<=rows;j++){
   const d=from+j*2,x=path(d)
   for(let i=0;i<n;i++){
    let off=columns[i]
    if(Math.abs(off)>4&&Math.abs(off)<4.3)off+=Math.sign(off)*(Math.sin(d*.9+off)*.11+Math.sin(d*.37)*.07) // miękka krawędź
    const y=groundY(columns[i],d)
    pos.push(x+off,y,-d)
    const a=columns[Math.max(0,i-1)],b=columns[Math.min(n-1,i+1)]
    const nv=V(-(groundY(b,d)-groundY(a,d))/(b-a),1,(groundY(columns[i],d+1)-groundY(columns[i],d-1))/2).normalize()
    norm.push(nv.x,nv.y,nv.z)
    const c=groundColor(columns[i],d);col.push(c.r,c.g,c.b)}}
  for(let j=0;j<rows;j++)for(let i=0;i<n-1;i++){
   const a=j*n+i;idx.push(a,a+1,a+n,a+1,a+n+1,a+n)}
  return geometry(pos,norm,col,idx)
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

 // --- złożenie kawałków ---
 const fine=new Set(['flowers','tuft','rock','pebbles']),lit=[]
 const still=m=>{m.matrixAutoUpdate=false;m.updateMatrix();return m}
 const solidMesh=(g,parent,material=std)=>{const m=still(new T.Mesh(g,material));parent.add(m);if(material===std)lit.push(m);return m}
 for(const chunk of chunks){
  solidMesh(terrain(chunk.from),chunk.group)
  solidMesh(riverStrip(chunk.from),chunk.group,riverMat)
  for(const [kind,list] of chunk.lists){
   const material=kind==='fall'?fallMat:std,mesh=still(new T.InstancedMesh(kinds[kind],material,list.length))
   list.forEach((it,i)=>{mesh.setMatrixAt(i,it.m);if(it.color)mesh.setColorAt(i,it.color)})
   mesh.computeBoundingSphere();chunk.group.add(mesh)
   if(material===std)lit.push(mesh)
   if(fine.has(kind))chunk.fine.push(mesh)
  }
  chunk.lists=null
 }

 // --- linia i brama mety ---
 const gate=make(b=>{
  for(let row=0;row<2;row++)for(let i=0;i<16;i++){
   const x=-4+i*.5+.25
   box(b,x,.012,-.25+row*.5,.5,.012,.5,(i+row)%2?0x6a3f8f:0xfffaf0)}
  for(const s of [-1,1]){
   for(let i=0;i<10;i++)lathe(b,[s*4.55,i*.6,0],[[.2,0],[.2,.6]],12,i%2?0xfffaf0:0xff6fae)
   blob(b,[s*4.55,6.35,0],[.42,.42,.42],0xffe884,0xffae18,{nu:8,nv:14})
   for(const [x,y,c] of [[.35,6.75,0x45c3f7],[-.3,7.05,0xa978f5],[.1,7.45,0xff6185]]){
    blob(b,[s*4.55+x,y,0],[.3,.38,.3],c,c,{nu:7,nv:10})}}
  for(let i=0;i<18;i++)for(let row=0;row<2;row++)
   box(b,-4.25+i*.5,5.38+row*.44,0,.5,.44,.1,(i+row)%2?0x6a3f8f:0xfffaf0)
  for(const y of [5.12,6.1])tube(b,[[-4.5,y,0],[0,y,0],[4.5,y,0]],.09,.09,0xffc42e,up,8,8)
  for(let i=0;i<13;i++){ // chorągiewki
   const flag=new T.ConeGeometry(.2,.45,4);flag.rotateX(Math.PI)
   put(b,flag,C([0xff5c9d,0xff9a3c,0xffd93d,0x5fd98a,0x45c3f7,0xa978f5][i%6]),matrix(-3.9+i*.65,4.82,0,1,1,.25))}
 })
 const gateMesh=solidMesh(gate,root);gateMesh.position.set(path(FINISH),0,-FINISH);gateMesh.rotation.y=-yaw(FINISH);gateMesh.updateMatrix()

 // --- bajkowy zamek; własny materiał, bo ma być widoczny z daleka mimo mgły ---
 const castleGeo=make(b=>{
  const wall=C(0xfff0e4),shade=C(0xd9c4ec),trim=C(0xffc93d)
  function tower(x,z,r,h,roof,flag){
   lathe(b,[x,0,z],[[r*1.18,-.2],[r*1.15,.8],[r,1],[r,h-.7],[r*1.22,h-.35],[r*1.22,h],[r*.9,h]],18,i=>i<2?shade:wall)
   const c=C(roof),light=mix(c,C(0xffffff),.35),rh=r*2.7
   lathe(b,[x,h,z],[[r*.7,.05],[r*1.48,0],[r*1.12,rh*.14],[r*.6,rh*.45],[r*.22,rh*.8],[0,rh]],18,(i,a)=>mix(c,light,(i%2)*.4+i*.09))
   box(b,x,h+rh+r*.5,z,.09,r*1.15,.09,0xfff0d6)
   const pennant=new T.ConeGeometry(.42,1.4,3);pennant.rotateZ(-Math.PI/2)
   put(b,pennant,C(flag),matrix(x+.72,h+rh+r*.9,z,1,1,.15))
   blob(b,[x,h+rh+r*1.12,z],[.14,.14,.14],0xffe884,0xffae18,{nu:4,nv:8})
   for(let k=0;k<3;k++){
    const y=h*(.3+k*.22)
    box(b,x,y,z+r+.02,r*.34,r*.55,.1,0x6a4aa8);blob(b,[x,y+r*.27,z+r+.02],[r*.17,r*.17,.06],0x6a4aa8,0x6a4aa8,{nu:4,nv:8})}
  }
  function curtain(x,z,w,h){
   box(b,x,h/2,z,w,h,1.4,wall);box(b,x,h,z,w+.1,.25,1.6,shade)
   for(let i=0;i<Math.floor(w/1.1);i++)box(b,x-w/2+.55+i*1.1,h+.42,z+.55,.6,.65,.45,wall)
  }
  curtain(-6.4,0,6.4,4.4);curtain(6.4,0,6.4,4.4)
  curtain(0,-.3,6,6.2)
  // brama: łuk ze złotą obwódką
  box(b,0,1.75,.45,3.5,3.5,.12,0x6a3f7f)
  put(b,new T.CylinderGeometry(1.75,1.75,.12,24,1,false,Math.PI/2,Math.PI),C(0x6a3f7f),matrix(0,3.5,.45,1,1,1,Math.PI/2,0,0))
  put(b,new T.TorusGeometry(1.86,.22,8,28,Math.PI),trim,matrix(0,3.5,.55))
  for(const s of [-1,1])box(b,s*1.86,1.75,.55,.4,3.5,.35,0xffc93d)
  blob(b,[0,5.75,.5],[.55,.55,.2],0xffe884,0xffae18,{nu:6,nv:10})
  tower(-3.4,.3,1.25,8.2,0xff6fae,0x45c3f7);tower(3.4,.3,1.25,8.2,0xff6fae,0x45c3f7)
  tower(-10.2,0,1.6,7,0x8f6fe0,0xff6185);tower(10.2,0,1.6,7,0x8f6fe0,0xff6185)
  // donżon z tyłu
  box(b,0,5,-4.5,8,10,4,wall);box(b,0,10,-4.5,8.4,.4,4.4,shade)
  for(const x of [-2.4,0,2.4]){box(b,x,8.2,-2.45,.8,1.3,.1,0x6a4aa8);blob(b,[x,8.85,-2.45],[.4,.4,.06],0x6a4aa8,0x6a4aa8,{nu:4,nv:8})}
  tower(0,-4.6,2.1,13,0x4fb4f0,0xffd93d)
  tower(-4.6,-3.6,1.05,11.4,0xa978f5,0xff9a3c);tower(4.6,-3.6,1.05,11.4,0xa978f5,0xff9a3c)
  for(const s of [-1,1]){
   for(const [x,y,z,r] of [[13,.6,.5,2],[15,1.2,-2,2.4],[12,.2,2,1.1]])blob(b,[s*x,y,z],[r,r*.85,r],0x9be06a,0x34a06a,{lump:.08,nu:8,nv:12})
   put(b,kinds.treePink,null,matrix(s*8,0,3,.7));put(b,kinds.flowers,null,matrix(s*3.5,0,2,1.8))}
 })
 const haze={value:0}
 const castleMat=new T.MeshLambertMaterial({vertexColors:true,fog:false,emissive:0x2a1c28})
 castleMat.onBeforeCompile=shader=>{
  shader.uniforms.haze=haze
  const c=(FOG>>16&255)/255,g=(FOG>>8&255)/255,bl=(FOG&255)/255
  shader.fragmentShader='uniform float haze;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',
   `gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(${c.toFixed(3)},${g.toFixed(3)},${bl.toFixed(3)}),haze);`)
 }
 const castle=new T.Mesh(castleGeo,castleMat),castleX=path(CASTLE_D-6)
 castle.position.set(castleX,0,-CASTLE_D);root.add(castle)

 // --- chmury wędrują razem z kamerą ---
 const clouds=make(b=>{
  for(let q=0;q<14;q++){
   const x=between(-55,55),y=between(11,24),z=-between(40,60)
   for(const [dx,dy,r] of [[-2,0,1.5],[0,.7,2.3],[2.2,.1,1.7],[.8,-.1,1.9]])blob(b,[x+dx,y+dy,z+(dx?0:.5)],[r,r*.72,r*.6],0xffffff,0xdcebff,{nu:7,nv:11})}})
 const sky=solidMesh(clouds,root,new T.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,opacity:.92}))

 let level='high'
 return {
  castle,chunks,
  update(dist,dt,camera){
   time.value=(time.value+dt)%1000
   const ahead=level==='low'?62:80
   for(let i=0;i<chunks.length;i++){
    const c=chunks[i];c.group.visible=c.from<dist+ahead&&c.from+CHUNK>dist-14}
   gateMesh.visible=FINISH-dist<ahead+6
   sky.position.z=-dist;sky.updateMatrix()
   // daleki zamek rysujemy bliżej (przed płaszczyzną obcinania), jako małą sylwetkę w mgiełce
   const dx=castleX-camera.position.x,dz=-CASTLE_D-camera.position.z,far=Math.hypot(dx,dz)
   const k=Math.min(1,112/far)
   castle.position.set(camera.position.x+dx*k,0,camera.position.z+dz*k)
   castle.scale.setScalar(Math.max(k,.42))
   haze.value=ease(55,230,far)*.68
  },
  setQuality(value){
   level=value
   const low=value==='low',material=low?cheap:std
   for(const m of lit)m.material=material
   for(const c of chunks)for(const m of c.fine)m.visible=!low
   sky.visible=!low
  }
 }
}
