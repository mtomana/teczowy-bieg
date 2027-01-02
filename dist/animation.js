'use strict'
// Animacja konia-jednorożca. Wszystko jest wyłącznie wyglądem: fizyka, punktacja i sterowanie
// zostają w game.js. Bez rnd() i bez alokacji w pętli gry.
// Galop, kłus i wspięcie pochodzą z klipów modelu (horse-data.js); nogi poprawia IK, żeby kopyto
// w podporze stało na drodze. Korzysta z HORSE_DATA, unpack, tailAxis i ease (unicorn.js)
// w chwili wywołania.

const STRIDE=4.4              // metry na jeden cykl galopu (przy 9,6 m/s około 2,2 kroku na sekundę)
const TROT=2.4                // metry na cykl kłusa
const LANDING=.44             // faza galopu zaraz po lądowaniu: pierwsze dotyka prawe przednie
// po mecie, w sekundach: hamowanie do stania, podskok z obrotem do gracza, najazd kamery,
// wspięcie, potem spokojna radość. Z tej osi korzysta też game.js (droga, obrót, kamera).
const PARTY={stop:1.1,turn:[.9,1.5],camera:[.45,1.6],rear:[1.5,3],loop:3.3,period:3.2}

// Zwraca funkcję wywoływaną co klatkę; stan i bufory powstają raz. Wszystkie zegary liczone
// są z dt, więc pauza (dt = 0) zamraża pozę.
function ponyAnimator(rig){
 const PI=Math.PI,TAU=PI*2,{sin,cos,min,max,atan2,acos,hypot,abs,floor,ceil,sqrt,cbrt,exp}=Math
 const lerp=(a,b,t)=>a+(b-a)*t,frac=x=>x-floor(x),clamp=(x,a,b)=>x<a?a:x>b?b:x
 const bump=(a,b,x,r)=>ease(a,a+r,x)*(1-ease(b-r,b,x)) // okno z miękkimi brzegami
 const wrap=a=>a>PI?a-TAU:a<-PI?a+TAU:a
 const data=HORSE_DATA,B=name=>rig.bones[rig.id[name]]
 // własne losowanie: rnd() to ziarno świata
 let seed=4093
 const chance=()=>(seed=seed*16807%2147483647)/2147483647

 // --- nogi: kolejność lewa przednia, lewa tylna, prawa przednia, prawa tylna ---
 const NAMES=['Front_%_L','Hind_%_L','Front_%_R','Hind_%_R']
 const LEGS=NAMES.map((name,i)=>{
  const [upper,lower,cannon,hoof]=['Upper','Lower','Cannon','Hoof'].map(s=>B(name.replace('%',s)))
  const o=upper.position.clone(),o1=lower.position.clone(),o2=cannon.position.clone(),o3=hoof.position.clone()
  const joint=rig.at[rig.id[hoof.name]]
  return {upper,lower,cannon,hoof,o,o1,o2,o3,front:i%2===0,x:joint.x,z:joint.z,y:0,side:i%2?1:-1,
   a:hypot(o1.y,o1.z),bind:atan2(o1.z,o1.y),shape:data.hoofShape[i%2]}})
 const body={Hips:B('Hips'),Spine:B('Spine'),Chest:B('Chest')}
 const rest={root:B('Root').position.clone(),hips:body.Hips.position.clone(),spine:body.Spine.position.clone(),chest:body.Chest.position.clone()}
 // najniższe położenie stawu pęcinowego nad drogą przy kopycie pochylonym o kąt a
 function need(leg,a){
  const c=cos(a),s=sin(a),shape=leg.shape;let lift=0
  for(let i=0;i<shape.length;i++){const h=-(shape[i][0]*c-shape[i][1]*s);if(h>lift)lift=h}
  return lift
 }
 for(const leg of LEGS)leg.y=need(leg,0)

 // --- klipy: kolumny 0 i 1 to przesunięcie tułowia (y, z), dalej kąty kości ---
 const T_=data.tracks,column=name=>2+T_.indexOf(name),COLUMNS=2+T_.length
 const decode=clip=>{
  const raw=unpack(clip.data,Int16Array),values=new Float32Array(raw.length)
  for(let i=0;i<raw.length;i++)values[i]=raw[i]/8000
  return {samples:clip.samples,values}}
 const CLIPS={gallop:decode(data.clips.gallop),trot:decode(data.clips.trot),rear:decode(data.clips.rear)}
 const row=new Float32Array(COLUMNS)
 // próbka klipu w fazie u (0..1); loop zawija, inaczej przycina do końców
 function read(clip,u,loop){
  const n=clip.samples,x=loop?frac(u)*n:clamp(u,0,1)*(n-1),i=floor(x),t=x-i,a=i%n*COLUMNS,b=(loop?(i+1)%n:min(n-1,i+1))*COLUMNS
  for(let k=0;k<COLUMNS;k++){const p=clip.values[a+k],q=clip.values[b+k];row[k]=p+(k>1?wrap(q-p):q-p)*t}
  return row
 }
 // poza: tułów [0..10] i dla każdej nogi [z, y stawu pęcinowego, zgięcie, pochylenie kopyta]
 const BODY={rootY:0,rootZ:1,hips:2,spine:3,chest:4,neck1:5,neck2:6,neck3:7,head:8,jaw:9,ear:10},BODY_N=11
 const BODY_COLUMNS=[0,1,...['Hips','Spine','Chest','Neck1','Neck2','Neck3','Head','Jaw','Ear_L'].map(column)]
 const LEG_COLUMNS=NAMES.map(name=>['Upper','Lower','Cannon','Hoof'].map(s=>column(name.replace('%',s))))
 const newPose=()=>new Float32Array(BODY_N+16)
 // kinematyka nóg w płaszczyźnie (y, z): z kątów klipu na położenie stawu pęcinowego
 const joint0={y:0,z:0,angle:0}
 function legRoot(leg,ry,rz,hips,spine,chest,out){
  let y=rest.root.y+ry+rest.hips.y,z=rest.root.z+rz+rest.hips.z,angle=hips
  if(leg.front){
   y+=rest.spine.y*cos(angle)-rest.spine.z*sin(angle);z+=rest.spine.y*sin(angle)+rest.spine.z*cos(angle);angle+=spine
   y+=rest.chest.y*cos(angle)-rest.chest.z*sin(angle);z+=rest.chest.y*sin(angle)+rest.chest.z*cos(angle);angle+=chest}
  out.y=y+leg.o.y*cos(angle)-leg.o.z*sin(angle);out.z=z+leg.o.y*sin(angle)+leg.o.z*cos(angle);out.angle=angle
  return out
 }
 function fromClip(clip,u,loop,out){
  read(clip,u,loop)
  for(let k=0;k<BODY_N;k++)out[k]=row[BODY_COLUMNS[k]]
  for(let i=0;i<4;i++){
   const leg=LEGS[i],c=LEG_COLUMNS[i],r=legRoot(leg,row[0],row[1],row[BODY_COLUMNS[2]],row[BODY_COLUMNS[3]],row[BODY_COLUMNS[4]],joint0)
   const a1=r.angle+row[c[0]],a2=a1+row[c[1]],a3=a2+row[c[2]],j=BODY_N+i*4
   out[j]=r.z+leg.o1.y*sin(a1)+leg.o1.z*cos(a1)+leg.o2.y*sin(a2)+leg.o2.z*cos(a2)+leg.o3.y*sin(a3)+leg.o3.z*cos(a3)
   out[j+1]=r.y+leg.o1.y*cos(a1)-leg.o1.z*sin(a1)+leg.o2.y*cos(a2)-leg.o2.z*sin(a2)+leg.o3.y*cos(a3)-leg.o3.z*sin(a3)
   out[j+2]=row[c[2]];out[j+3]=wrap(a3+row[c[3]])}
  return out
 }
 // chód z klipu z kopytami przyklejonymi do drogi: w podporze noga cofa się dokładnie tyle,
 // ile koń biegnie, a w przenoszeniu poprawka płynnie przechodzi z końca podpory w początek.
 // scale to długość drogi na metr dystansu (na zakrętach trasa jest dłuższa niż „dist”)
 function makeGait(clip,stance,stride){
  const probe=newPose()
  const fix=stance.map((s,i)=>{
   const at=u=>{fromClip(clip,s.from+u,true,probe);const j=BODY_N+i*4;return [probe[j],probe[j+1],probe[j+3]]}
   const [z0,y0,a0]=at(0),[z1,y1,a1]=at(s.length)
   return {from:s.from,length:s.length,mid:s.mid,half:stride*s.length/2,z0,z1,y0:need(LEGS[i],a0*.6)-y0,y1:need(LEGS[i],a1*.6)-y1}})
  return (phase,scale,out)=>{
   fromClip(clip,phase,true,out)
   for(let i=0;i<4;i++){
    const f=fix[i],s=frac(phase-f.from),j=BODY_N+i*4
    if(s<f.length){
     const u=s/f.length,flat=ease(0,.3,u)*(1-ease(.7,1,u))
     out[j+3]*=.6*(1-flat);out[j]=f.mid+(stride*s-f.half)*scale;out[j+1]=need(LEGS[i],out[j+3])
    }else{
     const u=(s-f.length)/(1-f.length),w=ease(0,1,u),edge=ease(0,.25,u)*(1-ease(.75,1,u))
     out[j]+=lerp(f.mid+f.half*scale-f.z1,f.mid-f.half*scale-f.z0,w);out[j+1]=max(out[j+1]+lerp(f.y1,f.y0,w),need(LEGS[i],out[j+3]))
     out[j+3]*=lerp(.6,1,edge)}}
   return out}
 }
 const gallop=makeGait(CLIPS.gallop,data.stance.gallop,STRIDE),trot=makeGait(CLIPS.trot,data.stance.trot,TROT)

 // --- pozy ręczne ---
 function standing(out){
  out.fill(0)
  for(let i=0;i<4;i++){const j=BODY_N+i*4;out[j]=LEGS[i].z;out[j+1]=LEGS[i].y}
  return out
 }
 // skok jak u konia na parkurze; p: 0 wybicie, .5 szczyt, 1 przyziemienie. Wiersze:
 // [p, przód: dz, y, zgięcie, kopyto, tył: dz, y, zgięcie, kopyto, biodra, szyja, głowa]
 const JUMP=[
  [0,  -.1,.55,-1.4,-1.1,  .34,.06, 0,-.7,   .2, .1,0],
  [.18,-.22,.86,-2,-1.4,   .55,.16, .1,-.9,  .27, .08,.05],
  [.42,-.3,.98,-2.2,-1.5,  .3,.62, 1.1,-1.1, .08,-.16,.08],
  [.62,-.34,.9,-1.9,-1.3,  .22,.68, 1.2,-1,  -.08,-.2,.06],
  [.82,-.6,.42,-.5,-.25,   .05,.58, .9,-.7,  -.17,-.04,-.02],
  [1,  -.52,.24,-.05,.05, -.05,.42, .6,-.4,  -.1,.06,-.05]]
 function jumping(p,out){
  let k=1;while(k<JUMP.length-1&&JUMP[k][0]<p)k++
  const a=JUMP[k-1],b=JUMP[k],t=ease(a[0],b[0],p)
  out.fill(0)
  for(let i=0;i<4;i++){
   const leg=LEGS[i],o=leg.front?1:5,j=BODY_N+i*4,other=i>1?1:0
   out[j]=leg.z+lerp(a[o],b[o],t)+other*(leg.front?.06:-.05)
   out[j+1]=lerp(a[o+1],b[o+1],t)+other*.04
   out[j+2]=lerp(a[o+2],b[o+2],t);out[j+3]=lerp(a[o+3],b[o+3],t)}
  out[BODY.hips]=lerp(a[9],b[9],t)
  out[BODY.neck1]=lerp(a[10],b[10],t);out[BODY.neck2]=out[BODY.neck1]*.5;out[BODY.head]=lerp(a[11],b[11],t)
  return out
 }
 function blend(out,other,w){if(w>0)for(let k=0;k<out.length;k++)out[k]+=(other[k]-out[k])*w}

 const state={mode:'',at:0,fin:0,gait:0,offset:0,landed:1,airborne:false,hop:0,
  clock:0,breath:0,effort:0,
  blink:9,nextBlink:1.2,double:false,twitch:[1.4,2.6],
  act:0,actTime:0,actFor:1.5,look:0,tilt:0,paw:0,graze:0,
  vert:0,vel:0,speed:0,heading:0}
 const pose=newPose(),other=newPose()
 // sprężyny: odchylenie i prędkość; ogon (pochylenie, na boki), grzywa (pasma × kości), uszy
 const spring=n=>({x:new Float32Array(n),v:new Float32Array(n)})
 const MANE_N=MANE_CHAINS*MANE_LEVELS
 const tailUp=spring(TAIL_BONES),tailSide=spring(TAIL_BONES),maneBack=spring(MANE_N),maneOut=spring(MANE_N),earFlop=spring(2)
 const springs=[tailUp,tailSide,maneBack,maneOut,earFlop]
 function settle(q,i,stiff,damping,low,high,h){
  q.v[i]+=(-stiff*q.x[i]-2*damping*sqrt(stiff)*q.v[i])*h;q.x[i]+=q.v[i]*h
  if(q.x[i]<low){q.x[i]=low;if(q.v[i]<0)q.v[i]=0}else if(q.x[i]>high){q.x[i]=high;if(q.v[i]>0)q.v[i]=0}
 }
 const R={
  root:B('Root'),breath:B('Breath'),neck1:B('Neck1'),neck2:B('Neck2'),neck3:B('Neck3'),head:B('Head'),jaw:B('Jaw'),
  ears:[B('Ear_L'),B('Ear_R')],lids:[B('Lid_L'),B('Lid_R')],
  tail:Array.from({length:TAIL_BONES},(_,i)=>B('Tail'+(i+1))),
  mane:Array.from({length:MANE_N},(_,i)=>B('Mane'+floor(i/MANE_LEVELS)+'_'+i%MANE_LEVELS))}
 // kąty odcinków ogona względem poziomu do tyłu: w pozycji wiązania, w biegu, przy wznoszeniu,
 // opadaniu, radości i wspięciu; LOW i HIGH nie pozwalają ogonowi wejść w zad
 const axis=tailAxis(rig)
 const tailBind=R.tail.map((_,i)=>{const a=axis.joints[i],b=axis.joints[i+1];return atan2(b.y-a.y,b.z-a.z)})
 const tailRun=[.55,.22,-.08,-.3,-.5,-.68,-.82],tailRise=[.5,.15,-.25,-.55,-.75,-.9,-1],tailFall=[.9,.72,.45,.25,.08,-.1,-.25]
 const tailJoy=[.6,.25,-.2,-.55,-.85,-1.05,-1.2],tailRear=[.75,.35,-.15,-.5,-.75,-.95,-1.1]
 const LOW=[-.45,-1.2,-1.55,-1.65,-1.65,-1.65,-1.65],HIGH=[1.15,1,.85,.8,.8,.85,.9]

 // noga: dwa odcinki (ramię oraz przedramię z nadpęciem zgiętym o flex) i kopyto o zadanym kącie
 function solveLeg(leg,parentY,parentZ,parentAngle,ty,tz,flex,slope){
  const oy=leg.o.y*cos(parentAngle)-leg.o.z*sin(parentAngle),oz=leg.o.y*sin(parentAngle)+leg.o.z*cos(parentAngle)
  const y0=parentY+oy,z0=parentZ+oz
  // drugi odcinek w układzie kości przedramienia
  const by=leg.o2.y+leg.o3.y*cos(flex)-leg.o3.z*sin(flex),bz=leg.o2.z+leg.o3.y*sin(flex)+leg.o3.z*cos(flex)
  const a=leg.a,b=hypot(by,bz),dy=ty-y0,dz=tz-z0,r=clamp(hypot(dy,dz),abs(a-b)+.015,a+b-.002)
  const aim=atan2(dz,dy),first=aim+leg.side*acos(clamp((a*a+r*r-b*b)/(2*a*r),-1,1))
  const ey=y0+a*cos(first),ez=z0+a*sin(first)
  const second=atan2(z0+r*sin(aim)-ez,y0+r*cos(aim)-ey)
  const upper=first-leg.bind,lower=second-atan2(bz,by)
  leg.upper.rotation.x=wrap(upper-parentAngle)
  leg.lower.rotation.x=wrap(lower-upper)
  leg.cannon.rotation.x=flex
  leg.hoof.rotation.x=wrap(slope-lower-flex)
 }
 // powieka: 0 otwarta, 1 zamknięta
 function eye(lid,closed){const l=max(.001,closed);lid.scale.set(1,l,l<.02?.001:cbrt(l))}

 // air i vy to wysokość i prędkość widoczne na ekranie, fin to sekundy od przekroczenia mety
 return function animate(dt,mode,at,air,vy,vel,fin){
  const s=state,home=mode==='home',over=mode==='end'
  if(!over)fin=0
  // nowa runda: wszystko wraca do spokoju i nic nie smaga
  const fresh=at<s.at-.5||mode==='run'&&(s.mode===''||s.mode==='home'||s.mode==='end')
  if(fresh){
   s.offset=0;s.landed=1;s.gait=0;s.airborne=false;s.hop=0;s.look=s.tilt=s.paw=s.graze=0;s.act=0;s.fin=0
   for(let i=0;i<springs.length;i++){springs[i].x.fill(0);springs[i].v.fill(0)}}
  s.at=at
  s.clock+=dt
  const airborne=air>0||vy>0
  if(s.airborne&&!airborne){s.offset=frac(LANDING-at/STRIDE);s.landed=0}
  s.airborne=airborne

  // --- po mecie: podskok z obrotem, wspięcie, spokojna radość ---
  let hop=0,hopSpeed=0,hopShape=0
  if(over){
   let u=-1,size=0,time=1
   if(fin>=PARTY.turn[0]&&fin<PARTY.turn[1]){time=PARTY.turn[1]-PARTY.turn[0];u=(fin-PARTY.turn[0])/time;size=.34}
   else if(fin>=PARTY.loop){const w=(fin-PARTY.loop)%PARTY.period;if(w<.5&&floor((fin-PARTY.loop)/PARTY.period)%2){time=.5;u=w/time;size=.16}}
   if(u>=0){hopShape=sin(PI*u);hop=size*hopShape;hopSpeed=size*PI/time*cos(PI*u)}}
  if(s.hop>0&&hop===0)s.landed=0
  s.hop=hop
  s.landed=min(1,s.landed+dt/.34)
  const rear=over?bump(PARTY.rear[0],PARTY.rear[1],fin,.3):0
  const brace=over?bump(.4,1.15,fin,.3):0          // odchylenie do tyłu przy hamowaniu
  const turn=over?ease(PARTY.turn[0],PARTY.turn[1],fin):0
  const joy=over?ease(1.4,1.9,fin):0
  const slow=over?ease(.12,.45,fin):0              // galop przechodzi w kłus

  // waga galopu: rozpęd przy starcie, uspokojenie na mecie; pauza nie zmienia niczego
  if(mode==='run')s.gait=min(1,s.gait+dt*8)
  else if(home)s.gait=0
  else if(over)s.gait=min(s.gait,1-ease(PARTY.stop-.3,PARTY.stop,fin))
  const g=s.gait,calm=1-g
  const p=airborne?clamp((9.7-vy)/19.4,0,1):0              // 0 wybicie, .5 szczyt, 1 ziemia
  const fly=airborne?ease(0,.1,p)*(1-ease(.74,1,p)):0      // udział czystej pozy lotu
  const launch=airborne?ease(0,.05,p)*(1-ease(.14,.36,p)):0
  const c=frac(at/STRIDE+s.offset)
  const phase=airborne&&p>.5?frac(LANDING-(1-p)*.3):c      // przed lądowaniem nogi sięgają do fazy LANDING
  const sway=(1-fly)*(1-slow)
  // przysiad po lądowaniu: szybko w dół, potem wstaje z lekkim odbiciem
  const q=s.landed,press=q<.28?sin(q/.28*PI/2):cos((q-.28)/.72*PI/2)-.22*sin((q-.28)/.72*PI)
  const squash=press*(airborne?1-ease(0,.1,p):1)
  const rise=clamp(vy/9.7,-1,1)
  const float=airborne?ease(0,.7,-rise)*(1-ease(.78,1,p)):0
  const lean=clamp(vel/8,-1,1)

  // --- życie na postoju: rozglądanie, przechylanie głowy, grzebanie kopytem, skubnięcie ---
  if(home||over&&fin>=PARTY.loop){
   s.actTime+=dt
   if(s.actTime>=s.actFor){s.act=floor(chance()*6);s.actTime=0;s.actFor=1.6+chance()*2.2}
  }else if(dt)s.act=0
  const follow=1-exp(-dt*4),pawing=s.act===5&&s.actTime<1.4?1:0
  s.look+=((s.act===1?.6:s.act===2?-.6:0)-s.look)*follow
  s.tilt+=((s.act===3?.16:s.act===4?-.16:0)-s.tilt)*follow
  s.paw+=(pawing-s.paw)*(1-exp(-dt*7))
  s.graze+=((home&&s.act===4?1:0)-s.graze)*follow
  // oddech: po biegu szybszy i głębszy, potem się uspokaja
  if(mode==='run')s.effort=min(1,s.effort+dt/4);else if(dt)s.effort*=exp(-dt/5)
  s.breath+=dt*TAU*(.28+.6*s.effort)
  const puff=sin(s.breath)*calm,deep=.04+.025*s.effort
  // mruganie w nierównych odstępach, czasem podwójne
  if(dt){
   s.blink+=dt;s.nextBlink-=dt
   if(s.nextBlink<=0){s.blink=0;s.double=!s.double&&chance()<.22;s.nextBlink=s.double?.28:1.8+chance()*3.4}}
  const bl=s.blink,blink=bl<.06?bl/.06:bl<.1?1:bl<.19?1-(bl-.1)/.09:0

  // --- poza ---
  standing(pose)
  if(g>0){
   const scale=home||over?1:1/cos(clamp(rig.pony.rotation.y,-.5,.5))
   gallop(phase,scale,other)
   if(slow){trot(frac(at/TROT),1,pose);blend(other,pose,slow);standing(pose)}
   blend(pose,other,g)}
  if(fly>0){jumping(p,other);blend(pose,other,fly)}
  if(hopShape){
   standing(other)
   for(let i=0;i<4;i++){const j=BODY_N+i*4,front=LEGS[i].front;other[j]+=front?-.08:.1;other[j+1]+=front?.32:.14;other[j+2]=front?-1.1:.5;other[j+3]=-.7}
   blend(pose,other,hopShape)}
  if(rear>0){
   // klip wspięcia: przednie nogi i tułów z modelu, tylne kopyta zostają na miejscu
   fromClip(CLIPS.rear,clamp((fin-PARTY.rear[0])*1.75+.15,0,2.6)/2.6,false,other)
   for(let i=0;i<4;i++){
    const j=BODY_N+i*4
    if(LEGS[i].front){const wave=sin(fin*13+i*1.6);other[j]+=wave*.09;other[j+1]+=wave*.07;other[j+2]+=wave*.22}
    else{other[j]=LEGS[i].z;other[j+1]=LEGS[i].y;other[j+3]=0}}
   blend(pose,other,rear)}
  if(s.paw>.001){ // grzebanie prawym przednim kopytem
   const j=BODY_N+8,k=abs(sin(s.actTime*6.5))
   pose[j]+=(-.14-.16*k)*s.paw;pose[j+1]+=(.06+.22*k)*s.paw;pose[j+2]+=-1*k*s.paw;pose[j+3]+=-.6*s.paw}

  // --- tułów ---
  const up=pose[BODY.hips]
  const bob=puff*.004-squash*.16-brace*.07+(airborne?0:s.graze*-.01)
  // pochylenie w skoku i przy hamowaniu obraca konia wokół środka, nie wokół bioder
  const tip=brace*.1+launch*.04-squash*.02
  const pivotZ=rest.hips.z+rest.root.z,ry=pose[BODY.rootY]+bob+pivotZ*sin(tip),rz=pose[BODY.rootZ]
  const hips=up+tip,spine=pose[BODY.spine],chest=pose[BODY.chest]-tip*.15
  const roll=-lean*.12+s.tilt*.04
  R.root.position.set(0,rest.root.y+hop,rest.root.z)
  R.root.rotation.z=roll
  body.Hips.position.set(0,rest.hips.y+ry,rest.hips.z+rz);body.Hips.rotation.x=hips
  body.Spine.rotation.x=spine;body.Chest.rotation.x=chest
  R.breath.scale.set(1+puff*deep,1+puff*deep*.6,1)

  // --- szyja i głowa ---
  const shake=over?bump(2.5,3.15,fin,.15)*sin((fin-2.5)*19):0   // potrząśnięcie grzywą
  const nodding=over&&fin>=PARTY.loop?max(0,sin((fin-PARTY.loop)*TAU/PARTY.period*2))*.12:0
  const glance=s.look-turn*(1-joy*.4)*.35
  const droop=s.graze*.55
  R.neck1.rotation.set(pose[BODY.neck1]-squash*.22+launch*.1-g*.02-droop*.6-nodding*.5+brace*.12,glance*.22,0)
  R.neck2.rotation.set(pose[BODY.neck2]-squash*.06-droop*.5-nodding*.3,glance*.3,0)
  R.neck3.rotation.set(pose[BODY.neck3]-droop*.35,glance*.25,0)
  R.head.rotation.set(pose[BODY.head]+squash*.22+puff*.02+brace*.06-nodding+droop*.2-joy*(1-rear)*.06,
   glance*.25+shake*.16,s.tilt+shake*.2+lean*.05)
  R.jaw.rotation.x=pose[BODY.jaw]-rear*.14
  const closed=max(blink,rear*bump(2,2.4,fin,.1));eye(R.lids[0],closed);eye(R.lids[1],closed)

  // --- nogi ---
  const hipsY=rest.root.y+ry+rest.hips.y,hipsZ=rest.root.z+rz+rest.hips.z
  const spineY=hipsY+rest.spine.y*cos(hips)-rest.spine.z*sin(hips),spineZ=hipsZ+rest.spine.y*sin(hips)+rest.spine.z*cos(hips)
  const ps=hips+spine,chestY=spineY+rest.chest.y*cos(ps)-rest.chest.z*sin(ps),chestZ=spineZ+rest.chest.y*sin(ps)+rest.chest.z*cos(ps)
  for(let i=0;i<4;i++){
   const leg=LEGS[i],j=BODY_N+i*4,slope=pose[j+3]
   // wysokość w układzie konia bez podskoku; droga leży tam na -air-hop, kopyto nie schodzi niżej
   const height=max(pose[j+1],need(leg,slope)-air-hop)
   // dla cieni pod kopytami: gdzie jest podeszwa i jak wysoko nad drogą
   rig.feet[i*3]=leg.x;rig.feet[i*3+1]=pose[j]-.04;rig.feet[i*3+2]=height-need(leg,slope)+air+hop
   // cofnięcie przechyłu tułowia, żeby kopyta w skręcie zostały na drodze
   const target=(height-rest.root.y-leg.x*sin(roll))/cos(roll)+rest.root.y
   if(leg.front)solveLeg(leg,chestY,chestZ,ps+chest,target,pose[j],pose[j+2],slope)
   else solveLeg(leg,hipsY,hipsZ,hips,target,pose[j],pose[j+2],slope)}

  // --- sprężyny grzywy, ogona i uszu: pchają je zmiany prędkości i obroty konia ---
  const vert=(airborne?vy:0)+hopSpeed,speed=mode==='run'?9.6:over?9.6*max(0,1-fin/PARTY.stop):0
  const heading=rig.pony.rotation.y
  if(dt>0){
   if(!fresh){
    const jolt=clamp(vert-s.vert,-12,12),side=clamp(vel-s.vel,-8,8),push=clamp(speed-s.speed,-10,10)
    const spin=clamp(atan2(sin(heading-s.heading),cos(heading-s.heading)),-1.2,1.2)
    for(let i=0;i<TAIL_BONES;i++){
     tailUp.v[i]-=jolt*(.07+.022*i)+push*.09
     tailSide.v[i]-=side*(.035+.012*i);tailSide.x[i]-=spin*.14}
    for(let i=0;i<MANE_N;i++){
     const level=1+(i%MANE_LEVELS)*.4,own=1+floor(i/MANE_LEVELS)*.07
     maneOut.v[i]+=(-jolt*.18-side*.1+abs(spin)*2)*level*own
     maneBack.v[i]+=(jolt*.08-push*.13)*level*own}
    for(let i=0;i<2;i++)earFlop.v[i]+=jolt*.14
    // zarzucenie grzywą przy wspięciu
    if(over&&(s.fin<1.9&&fin>=1.9||s.fin<2.55&&fin>=2.55)){
     for(let i=0;i<MANE_N;i++){maneOut.v[i]+=i%3*2+4;maneBack.v[i]-=i%3+3}
     for(let i=0;i<TAIL_BONES;i++)tailSide.v[i]+=i&1?-1.6:1.6}}
   for(let e=0;e<2;e++){ // drgnięcia uszu
    s.twitch[e]-=dt
    if(s.twitch[e]<=0){earFlop.v[e]+=(chance()<.5?-1:1)*(3.5+chance()*3);s.twitch[e]=1.4+chance()*3.6}}
   const steps=min(64,ceil(dt*120)),h=dt/steps
   for(let n=0;n<steps;n++){
    for(let i=0;i<TAIL_BONES;i++){
     settle(tailUp,i,170-i*18,.3,-.32,.4,h)
     settle(tailSide,i,130-i*14,.3,-.22,.22,h)}
    for(let i=0;i<MANE_N;i++){
     const level=i%MANE_LEVELS,stiff=170-level*45-floor(i/MANE_LEVELS)*5
     settle(maneBack,i,stiff,.24,-.4,.3,h)
     settle(maneOut,i,stiff,.22,-.08,.45,h)}
    for(let e=0;e<2;e++)settle(earFlop,e,260,.22,-.5,.5,h)}
   s.vert=vert;s.vel=vel;s.speed=speed;s.heading=heading;s.fin=fin;s.mode=mode}

  // uszy dopiero po sprężynach: inaczej pauza pokazałaby o klatkę nowsze drgnięcie
  for(let e=0;e<2;e++){
   const side=e?-1:1
   R.ears[e].rotation.set(pose[BODY.ear]+squash*.35+earFlop.x[e]-launch*.2,0,side*(-.06*calm)+earFlop.x[e]*side*.45)}
  // --- ogon: w biegu uniesiony i niesiony z tyłu ---
  const move=max(g,airborne?1:0),rising=ease(0,.7,rise),pitch=up+tip
  let parent=0
  for(let i=0;i<TAIL_BONES;i++){
   let angle=lerp(tailBind[i],tailRun[i],move)
   angle=lerp(angle,tailRise[i],fly*rising);angle=lerp(angle,tailFall[i],float)
   angle=lerp(angle,tailJoy[i],joy);angle=lerp(angle,tailRear[i],rear)
   angle+=move*.1*sin(TAU*phase-i*.8)*sway-squash*(i?.12:.05)+brace*(i?.2:.06)+tailUp.x[i]+puff*.01
   angle=clamp(angle,LOW[i],HIGH[i])
   const bend=tailBind[i]-angle-(i?0:pitch) // obrót świata odcinka wokół osi x
   R.tail[i].rotation.set(bend-parent,move*.05*sin(TAU*phase-i*.7)*sway-lean*.02+tailSide.x[i]+
    (joy*(1-rear)*.09+calm*(1-joy)*.015)*sin(s.clock*(joy?4.5:1.3)-i*.6),0)
   parent=bend}
  // --- grzywa: opada po lewej stronie; w biegu wiatr unosi ją i zgarnia do tyłu ---
  for(let i=0;i<MANE_N;i++){
   const level=i%MANE_LEVELS,k=floor(i/MANE_LEVELS),wave=sin(TAU*phase-k*.7-level*.9)*sway
   const flow=max(move,rear*.5),breeze=sin(s.clock*1.7-k*.6-level)*.02*calm
   // dodatnie „out” i „back” odchylają pasmo od szyi i do tyłu
   const back=clamp(flow*(.13+level*.09)+wave*.07*g+float*.08-squash*.09-maneBack.x[i],-.2,.75)
   const out=clamp(flow*(.09+level*.07)+wave*.05*g+float*(.12+level*.06)+maneOut.x[i]+breeze,-.06,.7)
   R.mane[i].rotation.set(-back,0,-out)}
 }
}
