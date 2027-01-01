'use strict'
// Szkielet, wagi skóry i animacja jednorożca. Wszystko jest wyłącznie wyglądem:
// fizyka, punktacja i sterowanie zostają w game.js. Bez rnd() i bez alokacji w pętli gry.
// Korzysta z globalnych T (game.js) oraz V, ease, clamp01 i tailAxis (unicorn.js) w chwili wywołania.

// --- chód ---
const STRIDE=9.6/2.8          // długość foulee w metrach (2,8 kroku na sekundę)
const DUTY=.2                 // część cyklu, w której kopyto stoi na ziemi
const FOOTFALL=[.42,0,.54,.12] // przyłożenie kopyta: LP, LT, PP, PT (lewa/prawa, przód/tył)
const LANDING=.425            // faza cyklu zaraz po lądowaniu: pierwsze dotyka lewe przednie
// nogi w pozycji wiązania, kolejność jak w FOOTFALL
const HIP_Y=1.02,KNEE_Y=.62,FETLOCK_Y=.27,HOOF_Y=.18,LEG_X=.267,LEG_Z=.46
const KNEE_Z=[-.015,.04]      // przód: kolano lekko w przód, tył: staw skokowy w tył
// przekrój kopytka [promień, wysokość nad podeszwą]; z niego wynika, o ile unieść przechylone kopyto
const HOOF_PROFILE=[[0,.23],[.1,.225],[.135,.205],[.14,.15],[.154,.07],[.165,.028],[.15,.007],[.1,0],[0,0]]
const TAIL_U=[0,.2,.4,.6,.8,1],TAIL_OFFSET=[0,1.04,.67]
// kłus po mecie: długość kroku, czas podparcia i pary po przekątnej
const TROT=2,TROT_DUTY=.3,TROT_FALL=[0,.5,.5,0]
// po mecie, w sekundach: hamowanie do stania, podskok z obrotem do gracza, najazd kamery,
// wspięcie, podskoki w pętli. Z tej osi korzysta też game.js (droga, obrót, kamera).
const PARTY={stop:1.1,turn:[.95,1.55],camera:[.45,1.6],rear:[1.55,2.4],hop:[2.4,2.85],loop:3.3,period:2.6}
// pasma grzywy: kość nadrzędna, nasada i koniec; ostatnie to grzywka
const MANE=[['head',[0,2.44,-.72],[.28,2.26,-.62]],['head',[0,2.27,-.44],[.3,2.04,-.34]],
 ['neck2',[0,1.84,-.38],[.3,1.62,-.27]],['neck1',[0,1.6,-.3],[.28,1.38,-.16]],['head',[0,2.44,-.92],[.3,2.36,-1.06]]]

function ponyRig(pony){
 const bones=[],id={},at=[]
 function bone(name,parent,x,y,z){
  const b=new T.Bone(),p=parent===null?null:id[parent],base=p===null?{x:0,y:0,z:0}:at[p]
  b.name=name;b.position.set(x-base.x,y-base.y,z-base.z);(p===null?pony:bones[p]).add(b)
  id[name]=bones.length;bones.push(b);at.push(V(x,y,z));return b
 }
 bone('hips',null,0,1.05,0);bone('pelvis','hips',0,1.08,.3);bone('chest','hips',0,1.1,-.3)
 bone('neck1','chest',0,1.28,-.5);bone('neck2','neck1',0,1.54,-.66);bone('head','neck2',0,1.78,-.72)
 bone('earL','head',-.27,2.3,-.72);bone('earR','head',.27,2.3,-.72)
 for(let i=0;i<4;i++){
  const x=i<2?-LEG_X:LEG_X,hind=i%2,z=hind?LEG_Z:-LEG_Z
  bone('upper'+i,null,x,HIP_Y,z);bone('lower'+i,'upper'+i,x,KNEE_Y,z+KNEE_Z[hind])
  bone('pastern'+i,'lower'+i,x,FETLOCK_Y,z);bone('hoof'+i,'pastern'+i,x,HOOF_Y,z)}
 const curve=tailAxis(),joints=TAIL_U.map(u=>curve.getPoint(u).add(V(...TAIL_OFFSET)))
 for(let i=0;i<5;i++)bone('tail'+i,i?'tail'+(i-1):'pelvis',...joints[i].toArray())
 MANE.forEach(([parent,a,b],k)=>{bone('maneA'+k,parent,...a);bone('maneB'+k,'maneA'+k,...b)})
 // kość przyklejona do głowy w układzie oka (bok, góra, przód); do powiek i kresek
 function eyeBone(name,point,turn){bone(name,'head',point.x,point.y,point.z).quaternion.copy(turn)}
 return {bones,id,at,joints,pony,eyeBone,meshes:[],skeleton:null}
}

// --- wagi skóry (liczone raz) ---
// worek dostaje si/sw: po 4 kości i wagi na wierzchołek. weigh(x,y,z,dodaj,numer) opisuje wpływy.
function bindSkin(b,from,weigh){
 b.si??=[];b.sw??=[]
 const ids=[],ws=[]
 const add=(i,w)=>{
  if(!(w>1e-4))return
  const k=ids.indexOf(i)
  if(k<0){ids.push(i);ws.push(w)}else ws[k]+=w}
 for(let k=from;k<b.pos.length/3;k++){
  ids.length=ws.length=0
  weigh(b.pos[k*3],b.pos[k*3+1],b.pos[k*3+2],add,k-from)
  while(ids.length>4){const m=ws.indexOf(Math.min(...ws));ids.splice(m,1);ws.splice(m,1)}
  let sum=0;for(const w of ws)sum+=w
  for(let j=0;j<4;j++){b.si[k*4+j]=ids[j]||0;b.sw[k*4+j]=sum?(ws[j]||0)/sum:0}}
}
// przypięcie na sztywno wybranego zakresu wierzchołków do jednej kości
function rebind(b,from,to,bone){
 for(let k=from;k<to;k++)for(let j=0;j<4;j++){b.si[k*4+j]=j?0:bone;b.sw[k*4+j]=j?0:1}
}
// skóra: nogi, potem tułów, szyja i głowa
function skinBody(rig,x,y,z,add,scale=1){
 const {id}=rig,ax=Math.abs(x),front=z<0,i=(x<0?0:2)+(front?0:1),lz=front?-LEG_Z:LEG_Z
 // noga przechodzi w tułów szerokim, płynnym pasem, więc przy biodrze nie ma szwu
 let leg=ease(1.14,.66,y)*ease(.42,.2,Math.hypot(ax-LEG_X,(z-lz)*.9))*ease(0,.15,ax)
 leg=Math.max(leg,ease(.55,.45,y))*scale
 if(leg>0){
  const a=ease(KNEE_Y-.09,KNEE_Y+.09,y),b=ease(FETLOCK_Y-.05,FETLOCK_Y+.07,y),c=ease(.16,.24,y)
  add(id['upper'+i],leg*a);add(id['lower'+i],leg*(1-a)*b)
  add(id['pastern'+i],leg*(1-a)*(1-b)*c);add(id['hoof'+i],leg*(1-a)*(1-b)*(1-c))}
 const body=scale-leg
 if(body<=0)return
 const u=(y-1.22)*.894-(z+.42)*.447            // odległość wzdłuż szyi
 const neck=ease(-.06,.3,u)*ease(1.05,1.32,y),head=ease(.56,.74,u),mid=ease(.2,.42,u)
 add(id.head,body*neck*head);add(id.neck2,body*neck*(1-head)*mid);add(id.neck1,body*neck*(1-head)*(1-mid))
 const trunk=body*(1-neck),rear=ease(-.08,.42,z),chest=ease(.12,-.38,z)
 add(id.pelvis,trunk*rear);add(id.chest,trunk*chest);add(id.hips,trunk*Math.max(0,1-rear-chest))
}
// kosmyk grzywy: nasada trzyma się skóry, dalej przejmują go dwie kości pasma
// hold<1: kosmyk po lewej stronie prawie trzyma się skóry, bo wychylenie „na zewnątrz” dla prawej
// strony wpychałoby go w szyję
function skinMane(rig,chain,u,x,y,z,add,hold=1){
 const a=ease(.12,.45,u)*hold,b=ease(.48,.82,u)
 if(a<1)skinBody(rig,x,y,z,add,1-a)
 add(rig.id['maneA'+chain],a*(1-b));add(rig.id['maneB'+chain],a*b)
}
// kosmyk ogona: v to położenie wzdłuż osi ogona
function skinTail(rig,v,add){
 const root=ease(.1,0,v)
 add(rig.id.pelvis,root*.5)
 for(let i=0;i<5;i++){
  const from=i?ease(TAIL_U[i]-.08,TAIL_U[i]+.08,v):1,to=i<4?ease(TAIL_U[i+1]-.08,TAIL_U[i+1]+.08,v):0
  add(rig.id['tail'+i],(from-to)*(i?1:1-root*.5))}
}
// siatka ze szkieletem; wszystkie siatki kuca dzielą jeden Skeleton
function skinnedMesh(rig,b,material){
 const g=new T.BufferGeometry(),n=b.pos.length/3
 if(b.sw.length!==n*4||b.sw.includes(undefined))throw new Error('wierzchołki bez wag')
 g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(b.norm,3))
 g.setAttribute('color',new T.Float32BufferAttribute(b.col,3))
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.si,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(b.sw,4))
 g.setIndex(b.idx)
 const mesh=new T.SkinnedMesh(g,material)
 mesh.frustumCulled=false // kucyk jest zawsze w kadrze, a poza siatki zmienia się co klatkę
 rig.pony.add(mesh);rig.meshes.push(mesh)
 if(!rig.skeleton){rig.pony.updateMatrixWorld(true);rig.skeleton=new T.Skeleton(rig.bones)}
 mesh.bind(rig.skeleton,new T.Matrix4())
 return mesh
}

// --- animacja ---
// rig===null w trybie uproszczonym: wtedy ruszają się tylko grupy body, tail i legs.
// Zwraca funkcję wywoływaną co klatkę; stan i bufory powstają raz. Wszystkie zegary liczone
// są z dt, więc pauza (dt = 0) zamraża pozę.
function ponyAnimator(rig,body,tail,legs){
 const PI=Math.PI,TAU=PI*2,{sin,cos,min,max,atan2,acos,hypot,abs,exp,floor,ceil,sqrt,cbrt}=Math
 const lerp=(a,b,t)=>a+(b-a)*t,frac=x=>x-floor(x),clamp=(x,a,b)=>x<a?a:x>b?b:x
 const bump=(a,b,x,r)=>ease(a,a+r,x)*(1-ease(b-r,b,x)) // okno z miękkimi brzegami
 // własne losowanie: rnd() to ziarno świata
 let seed=4093
 const chance=()=>(seed=seed*16807%2147483647)/2147483647
 const state={mode:'',at:0,fin:0,gait:0,offset:0,landed:1,airborne:false,hop:0,
  clock:0,breath:0,effort:0,
  blink:9,nextBlink:1.2,double:false,twitch:[1.4,2.6],
  act:0,actTime:0,actFor:1.5,look:0,tilt:0,paw:0,
  vert:0,vel:0,speed:0,heading:0}
 // sprężyny: odchylenie i prędkość; ogon (pochylenie, na boki), grzywa (2 kości × 5 pasm), uszy
 const spring=n=>({x:new Float32Array(n),v:new Float32Array(n)})
 const tailUp=spring(5),tailSide=spring(5),maneBack=spring(10),maneOut=spring(10),earFlop=spring(2)
 const springs=[tailUp,tailSide,maneBack,maneOut,earFlop]
 function settle(q,i,stiff,damping,low,high,h){
  q.v[i]+=(-stiff*q.x[i]-2*damping*sqrt(stiff)*q.v[i])*h;q.x[i]+=q.v[i]*h
  if(q.x[i]<low){q.x[i]=low;if(q.v[i]<0)q.v[i]=0}else if(q.x[i]>high){q.x[i]=high;if(q.v[i]>0)q.v[i]=0}
 }
 const foot={y:0,z:0,a:0},next={y:0,z:0,a:0},other={y:0,z:0,a:0} // podeszwa: wysokość, z, pochylenie
 const hip=new T.Vector3(),qa=new T.Quaternion(),qb=new T.Quaternion(),X=new T.Vector3(1,0,0),Z=new T.Vector3(0,0,1)
 const B=name=>rig.bones[rig.id[name]]
 const R=rig&&{
  hips:B('hips'),pelvis:B('pelvis'),chest:B('chest'),neck1:B('neck1'),neck2:B('neck2'),head:B('head'),
  ears:[B('earL'),B('earR')],
  eyes:['L','R'].map(e=>({lid:B('lid'+e),lash:B('lash'+e),shut:B('shut'+e),glad:B('glad'+e)})),
  legs:[0,1,2,3].map(i=>{
   const upper=B('upper'+i),lower=B('lower'+i),pastern=B('pastern'+i),hoof=B('hoof'+i),hind=i%2
   upper.rotation.order='ZYX'
   const a=hypot(lower.position.y,lower.position.z),b=hypot(pastern.position.y,pastern.position.z)
   return {upper,lower,pastern,hoof,a,b,
    bind1:atan2(lower.position.z,-lower.position.y),bind2:atan2(pastern.position.z,-pastern.position.y),
    parent:B(hind?'pelvis':'chest'),offset:upper.position.clone().sub(rig.at[rig.id[hind?'pelvis':'chest']])}}),
  tail:[0,1,2,3,4].map(i=>B('tail'+i)),
  mane:MANE.map((_,k)=>[B('maneA'+k),B('maneB'+k)])}
 // kąty odcinków ogona względem poziomu (do tyłu): w pozycji wiązania, w biegu, przy wznoszeniu,
 // opadaniu, radości i wspięciu; LOW i HIGH nie pozwalają ogonowi wejść w zad
 const tailBind=rig&&[0,1,2,3,4].map(i=>{const a=rig.joints[i],b=rig.joints[i+1];return atan2(b.y-a.y,b.z-a.z)})
 const tailRun=[1.05,.56,.26,.14,.26],tailRise=[.98,.5,.2,.08,.18],tailFall=[1.18,.8,.5,.36,.5]
 const tailJoy=[1.2,.72,.3,.05,.3],tailRear=[.8,.15,-.35,-.5,-.15]
 const LOW=[.55,-.5,-1.35,-1.5,-1.2],HIGH=[1.45,1.25,1.15,1.15,1.3]

 function soleLift(a){
  const s=abs(sin(a)),c=cos(a);let lift=0
  for(let i=0;i<HOOF_PROFILE.length;i++)lift=max(lift,HOOF_PROFILE[i][0]*s-HOOF_PROFILE[i][1]*c)
  return lift
 }
 // krzywa przez klucze [u0,v0, u1,v1, ...] z miękkimi przejściami
 function keys(u,u0,v0,u1,v1,u2,v2,u3,v3){
  return u<u1?lerp(v0,v1,ease(u0,u1,u)):u<u2?lerp(v1,v2,ease(u1,u2,u)):lerp(v2,v3,ease(u2,u3,u))
 }
 // galop: tor podeszwy nogi i w fazie c. W fazie podporu kopyto cofa się dokładnie
 // tyle, ile kucyk biegnie do przodu, więc nie ślizga się po drodze.
 function gallop(i,c,out){
  const hind=i%2,s=frac(c-FOOTFALL[i]),half=DUTY*STRIDE/2,mid=(hind?LEG_Z+.02:-LEG_Z-.06)
  if(s<DUTY){
   const u=s/DUTY
   out.z=mid-half+STRIDE*s
   out.a=keys(u,0,.13,.3,0,.55,0,1,-.75)
   out.y=0
  }else{
   const u=(s-DUTY)/(1-DUTY),u2=u*u,u3=u2*u,m=.3*STRIDE*(1-DUTY)
   out.z=mid+(2*u3-3*u2+1)*half+(u3-2*u2+u)*m+(-2*u3+3*u2)*-half+(u3-u2)*m
   out.a=keys(u,0,-.75,.3,hind?-.95:-1.25,.74,-.25,1,.13)
   out.y=(hind?.24:.32)*sin(PI*Math.pow(u,.85))
  }
 }
 // kłus przy hamowaniu: krótszy krok, nogi parami po przekątnej
 function trot(i,c,out){
  const s=frac(c-TROT_FALL[i]),mid=i%2?LEG_Z:-LEG_Z,half=TROT_DUTY*TROT/2
  if(s<TROT_DUTY){out.z=mid-half+TROT*s;out.a=0;out.y=0;return}
  const u=(s-TROT_DUTY)/(1-TROT_DUTY)
  out.z=mid+half-2*half*ease(0,1,u);out.y=.22*sin(PI*u);out.a=-.8*sin(PI*u)
 }
 // poza w locie: wybicie (tył wyciągnięty, przód wysoko), potem podkulone nogi
 function tuck(i,p,out){
  const hind=i%2,k=ease(.12,.38,p),z=hind?LEG_Z:-LEG_Z
  if(hind){out.y=lerp(.03,.34,k);out.z=z+lerp(.46,.08,k);out.a=lerp(-.75,-.95,k)}
  else{out.y=lerp(.5,.45,k);out.z=z+lerp(-.3,-.1,k);out.a=lerp(-1.25,-1.35,k)}
  out.y+=i>1?.03:0
 }
 function blend(to,from,w){to.y=lerp(to.y,from.y,w);to.z=lerp(to.z,from.z,w);to.a=lerp(to.a,from.a,w)}

 function solveLeg(i,x,y,z,a,slope){
  const L=R.legs[i]
  // biodro po ruchu tułowia; łopatka przesuwa się trochę za kopytem
  hip.copy(L.offset).applyMatrix4(L.parent.matrix).applyMatrix4(R.hips.matrix)
  hip.z+=.25*(z-(i%2?LEG_Z:-LEG_Z))
  L.upper.position.copy(hip)
  // od podeszwy w górę: staw kopytowy, potem pęcina
  const pastern=a*.6+slope
  const jy=y+HOOF_Y*cos(a),jz=z+HOOF_Y*sin(a)
  const dx=x-hip.x,dy=jy+(FETLOCK_Y-HOOF_Y)*cos(pastern)-hip.y,dz=jz+(FETLOCK_Y-HOOF_Y)*sin(pastern)-hip.z
  // przy wspięciu kopyto bywa wysoko, prawie na wysokości biodra: przechył w bok ma wtedy limit
  const roll=atan2(dx,max(-dy,.4)),down=dx*sin(roll)-dy*cos(roll),r=clamp(hypot(down,dz),abs(L.a-L.b)+.02,L.a+L.b-.0004)
  const aim=atan2(dz,down),bend=acos(clamp((L.a*L.a+r*r-L.b*L.b)/(2*L.a*r),-1,1))
  const first=aim+(i%2?bend:-bend) // kolano do przodu, staw skokowy do tyłu
  const second=atan2(sin(aim)*r-sin(first)*L.a,cos(aim)*r-cos(first)*L.a)
  const t1=L.bind1-first,t2=L.bind2-second
  L.upper.rotation.set(t1,0,roll)
  L.lower.rotation.x=t2-t1
  L.pastern.rotation.x=pastern-t2
  // kopyto ma dokładnie zadane pochylenie i leży płasko w poprzek
  qa.setFromAxisAngle(Z,roll).multiply(qb.setFromAxisAngle(X,pastern)).invert()
  L.hoof.quaternion.copy(qa).multiply(qb.setFromAxisAngle(X,a))
 }
 // powieka (0 otwarta, 1 zamknięta) i kreska zamkniętego oka; radosna wygięta w górę
 function eye(e,closed,happy){
  const l=max(.001,closed),done=closed>.8
  e.lid.scale.set(1,l,l<.02?.001:cbrt(l))
  e.lash.scale.setScalar(done?.001:1)
  e.shut.scale.setScalar(done&&!happy?1:.001)
  e.glad.scale.setScalar(done&&happy?1:.001)
 }

 // air i vy to wysokość i prędkość widoczne na ekranie, fin to sekundy od przekroczenia mety
 return function animate(dt,mode,at,air,vy,vel,fin){
  const s=state,home=mode==='home',over=mode==='end'
  if(!over)fin=0
  // nowa runda: wszystko wraca do spokoju i nic nie smaga
  const fresh=at<s.at-.5||mode==='run'&&(s.mode===''||s.mode==='home'||s.mode==='end')
  if(fresh){
   s.offset=0;s.landed=1;s.gait=0;s.airborne=false;s.hop=0;s.look=s.tilt=s.paw=0;s.act=0;s.fin=0
   for(let i=0;i<springs.length;i++){springs[i].x.fill(0);springs[i].v.fill(0)}}
  s.at=at
  s.clock+=dt
  const airborne=air>0||vy>0
  if(s.airborne&&!airborne){s.offset=frac(LANDING-at/STRIDE);s.landed=0}
  s.airborne=airborne

  // --- po mecie: podskoki, wspięcie, obrót ---
  let hop=0,hopSpeed=0,hopShape=0
  if(over){
   let u=-1,size=0,time=1
   if(fin>=PARTY.turn[0]&&fin<PARTY.turn[1]){time=PARTY.turn[1]-PARTY.turn[0];u=(fin-PARTY.turn[0])/time;size=.5}
   else if(fin>=PARTY.hop[0]&&fin<PARTY.hop[1]){time=PARTY.hop[1]-PARTY.hop[0];u=(fin-PARTY.hop[0])/time;size=.34}
   else if(fin>=PARTY.loop){const w=(fin-PARTY.loop)%PARTY.period;if(w<.45){time=.45;u=w/time;size=.24}}
   if(u>=0){hopShape=sin(PI*u);hop=size*hopShape;hopSpeed=size*PI/time*cos(PI*u)}}
  if(s.hop>0&&hop===0)s.landed=0
  s.hop=hop
  s.landed=min(1,s.landed+dt/.34)
  const rear=over?bump(PARTY.rear[0],PARTY.rear[1],fin,.28):0
  const brace=over?bump(.4,1.15,fin,.3):0          // odchylenie do tyłu przy hamowaniu
  const turn=over?ease(PARTY.turn[0],PARTY.turn[1],fin):0
  const joy=over?ease(1.5,1.9,fin):0
  const slow=over?ease(.12,.45,fin):0              // galop przechodzi w kłus
  // radosne oczy i puszczone oczko
  let glad=over?bump(1.62,2.38,fin,.08):0,wink=over?bump(2.42,3,fin,.08):0
  if(over&&fin>=PARTY.loop){
   const w=(fin-PARTY.loop)%PARTY.period,odd=floor((fin-PARTY.loop)/PARTY.period)%2
   if(w<.7){if(odd)wink=bump(0,.7,w,.08);else glad=bump(0,.7,w,.08)}}

  // waga galopu: rozpęd przy starcie, uspokojenie na mecie; pauza nie zmienia niczego
  if(mode==='run')s.gait=min(1,s.gait+dt*8)
  else if(home)s.gait=0
  else if(over)s.gait=min(s.gait,1-ease(PARTY.stop-.3,PARTY.stop,fin))
  const g=s.gait,calm=1-g
  const c=frac(at/STRIDE+s.offset),tc=frac(at/TROT)
  const p=airborne?clamp((9.7-vy)/19.4,0,1):0              // 0 wybicie, .5 szczyt, 1 ziemia
  const fly=airborne?ease(0,.1,p)*(1-ease(.6,1,p)):0      // udział czystej pozy lotu
  const launch=airborne?ease(0,.05,p)*(1-ease(.14,.36,p)):0
  const gc=airborne&&p>.5?frac(LANDING-(1-p)*.3):c        // przed lądowaniem nogi sięgają do fazy LANDING
  const sway=(1-fly)*(1-slow)                             // falowanie w rytm kroku; w locie cichnie
  // przysiad po lądowaniu: szybko w dół, potem wstaje z lekkim odbiciem
  const q=s.landed,press=q<.28?sin(q/.28*PI/2):cos((q-.28)/.72*PI/2)-.22*sin((q-.28)/.72*PI)
  const squash=press*(airborne?1-ease(0,.1,p):1)
  const rise=clamp(vy/9.7,-1,1)
  const float=airborne?ease(0,.7,-rise)*(1-ease(.78,1,p)):0 // opadanie; gaśnie przed ziemią, więc nic nie przeskakuje
  const lean=clamp(vel/8,-1,1)

  // --- życie na postoju: rozglądanie, przechylanie głowy, grzebanie kopytkiem ---
  if(home||over&&fin>=PARTY.loop){
   s.actTime+=dt
   if(s.actTime>=s.actFor){s.act=floor(chance()*6);s.actTime=0;s.actFor=1.5+chance()*2}
  }else if(dt)s.act=0
  const follow=1-exp(-dt*6),pawing=s.act===5&&s.actTime<1.3?1:0
  s.look+=((s.act===1?.55:s.act===2?-.55:0)-s.look)*follow
  s.tilt+=((s.act===3?.26:s.act===4?-.26:0)-s.tilt)*follow
  s.paw+=(pawing-s.paw)*follow
  // oddech: po biegu szybszy i głębszy, potem się uspokaja
  if(mode==='run')s.effort=min(1,s.effort+dt/4);else if(dt)s.effort*=exp(-dt/5)
  s.breath+=dt*TAU*(.34+.7*s.effort)
  const puff=sin(s.breath)*calm,deep=.032+.022*s.effort
  // mruganie w nierównych odstępach, czasem podwójne
  if(dt){
   s.blink+=dt;s.nextBlink-=dt
   if(s.nextBlink<=0){s.blink=0;s.double=!s.double&&chance()<.22;s.nextBlink=s.double?.28:1.8+chance()*3.4}}
  const b=s.blink,blink=b<.06?b/.06:b<.1?1:b<.19?1-(b-.1)/.09:0

  // tułów
  const stride=lerp(-.055+.055*cos(TAU*(gc-.86)),.035*cos(TAU*2*tc),slow)
  const bob=lerp(g*stride,0,fly)-squash*.25+puff*.007-brace*.09-rear*.04
  const pitch=lerp(g*(1-slow)*.075*cos(TAU*(gc-.13)),.22*rise,fly)+launch*.17-squash*.05+brace*.13
  const arch=lerp(g*(1-slow)*.07*cos(TAU*(gc-.86)),.07,fly)
  const roll=-lean*.15+s.tilt*.1
  const up=rear*.7                                   // kąt wspięcia na tylnych nogach

  if(!rig){ // tryb uproszczony: bieg, podskoki, przednie nogi w górze przy wspięciu
   body.position.y=bob+hop;body.rotation.set(pitch,0,roll*.5)
   tail.rotation.set(-g*.9-sin(TAU*gc)*.1*g*sway-rise*.25-joy*.7,lean*.2+sin(TAU*gc)*.08*g*sway+joy*.35*sin(s.clock*6),0)
   for(let i=0;i<4;i++){
    gallop(i,gc,foot);tuck(i,p,other)
    const z=i%2?LEG_Z:-LEG_Z,front=i%2?0:rear
    const y=lerp(foot.y*g,other.y,fly),dz=lerp((foot.z-z)*g,other.z-z,fly)
    legs[i].rotation.x=lerp(-Math.asin(clamp(dz/.8,-.9,.9)),1.2,front);legs[i].position.y=.91+y*.6+bob*.5+hop+front*.25}
   s.mode=mode;s.fin=fin
   return}

  // --- sprężyny grzywy, ogona i uszu: pchają je zmiany prędkości i obroty kucyka ---
  const vert=(airborne?vy:0)+hopSpeed,speed=mode==='run'?9.6:over?9.6*max(0,1-fin/PARTY.stop):0
  const heading=rig.pony.rotation.y
  if(dt>0){
   if(!fresh){
    const jolt=clamp(vert-s.vert,-12,12),side=clamp(vel-s.vel,-8,8),push=clamp(speed-s.speed,-10,10)
    const spin=clamp(atan2(sin(heading-s.heading),cos(heading-s.heading)),-1.2,1.2)
    for(let i=0;i<5;i++){
     tailUp.v[i]-=jolt*(.09+.035*i)+push*.14
     tailSide.v[i]-=side*(.05+.018*i);tailSide.x[i]-=spin*.22}
    for(let i=0;i<10;i++){
     const tip=i&1?1.5:1,own=1+(i>>1)*.13
     maneOut.v[i]+=(-jolt*.2-side*.12+abs(spin)*2.4)*tip*own
     maneBack.v[i]+=(jolt*.1-push*.17)*tip*own}
    for(let i=0;i<2;i++)earFlop.v[i]+=jolt*.16
    // zarzucenie grzywą przy wspięciu
    if(over&&(s.fin<1.8&&fin>=1.8||s.fin<2.12&&fin>=2.12))for(let i=0;i<10;i++){maneOut.v[i]+=i&1?7:5;maneBack.v[i]-=i&1?5:3.5;if(i<5)tailSide.v[i]+=i&1?-2.5:2.5}}
   for(let e=0;e<2;e++){ // drgnięcia uszu
    s.twitch[e]-=dt
    if(s.twitch[e]<=0){earFlop.v[e]+=(chance()<.5?-1:1)*(4+chance()*3);s.twitch[e]=1.4+chance()*3.6}}
   const steps=min(64,ceil(dt*120)),h=dt/steps
   for(let n=0;n<steps;n++){
    for(let i=0;i<5;i++){
     settle(tailUp,i,190-i*28,.28,-.45,.55,h)
     settle(tailSide,i,150-i*20,.3,-.28,.28,h)}
    for(let i=0;i<10;i++){
     const stiff=(i&1?95:160)-(i>>1)*9
     settle(maneBack,i,stiff,.22,-.55,.3,h)
     settle(maneOut,i,stiff,.2,-.1,.6,h)}
    for(let e=0;e<2;e++)settle(earFlop,e,260,.22,-.55,.55,h)}
   s.vert=vert;s.vel=vel;s.speed=speed;s.heading=heading;s.fin=fin;s.mode=mode}

  // wspięcie obraca tułów wokół tylnych bioder
  const py=.95+bob,pz=LEG_Z,cu=cos(up),su=sin(up)
  R.hips.position.set(-sin(roll)*.55,py+.1*cu+pz*su+hop,pz+.1*su-pz*cu)
  R.hips.rotation.set(pitch+up,0,roll)
  R.hips.scale.set(1+squash*.06-launch*.02,1-squash*.09-launch*.02,1+squash*.035+launch*.07)
  R.pelvis.rotation.x=arch;R.chest.rotation.x=-arch
  const wide=1+puff*deep,tall=1+puff*deep*.8,long=1+puff*deep*.3
  R.chest.scale.set(wide,tall,long);R.neck1.scale.set(1/wide,1/tall,1/long)
  R.hips.updateMatrix();R.pelvis.updateMatrix();R.chest.updateMatrix()

  // szyja i głowa: kiwnięcie w rytm, głowa pilnuje wzroku
  const nod=lerp(g*(1-slow)*cos(TAU*(gc-.5)),0,fly)
  const shake=over?bump(1.75,2.35,fin,.12)*sin((fin-1.75)*21):0
  R.neck1.rotation.x=-nod*.085-squash*.3+fly*.07*rise+launch*.13-g*.04-up*.35
  // obrót dzieli się na całą szyję, więc pasma grzywy z głowy nie wchodzą w szyję
  const glance=s.look-turn*.55
  R.neck1.rotation.y=glance*.18
  R.neck2.rotation.set(-nod*.05-squash*.11+fly*.04*rise-up*.15,glance*.3,0)
  R.head.rotation.set(nod*.07-pitch*.55+squash*.24+g*.04-fly*.08*rise-up*.35+puff*.018+brace*.08,
   glance*.28+shake*.1,lean*.07+s.tilt+shake*.22+joy*.07*sin(s.clock*2.6)*(1-rear))
  for(let e=0;e<2;e++){
   const out=e?-1:1
   R.ears[e].rotation.set(g*.11*sin(TAU*(gc-.3))*sway+fly*.22*rise+squash*.45+earFlop.x[e],0,
    out*(squash*.2-glad*.1)+earFlop.x[e]*out*.35)}
  // oczy: lewe i prawe; oczko puszcza prawe
  eye(R.eyes[0],max(blink,glad),glad>.5)
  eye(R.eyes[1],max(blink,glad,wink),glad>.5||wink>.5)

  // nogi
  for(let i=0;i<4;i++){
   const hind=i%2,z=hind?LEG_Z:-LEG_Z,x=(i<2?-LEG_X:LEG_X)
   gallop(i,gc,foot)
   if(slow){trot(i,tc,other);blend(foot,other,slow)}
   next.y=foot.y*g;next.z=lerp(z,foot.z,g);next.a=foot.a*g
   if(fly){tuck(i,p,other);blend(next,other,fly)}
   next.z-=(hind?.08:.17)*brace                      // przednie nogi zaparte
   if(hopShape){other.y=.2;other.z=z+(hind?.06:-.1);other.a=hind?-.7:-1.15;blend(next,other,hopShape)}
   // podeszwa nigdy poniżej drogi (w układzie kucyka droga leży na wysokości -air)
   next.y=max(next.y,-air)+hop
   if(rear){
    if(hind){other.y=0;other.z=LEG_Z-.08;other.a=0}
    else{ // przednie nogi machają w górze razem z piersią
     const ky=.48+.13*sin(fin*17+i*1.7)-.95,kz=-.8-pz
     other.y=py+ky*cu-kz*su;other.z=pz+ky*su+kz*cu;other.a=-1.15+up}
    blend(next,other,rear)}
   if(i===2&&s.paw>.001){other.y=.2*abs(sin(s.actTime*8));other.z=z-.16;other.a=-.7;blend(next,other,s.paw)}
   solveLeg(i,x,next.y+soleLift(next.a),next.z,next.a,.2*g*(1-fly))}

  // ogon: w biegu uniesiony i niesiony z tyłu, żeby było widać tylne nogi
  const move=max(g,airborne?1:0),rising=ease(0,.7,rise)
  let parent=0
  for(let i=0;i<5;i++){
   let angle=lerp(tailBind[i],tailRun[i],move)
   angle=lerp(angle,tailRise[i],fly*rising);angle=lerp(angle,tailFall[i],float)
   angle=lerp(angle,tailJoy[i],joy);angle=lerp(angle,tailRear[i],rear)
   angle+=move*.09*sin(TAU*gc-i*1.1)*sway-squash*(i?.18:.06)+brace*(i?.28:.08)+tailUp.x[i]
   angle=clamp(angle,LOW[i],HIGH[i])
   const bend=tailBind[i]-angle-(i?0:pitch+up+arch) // obrót świata odcinka wokół osi x
   R.tail[i].rotation.set(bend-parent,move*.07*sin(TAU*gc-i*.8)*sway-lean*.025+tailSide.x[i]+joy*(1-rear)*.11*sin(s.clock*6.5-i*.7),0)
   parent=bend}
  // grzywa: falowanie w biegu plus bezwładność ze sprężyn; do szyi wchodzi najwyżej o włos
  for(let k=0;k<R.mane.length;k++){
   const a=R.mane[k][0],m=R.mane[k][1],wave=sin(TAU*(gc-.22)-k*.5)*sway,late=sin(TAU*(gc-.4)-k*.5)*sway
   const small=k===4?.35:1,j=k*2
   a.rotation.set(clamp(-move*.07+wave*.06*g-float*.12+squash*.12+maneBack.x[j],-.6,.25)*small,0,
    clamp(wave*.035*g+float*.14+maneOut.x[j],-.1,.55)*small)
   m.rotation.set(clamp(-move*.1+late*.1*g-float*.18+squash*.2+maneBack.x[j+1],-.7,.3)*small,0,
    clamp(late*.05*g+float*.2+maneOut.x[j+1],-.12,.65)*small)}
 }
}
