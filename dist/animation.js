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
 return {bones,id,at,joints,pony,meshes:[],skeleton:null}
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
function skinMane(rig,chain,u,x,y,z,add){
 const a=ease(.12,.45,u),b=ease(.48,.82,u)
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
// Zwraca funkcję wywoływaną co klatkę; stan i bufory powstają raz.
function ponyAnimator(rig,body,tail,legs){
 const TAU=Math.PI*2,{sin,cos,min,max,atan2,acos,hypot,abs}=Math
 const lerp=(a,b,t)=>a+(b-a)*t,frac=x=>x-Math.floor(x),clamp=(x,a,b)=>x<a?a:x>b?b:x
 // wagi galopu, faza, lądowanie
 const state={gait:0,offset:0,landed:1,airborne:false,at:0}
 const foot={y:0,z:0,a:0},next={y:0,z:0,a:0},jump={y:0,z:0,a:0} // podeszwa: wysokość, z, pochylenie
 const hip=new T.Vector3(),qa=new T.Quaternion(),qb=new T.Quaternion(),X=new T.Vector3(1,0,0),Z=new T.Vector3(0,0,1)
 const B=name=>rig.bones[rig.id[name]]
 const R=rig&&{
  hips:B('hips'),pelvis:B('pelvis'),chest:B('chest'),neck1:B('neck1'),neck2:B('neck2'),head:B('head'),
  ears:[B('earL'),B('earR')],
  legs:[0,1,2,3].map(i=>{
   const upper=B('upper'+i),lower=B('lower'+i),pastern=B('pastern'+i),hoof=B('hoof'+i),hind=i%2
   upper.rotation.order='ZYX'
   const a=hypot(lower.position.y,lower.position.z),b=hypot(pastern.position.y,pastern.position.z)
   return {upper,lower,pastern,hoof,a,b,
    bind1:atan2(lower.position.z,-lower.position.y),bind2:atan2(pastern.position.z,-pastern.position.y),
    parent:B(hind?'pelvis':'chest'),offset:upper.position.clone().sub(rig.at[rig.id[hind?'pelvis':'chest']])}}),
  tail:[0,1,2,3,4].map(i=>B('tail'+i)),
  mane:MANE.map((_,k)=>[B('maneA'+k),B('maneB'+k)])}
 // kąty odcinków ogona względem poziomu (do tyłu) w pozycji wiązania oraz w biegu, wznoszeniu i opadaniu
 const tailBind=rig&&[0,1,2,3,4].map(i=>{const a=rig.joints[i],b=rig.joints[i+1];return atan2(b.y-a.y,b.z-a.z)})
 const tailRun=[1.05,.56,.26,.14,.26],tailRise=[.75,.08,-.34,-.56,-.4],tailFall=[1.22,.92,.66,.5,.66]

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
   out.y=(hind?.24:.32)*sin(Math.PI*Math.pow(u,.85))
  }
 }
 // poza w locie: wybicie (tył prostuje się za kucykiem), potem podkulone nogi
 function tuck(i,p,out){
  const hind=i%2,k=ease(0,.34,p),z=hind?LEG_Z:-LEG_Z
  if(hind){out.y=lerp(.02,.34,k);out.z=z+lerp(.34,.08,k);out.a=lerp(-.8,-.95,k)}
  else{out.y=lerp(.26,.45,k);out.z=z+lerp(-.22,-.1,k);out.a=lerp(-.7,-1.35,k)}
  out.y+=i>1?.03:0
 }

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
  const roll=atan2(dx,-dy),down=hypot(dx,dy),r=clamp(hypot(down,dz),abs(L.a-L.b)+.02,L.a+L.b-.0004)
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

 return function animate(dt,mode,at,air,vy,vel,settle,t){
  const s=state
  if(at<s.at-.5){s.offset=0;s.landed=1;s.gait=0;s.airborne=false} // nowa runda
  s.at=at
  const airborne=air>0||vy>0
  if(s.airborne&&!airborne){s.offset=frac(LANDING-at/STRIDE);s.landed=0}
  s.airborne=airborne
  s.landed=min(1,s.landed+dt/.28)
  // waga galopu: rozpęd przy starcie, uspokojenie na mecie; pauza nie zmienia niczego
  if(mode==='run')s.gait=min(1,s.gait+dt*8)
  else if(mode==='home')s.gait=0
  else if(mode==='end')s.gait=min(s.gait,1-ease(.62,1,settle))
  const g=s.gait,idle=mode==='home'?1:0
  const c=frac(at/STRIDE+s.offset)
  const p=airborne?clamp((9.7-vy)/19.4,0,1):0              // 0 wybicie, .5 szczyt, 1 ziemia
  const fly=airborne?ease(0,.11,p)*(1-ease(.6,1,p)):0      // udział czystej pozy lotu
  const gc=airborne&&p>.5?frac(LANDING-(1-p)*.3):c        // przed lądowaniem nogi sięgają do fazy LANDING
  const sway=1-fly                                        // falowanie w rytm kroku; w locie cichnie
  const squash=sin(Math.PI*s.landed)*(airborne?1-ease(0,.1,p):1)
  const rise=clamp(vy/9.7,-1,1)
  const float=airborne?ease(0,.7,-rise)*(1-ease(.78,1,p)):0 // opadanie; gaśnie przed ziemią, więc nic nie przeskakuje
  const lean=clamp(vel/8,-1,1)

  // tułów
  const bob=lerp(g*(-.055+.055*cos(TAU*(gc-.86))),0,fly)-squash*.15+idle*.004*sin(t*1.3)
  const pitch=lerp(g*.075*cos(TAU*(gc-.13)),.2*rise,fly)-squash*.03
  const arch=lerp(g*.07*cos(TAU*(gc-.86)),.07,fly)
  const roll=-lean*.15
  if(!rig){ // tryb uproszczony
   body.position.y=bob;body.rotation.set(pitch,0,roll*.5)
   tail.rotation.set(-g*.9-sin(TAU*gc)*.1*g*sway-rise*.25,lean*.2+sin(TAU*gc)*.08*g*sway,0)
   for(let i=0;i<4;i++){
    gallop(i,gc,foot);tuck(i,p,jump)
    const z=i%2?LEG_Z:-LEG_Z,y=lerp(foot.y*g,jump.y,fly),dz=lerp((foot.z-z)*g,jump.z-z,fly)
    legs[i].rotation.x=-Math.asin(clamp(dz/.8,-.9,.9));legs[i].position.y=.91+y*.6+bob*.5}
   return}
  R.hips.position.set(-sin(roll)*.55,1.05+bob,0)
  R.hips.rotation.set(pitch,0,roll)
  R.hips.scale.set(1+squash*.035,1-squash*.05,1+squash*.02)
  R.pelvis.rotation.x=arch;R.chest.rotation.x=-arch
  R.hips.updateMatrix();R.pelvis.updateMatrix();R.chest.updateMatrix()

  // szyja i głowa: kiwnięcie w rytm, głowa pilnuje wzroku
  const nod=lerp(g*cos(TAU*(gc-.5)),0,fly)
  R.neck1.rotation.x=-nod*.085-squash*.2+fly*.07*rise-g*.04
  R.neck2.rotation.x=-nod*.05-squash*.07+fly*.04*rise
  R.head.rotation.set(nod*.07-pitch*.55+squash*.17+g*.04-fly*.08*rise+idle*.02*sin(t*1.1),0,
   lean*.07+idle*.045*sin(t*.8))
  for(let e=0;e<2;e++)R.ears[e].rotation.set(g*.11*sin(TAU*(gc-.3))*sway+fly*.22*rise+squash*.4,0,(e?-1:1)*squash*.2)

  // nogi
  for(let i=0;i<4;i++){
   const z=i%2?LEG_Z:-LEG_Z,x=(i<2?-LEG_X:LEG_X)
   gallop(i,gc,foot)
   next.y=foot.y*g;next.z=lerp(z,foot.z,g);next.a=foot.a*g
   if(fly){tuck(i,p,jump);next.y=lerp(next.y,jump.y,fly);next.z=lerp(next.z,jump.z,fly);next.a=lerp(next.a,jump.a,fly)}
   // podeszwa nigdy poniżej drogi (w układzie kucyka droga leży na wysokości -air)
   const y=max(next.y,-air)+soleLift(next.a)
   solveLeg(i,x,y,next.z,next.a,.2*g*(1-fly))}

  // ogon: w biegu uniesiony i niesiony z tyłu, żeby było widać tylne nogi
  const move=max(g,airborne?1:0),up=ease(0,.7,rise)
  let parent=0
  for(let i=0;i<5;i++){
   let angle=lerp(tailBind[i],tailRun[i],move)
   angle=lerp(angle,tailRise[i],fly*up);angle=lerp(angle,tailFall[i],float)
   angle+=move*.09*sin(TAU*gc-i*1.1)*sway-squash*(i?.16:.05)
   const turn=tailBind[i]-angle-(i?0:pitch+arch) // obrót świata odcinka wokół osi x
   R.tail[i].rotation.set(turn-parent,move*.07*sin(TAU*gc-i*.8)*sway+lean*.07,0)
   parent=turn}
  // grzywa: lekkie falowanie z opóźnieniem wzdłuż pasm (fizyka dojdzie w kolejnej części)
  for(let k=0;k<R.mane.length;k++){
   const a=R.mane[k][0],b=R.mane[k][1],wave=sin(TAU*(gc-.22)-k*.5)*sway,late=sin(TAU*(gc-.4)-k*.5)*sway,lift=float
   const small=k===4?.4:1
   a.rotation.set((-move*.07+wave*.06*g-lift*.12+squash*.1)*small,0,(wave*.035*g+lift*.14)*small)
   b.rotation.set((-move*.1+late*.1*g-lift*.18+squash*.16)*small,0,(late*.05*g+lift*.2)*small)}
 }
}
