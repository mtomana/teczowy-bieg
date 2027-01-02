'use strict'
const $=id=>document.getElementById(id),T=THREE,pi=Math.PI,{sin,cos,abs,min,max}=Math
let renderer
try{renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true,powerPreference:'high-performance'})}catch(err){console.warn('Tryb uproszczony');renderer=lite($('world'),T)}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.08,170)
scene.fog=new T.Fog(SKY.haze,42,85) // barwę zależną od kierunku liczy shader (world.js)
// niskie słońce świeci z przodu, więc widoczne boki oświetla niebo: jego kopuła jest pochylona ku kamerze
const dome=new T.HemisphereLight(SKY.skylight,SKY.bounce,SKY.skyPower);dome.position.set(.15,.8,.6);scene.add(dome)
const light=new T.DirectionalLight(SKY.sunlight,SKY.sunPower);light.position.set(...SUN);scene.add(light)
const group=(parent,x=0,y=0,z=0)=>{let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
const mats=new Map(),sphere=new T.SphereGeometry(1,14,10)
// wykończenia (szorstkość, metaliczność, odbicia) są w materials.js
const pbr=({roughness,metalness},rest)=>new T.MeshStandardMaterial({...rest,roughness,metalness})
function material(col){if(!mats.has(col))mats.set(col,pbr(MATERIALS.other,{color:col}));return mats.get(col)}
function obj(p,geo,col,x,y,z,w,h,d){
 const m=new T.Mesh(geo,col.isMaterial?col:material(col));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m}
function ball(p,col,...v){return obj(p,sphere,col,...v)}
function merge(g){
 g.updateMatrixWorld(true)
 const pos=[],norm=[],colors=[],indices=[],v=new T.Vector3(),n=new T.Matrix3()
 for(const m of [...g.children]){
 if(!m.isMesh)continue
 let a=m.geometry.attributes,base=pos.length/3,idx=m.geometry.index,col=m.material.color
 n.getNormalMatrix(m.matrix)
 for(let i=0;i<a.position.count;i++){
 v.fromBufferAttribute(a.position,i).applyMatrix4(m.matrix);pos.push(v.x,v.y,v.z)
 v.fromBufferAttribute(a.normal,i).applyNormalMatrix(n);norm.push(v.x,v.y,v.z)
 colors.push(col.r,col.g,col.b)}
 if(idx)for(const i of idx.array)indices.push(i+base)
 else for(let i=0;i<a.position.count;i++)indices.push(base+i)
 g.remove(m)}
 let geo=new T.BufferGeometry();for(let [k,a] of [['position',pos],['normal',norm],['color',colors]])geo.setAttribute(k,new T.Float32BufferAttribute(a,3))
 geo.setIndex(indices);g.add(new T.Mesh(geo,paint))
}
const paint=new T.MeshLambertMaterial({vertexColors:true})
let seed=768
function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
const pony=group(scene)
const white=0xfff8ef
const horse=unicornModel(pony,renderer.lite),animatePony=ponyAnimator(horse)
const shadowMat=new T.MeshBasicMaterial({color:0x714029,transparent:true,opacity:.23,depthWrite:false})
// pod koniem: krążek 0 pod tułowiem (pokazuje wysokość skoku), 1–4 pod kopytami; jedna siatka
const contact=contactShadows(5,0x5a3258);scene.add(contact.mesh)
function path(d){return 2.85*sin(d*.057)+1.2*sin(d*.112)}
function yaw(d){return Math.atan((path(d+1)-path(d-1))*.5)}
// mapy normalnych w tablicy faktur wymagają WebGL 2
const world=renderer.lite?null:buildWorld(scene,paintTextures(),renderer.capabilities?.isWebGL2!==false)
const rainbowCols=[0xff6185,0xff9a32,0xffdb39,0x5cdb89,0x4fc4ff,0xa676ff]
// przy mecie tęczę zastępuje brama, żeby nie zasłaniała zamku
if(!renderer.lite){
 const puffs=[]
 for(let z=29;z<FINISH-30;z+=78){
  let arch=group(scene)
  rainbowCols.forEach((col,i)=>obj(arch,new T.TorusGeometry(8.42-i*.4,.233,9,52,pi),col,path(z),0,-z,1,1,1))
  merge(arch)
  for(const s of [-1,1])puffs.push([path(z)+s*7.3,.95,-z+.7,6,2.9,s>0],[path(z)+s*6,.35,-z+1.1,3.6,1.7,s<0])}
 world.clouds(puffs)}
const starGeo=starGeometry()
// błyszczące gwiazdki: odbijają niebo i słońce, a świecenie własne pilnuje, żeby były dobrze widoczne
const gold=shiny(pbr(MATERIALS.stars.gold,{color:0xffc406,emissive:0xff8c00,emissiveIntensity:.42}),MATERIALS.stars.gold.reflect)
const blue=shiny(pbr(MATERIALS.stars.pink,{color:0xff6288,emissive:0xff1746,emissiveIntensity:.36}),MATERIALS.stars.pink.reflect)
mats.set(0xfffcdd,pbr(MATERIALS.stars.dot,{color:0xfffcdd}))
const collectibles=[]
function newTrail(){
 const lanes=[0,-2.62,0,2.62,0,2.62,0,-2.62]
 for(let i=0;i<96&&6+6*i<FINISH;i++){
 let d=6+6*i,lane=lanes[Math.floor(i/3)%8],up=i%6===5
 if(i>=24)lane=lanes[(Math.floor(i/3)+4)%8]
 let g=group(scene,path(d)+lane,up?2.74:1.04,-d)
 obj(g,starGeo,up?blue:gold,0,0,0,1,1,1)
 ball(g,0xfffcdd,-.114,.122,.15,.07,.074,.028)
 let sh=ball(scene,shadowMat,g.position.x,.032,-d,.49,.01,.32)
 collectibles.push({d,lane,up,g,sh,got:false})}}
newTrail()
const sparks=Array.from({length:28},()=>{let m=ball(scene,new T.MeshBasicMaterial({color:0xffef79}),0,0,0,.085,.085,.085);m.visible=false;return m})
let burst=0
function glitter(p){
 for(let i=0;i<13;i++){
 let m=sparks[burst++%sparks.length];m.position.copy(p);m.visible=true
 m.userData={x:sin(i*2.4)*3.3,y:rnd()*5+1,z:cos(i*2.4)*3.3,t:.54}
 }}
let mode='home',score=0,dist=0,lane=0,vel=0,air=0,vy=0,t=0,record=0,again=0,combo=0,coast=0
const COAST=9.6*PARTY.stop/2 // droga hamowania za metą
let fin=0,hang=0,fall=0 // sekundy od mety; wysokość i prędkość dokańczanego skoku (tylko wygląd)
let keys={},joy=0,finger=null,device='',touchMode=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
if(innerWidth<540&&innerHeight>innerWidth)touchMode=true;let muted=false,audio,vertical=false,pad=null,oldA=false,oldPause=false,analog=0
try{record=Number(localStorage.galopBest)||0}catch{}
function unlock(){try{audio??=new AudioContext();if(audio.state!=='running')audio.resume().catch(()=>{})}catch{}}
function fx(f,d=.17){
 if(!audio||muted||audio.state!=='running')return
 let o=audio.createOscillator(),v=audio.createGain(),now=audio.currentTime
 o.type='sine';o.connect(v);v.connect(audio.destination)
 o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*1.52,now+d)
 v.gain.value=.087;v.gain.exponentialRampToValueAtTime(.0001,now+d);o.start();o.stop(now+d)}
// jakość: 'low' dla słabszych telefonów. Tylko wygląd, nigdy rozgrywka. ?quality=low|high wymusza poziom.
const forced=/[?&]quality=(low|high)\b/.exec(globalThis.location?.search||'')?.[1]
var quality='high'
let sampled=0,sampleTime=0,warmup=.6
function setQuality(value){
 quality=value;world?.setQuality(value);horse.setQuality(value)
 scene.fog.near=value==='low'?35:42;scene.fog.far=value==='low'?66:85
 resize()
 console.info('Jakość',value)}
// pomiar przez pierwsze sekundy biegu; obniżenie jest jednorazowe
function measure(dt){
 if(forced||quality==='low'||sampleTime>=3||mode!=='run'||dt<=0||dt>=.5)return
 if(warmup>0){warmup-=dt;return}
 sampled++;sampleTime+=dt
 if(sampleTime>=3&&sampled/sampleTime<45)setQuality('low')}
function resize(){
 let w=innerWidth,h=innerHeight;vertical=h>w
 renderer.setPixelRatio(quality==='low'?min(devicePixelRatio,Math.sqrt(750000/w/h),1.5):min(devicePixelRatio,Math.sqrt(1500000/w/h),2))
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=vertical?72:54;camera.updateProjectionMatrix()
 $('full').hidden=!document.fullscreenEnabled||vertical&&mode==='run'
 if(mode==='end')ui()
 console.info('Widok',w,h,vertical?'pion':'poziom','dotyk',touchMode)}
function ui(){
 let playing=mode==='run',home=mode==='home',end=mode==='end'
 $('hud').hidden=!playing;$('menu').hidden=playing;$('stop').hidden=!playing
 $('logo').hidden=!home;$('card').hidden=home||playing
 $('action').textContent=home?'Graj':end?'Jeszcze raz':'Wznów'
 $('heading').textContent=end?'Brawo! Zamek!':'Pauza'
 $('go').hidden=end&&t<again // „Jeszcze raz” pojawia się dopiero, gdy działa
 $('stats').textContent='Wynik: '+score+'   •   '+(end?'Rekord: '+record:'Do zamku: '+Math.ceil(FINISH-dist)+' m')
 $('card').className=end?'end':'' // na mecie karta nie zasłania zamku ani jednorożca
 $('touch').hidden=!playing||!touchMode
 $('full').hidden=!document.fullscreenEnabled||vertical&&playing
 $('help').hidden=end // na mecie miejsce jest dla zamku i jednorożca
 $('help').innerHTML='<strong>Do zamku! · Złote +1 · Różowe +3</strong><br>'+(touchMode?'Drążek na boki · Skok po różowe':pad?'Lewa gałka · A — skok i start · Menu — pauza':'← → lub A D · Spacja — skok i start · Pad — A')
 if(!playing){keys={};resetStick();$('msg').textContent=''}
}
function begin(){
 unlock()
 if(mode==='end'&&t<again)return
 if(mode==='run'){
 if(air<.01&&vy<=0){vy=9.7;fx(313,.24)}
 return}
 if(mode!=='pause'){
 score=dist=lane=air=vy=vel=combo=coast=fin=hang=fall=0
 for(let s of collectibles)s.got=false
 for(let s of sparks)s.visible=false
 console.info('Start rundy 3D')}
 mode='run';ui();fx(502)}
function pause(){if(mode==='run'){mode='pause';ui()}else if(mode==='pause')begin()}
function resetStick(){joy=0;finger=null;$('knob').style.transform='none'}
function stick(e){
 if(finger!==e.pointerId)return
 const r=$('stick').getBoundingClientRect(),width=r.width*.31
 joy=max(-1,min(1,(e.clientX-r.left-r.width/2)/width))
 $('knob').style.transform='translateX('+joy*width+'px)'}
$('stick').onpointerdown=e=>{if(finger!==null)return;finger=e.pointerId;$('stick').setPointerCapture(finger);stick(e)}
$('stick').onpointermove=stick
$('stick').onlostpointercapture=$('stick').onpointerup=$('stick').onpointercancel=e=>{if(finger===e.pointerId)resetStick()}
$('jump').onpointerdown=e=>{e.preventDefault();begin()}
$('go').onclick=begin;$('stop').onclick=pause
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})
const waves=$('waves').getAttribute('d')
$('sound').onclick=()=>{unlock();muted=!muted;$('waves').setAttribute('d',muted?'M16 9l6 6m-6 0 6-6':waves);fx(723)}
onpointerdown=e=>{unlock();if(e.pointerType==='touch'&&!touchMode){touchMode=true;ui()}}
oncontextmenu=e=>e.preventDefault()
onkeydown=e=>{
 let k=e.code;keys[k]=true
 if(['Space','Enter','ArrowLeft','ArrowRight','ArrowUp'].includes(k))e.preventDefault()
 if(e.repeat)return
 if(['Space','Enter','ArrowUp','KeyW'].includes(k))begin()
 if(k==='KeyP'||k==='Escape')pause()
 if(k==='KeyF')$('full').click()
 if(k==='KeyM')$('sound').click()}
onkeyup=e=>keys[e.code]=false
onblur=()=>{if(mode==='run')pause()}
document.onvisibilitychange=()=>{if(document.hidden)onblur()}
onresize=resize
function poll(){
 let p
 try{p=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{}
 if((p?.id||'')!==device){
 if(device&&mode==='run')pause()
 device=p?.id||'';console.info('Pad',device||'odłączony');pad=p;ui()}
 pad=p;analog=0
 let b=i=>!!p?.buttons[i]?.pressed,a=b(0),menu=b(9)
 let x=p?.axes[0]||0;analog=+b(15)-b(14)||(abs(x)>.16?x:0)
 if(a&&!oldA)begin()
 if(menu&&!oldPause)pause()
 oldA=a;oldPause=menu}
function step(dt){
 let axis=joy||analog||Number(keys.ArrowRight||keys.KeyD||false)-Number(keys.ArrowLeft||keys.KeyA||false)
 vel+=(axis*8-vel)*(1-Math.exp(-dt*17))
 lane=max(-3.64,min(3.64,lane+vel*dt));dist+=9.6*dt
 vy-=23*dt;air+=vy*dt;if(air<=0)air=vy=0
 for(let s of collectibles){
 if(s.got||abs(s.d-dist)>.96||abs(s.lane-lane)>1.12||s.up&&air<.69)continue
 s.got=true;score+=s.up?3:1;glitter(s.g.position);fx(s.up?936:724)
 if(s.up){$('msg').textContent='+3';combo=t+.55}}
 if(t>combo)$('msg').textContent=''
 if(dist>=FINISH){ // meta: hamowanie, obrót do gracza i świętowanie; restart dopiero po 3 s
 dist=FINISH;hang=air;fall=vy;air=vy=vel=0;mode='end';fin=0;again=t+3;record=max(record,score);try{localStorage.galopBest=record}catch{}fx(414,.47);ui()}
}
function render(dt){
 const home=mode==='home',end=mode==='end'
 if(end){
  fin+=dt
  const u=min(fin,PARTY.stop);coast=9.6*u*(1-u/(2*PARTY.stop))
  if(hang>0){fall-=23*dt;hang=max(0,hang+fall*dt);if(!hang)fall=0}else fall=0
  if($('go').hidden&&t>=again)$('go').hidden=false}
 const at=dist+coast,x=path(at)+lane,high=end?hang:air
 // w menu i na mecie koń stoi do gracza skosem, lewym bokiem: po tej stronie opada grzywa
 const turned=end?ease(PARTY.turn[0],PARTY.turn[1],fin):0
 pony.position.set(x,high,-at)
 pony.rotation.y=home?2.28+sin(t*.72)*.08:(-yaw(at)-vel*.046)*(1-turned)+(pi-.72)*turned
 animatePony(dt,mode,at,high,end?fall:vy,vel,fin)
 shadows(x,-at,high)
 for(let s of collectibles){
 let near=s.d-at
 s.g.visible=s.sh.visible=!s.got&&near>-1.2&&near<69
 if(s.g.visible){s.g.rotation.y=.41*sin(3*t+s.d);s.g.position.y=(s.up?2.74:1.04)+sin(t*3+s.d)*.115}}
 for(let m of sparks)if(m.visible){
 let u=m.userData;u.t-=dt;m.visible=u.t>0;m.position.x+=u.x*dt;m.position.y+=u.y*dt;u.y-=11*dt;m.position.z+=u.z*dt;m.scale.setScalar(max(0,u.t*.19))}
 // na niskim ekranie przycisk zasłaniałby w menu nogi konia: kadr się oddala i patrzy niżej
 const low=home&&innerHeight<700
 let back=home?(low?8.6:vertical?7.3:7.45):(vertical?8.6:7.9)
 let cx=path(at-back)+lane*(vertical?.68:.88),cy=home?2.85:(vertical?6.6:5.95)+air*.2
 let lx=path(at+4)+lane*.62,ly=home?(low?.25:vertical?1.26:.9):1.26+air*.12,lz=-at-4
 let cz=-at+back
 if(end){ // kamera zjeżdża nisko i blisko; za jednorożcem widać zamek
  const k=ease(PARTY.camera[0],PARTY.camera[1],fin),mix=(a,b)=>a+(b-a)*k,eyeLevel=vertical?2.4:1.85
  cx=mix(cx,x-.2);cy=mix(cy,eyeLevel);cz=mix(cz,-at+(vertical?5.9:5.6))
  lx=mix(lx,x-.2);ly=mix(ly,vertical?eyeLevel:eyeLevel-.45);lz=mix(lz,-at-2)}
 camera.position.set(cx,cy,cz)
 camera.lookAt(lx,ly,lz)
 $('points').textContent=score
 world?.update(at,dt,camera)
 renderer.render(scene,camera)
}
// cień pod tułowiem zwęża się i wyraźnieje w skoku; pod kopytem jest mały i ciemny, gdy stoi,
// a rozmywa się i znika, gdy kopyto się unosi
function shadows(x,z,high){
 const turn=pony.rotation.y,c=cos(turn),s=sin(turn),{body,hoof}=SHADE.unicorn
 contact.set(0,x,z,(.5-high*.07)*1.45,1.42,turn,body+.06*ease(0,.5,high))
 for(let i=0;i<4;i++){
  const lx=horse.feet[i*3],lz=horse.feet[i*3+1],lift=max(0,horse.feet[i*3+2]),r=.17+.2*min(lift,.6)
  contact.set(i+1,x+c*lx+s*lz,z-s*lx+c*lz,r,r*1.15,turn,hoof*(1-ease(.01,.42,lift)))}
 contact.update()
}
let last=0
function frame(now){
 let dt=last?min(.5,(now-last)/1000):0;last=now;t+=dt;measure(dt);poll()
 let rest=dt;while(rest>0&&mode==='run'){let d=min(rest,1/90);step(d);rest-=d}
 render(mode==='pause'?0:dt);requestAnimationFrame(frame)}
if(forced)setQuality(forced);else resize()
ui();requestAnimationFrame(frame)
