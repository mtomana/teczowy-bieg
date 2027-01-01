'use strict'
const $=id=>document.getElementById(id),T=THREE,pi=Math.PI,{sin,cos,abs,min,max}=Math
let renderer
let liteParts=[]
try{renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true,powerPreference:'high-performance'})}catch(err){console.warn('Tryb uproszczony');renderer=lite($('world'),T)}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.08,170)
scene.fog=new T.Fog(0xc3ebff,30,87)
scene.add(new T.HemisphereLight(0xfffaff,0xffddb5,1.96))
const light=new T.DirectionalLight(0xfff2d6,2.1);light.position.set(-6,10,5);scene.add(light)
const group=(parent,x=0,y=0,z=0)=>{let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
const mats=new Map(),sphere=new T.SphereGeometry(1,14,10),bush=new T.SphereGeometry(1,9,7),cone=new T.ConeGeometry(1,1,16),cyl=new T.CylinderGeometry(.8,1,1,10),cube=new T.BoxGeometry()
function material(col){if(!mats.has(col))mats.set(col,new T.MeshStandardMaterial({color:col,roughness:.82}));return mats.get(col)}
function obj(p,geo,col,x,y,z,w,h,d){
 const m=new T.Mesh(geo,col.isMaterial?col:material(col));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m}
function ball(p,col,...v){return obj(p,sphere,col,...v)}
function tuft(p,col,...v){return obj(p,bush,col,...v)}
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
const pick=a=>a[Math.floor(rnd()*a.length)]
const pony=group(scene),body=group(pony),legs=[],tail=group(body,0,1.04,.67)
const white=0xfff8ef,pink=0xff70bc,berry=0x9a47d4,lilac=0xc886ff,honey=0xffbc2c
ball(body,white,0,1,0,.49,.5,.81)
ball(body,white,0,1.43,-.52,.38,.72,.38).rotation.x=-.25
ball(body,white,0,1.94,-.77,.53,.55,.55)
ball(body,0xffded8,0,1.79,-1.2,.405,.285,.35)
for(let s of [-1,1]){
 ball(body,0x542644,s*.437,2,-1,.081,.14,.105)
 ball(body,white,s*.491,2.055,-1.02,.04,.05,.04)
 ball(body,0xba7182,s*.18,1.84,-1.51,.035,.038,.03)
 ball(body,white,s*.337,2.34,-.635,.146,.292,.11).rotation.z=-s*.32
 ball(body,0xffb5c8,s*.34,2.37,-.705,.091,.2,.05).rotation.z=-s*.32
 for(let f of [-1,1]){
 let l=group(pony,s*.267,.91,f*.46);legs.push(l)
 ball(l,white,0,-.335,0,.163,.464,.167);obj(l,cyl,honey,0,-.79,0,.171,.22,.174)
 }}
obj(body,cone,honey,0,2.675,-.99,.141,.71,.141).rotation.x=-.29
for(let j=0;j<3;j++)obj(body,cyl,0xffea81,0,2.47+j*.149,-.93-.045*j,.13-j*.027,.049,.13-j*.027).rotation.x=-.29
ball(body,0x25cabb,0,1.401,-.53,.47,.16,.47)
for(let i=0;i<2;i++)ball(body,0x0fb0b4,.4+i*.09,1.26,.04-i*.21,.119,.072,.46).rotation.x=.33
function strand(p,col,points,r){
 let line=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
 obj(p,new T.TubeGeometry(line,18,r,9,false),col,0,0,0,1,1,1)
 for(let q of [points.at(-1),points[0]])ball(p,col,...q,r,r,r)}
for(let i=0;i<3;i++){
 let x=(i-1)*.142,col=[berry,pink,lilac][i]
 strand(body,col,[[x,2.35,-1.06],[x+.038,2.43,-.74],[x-.03,2.36,-.43],[x-.105,2.09,-.228],[x+.018,1.78,-.13],[x+.11,1.55,-.03],[x+.1,1.49,.18]],.127)
 strand(tail,col,[[x,0,0],[x-.058,.07,.29],[x-.128,-.08,.54],[x+.02,-.41,.84],[x+.14,-.47,1.1],[x+.225,-.36,1.23]],.121)}
if(renderer.lite){
 for(const g of [body,tail])for(let q of g.children){
  if(!q.isMesh)continue
  let col='#'+q.material.color.getHexString()
  if(q.geometry.type==='TubeGeometry'){
   for(let point of q.geometry.parameters.path.getPoints(20))liteParts.push({group:g,center:point,r:[.133,.133],col,a:0})
  }else liteParts.push({group:g,center:q.position,r:[Math.max(q.scale.x,q.scale.z*.84),q.geometry===cone?.39:q.scale.y],col,a:q.rotation.z})
 }
}
merge(tail);merge(body)
const shadowMat=new T.MeshBasicMaterial({color:0x714029,transparent:true,opacity:.23,depthWrite:false})
const shadow=ball(scene,shadowMat,0,.027,0,.66,.009,1.03)
function path(d){return 2.85*sin(d*.057)+1.2*sin(d*.112)}
function yaw(d){return Math.atan((path(d+1)-path(d-1))*.5)}
if(!renderer.lite){
let field=group(scene)
obj(field,cube,0x9cdf62,0,-.27,0,140,.52,1360)
for(let d=-15;d<=640;d+=2){
 if(d%40===1){merge(field);field=group(scene)}
 let ang=yaw(d+1),len=2/Math.cos(ang)+.27
 obj(field,cube,0xffcf8a,path(d+1),-.052,-d-1,8.1,.12,len).rotation.y=-ang
 for(let s of [-1,1]){
 let x=path(d)+s*(4.1+rnd()*.8)
 tuft(field,pick([0x79c953,0xafd950,0xb7e454]),x,.08,-d,.38,.2,.42)
 if(rnd()<.6){
 let xx=x+.2*s
 for(let j=0;j<4;j++)tuft(field,0xfffbee,xx+.099*cos(j*pi/2),.34+.099*sin(j*pi/2),-d,.092,.093,.074)
 tuft(field,0xffb02c,xx,.34,-d+.045,.089,.088,.09)}
 if(rnd()<.3)tuft(field,0xf5b978,x-s*1.1,.012,-d,.21,.012,.095)
 }}
merge(field)
function tree(g,x,z,k){
 obj(g,cyl,0x995137,x,1.3*k,z,.36*k,k*2.7,.35*k)
 let col=pick([0x4cb97b,0x76ce52,0x37b984,0xff9ec2,0x89ca45])
 for(let [i,j,r] of [[0,3.8,1.65],[-1,2.97,1.28],[1,3.1,1.24],[0,2.9,1.43]])tuft(g,col,x+i*k,j*k,z+(i===0?.37:0),r*k,r*k,r*k)
 tuft(g,0x78bd53,x,.01,z,2.45*k,.034,k*1.76)
 for(let i=0;i<4;i++)tuft(g,0xff6573,x+sin(i*4)*1.3*k,(2.75+rnd()*1.34)*k,z+k*1.49,.18*k,.19*k,.18*k)
}
for(let t=0;t<640;t+=40){
 let grove=group(scene)
 for(let side of [-1,1]){
 for(let j=0;j<5;j++){
 let d=t+j*8+rnd()*3,x=path(d)+side*(7+rnd()*3)
 if(j!==2)tree(grove,x,-d,.75+rnd()*.49)
 else {
 obj(grove,cyl,0xffedcd,x,1.65,-d,1.46,3.3,1.46)
 obj(grove,cone,0xf3665f,x,4.14,-d,1.89,2.16,1.89)
 obj(grove,cube,0x83484a,x,.94,-d+1.25,1.02,1.88,.18)
 for(let q=0;q<5;q++)tuft(grove,white,x+cos(q*1.26)*1.3,3.92,-d+sin(q*1.26)*1.3,.24,.14,.24)
 }
 tuft(grove,pick([0x4dbd82,0x7fce63]),path(d)+side*5.96,.14,-d+2,1.35,.86,1.58)
 tuft(grove,pick([0x67cda2,0x79d4a0,0x89cebb]),side*(22+rnd()*10),-.7,-d,11,4+rnd()*8,11)
 }}
 merge(grove)
}
}
const backdrop=group(scene)
if(!renderer.lite)for(let q=0;q<24;q++){
 let x=rnd()*110-55,y=8+rnd()*15,z=-33-rnd()*23
 for(let j=0;j<3;j++)tuft(backdrop,0xfffffd,x+j*2,y+(j===1?.79:0),z,2.69,j===1?2:1.2,1.4)}
if(!renderer.lite)merge(backdrop)
const rainbowCols=[0xff6185,0xff9a32,0xffdb39,0x5cdb89,0x4fc4ff,0xa676ff]
if(!renderer.lite)for(let z=29;z<=610;z+=78){
 let arch=group(scene)
 rainbowCols.forEach((col,i)=>obj(arch,new T.TorusGeometry(8.42-i*.4,.233,9,52,pi),col,path(z),0,-z,1,1,1))
 for(let s of [-1,1])for(let i=0;i<5;i++)tuft(arch,white,path(z)+s*(5.65+i*.83),i===2?1.26:.48,-z+.6,1.17,1.24,1.31)
 merge(arch)}
const shape=new T.Shape()
for(let i=0;i<10;i++){
 let r=i%2?.31:.57;shape[i?'lineTo':'moveTo'](sin(i*pi/5)*r,cos(i*pi/5)*r)}
shape.closePath()
const starGeo=new T.ExtrudeGeometry(shape,{depth:.13,bevelThickness:.062,bevelSize:.069,bevelSegments:3})
const gold=new T.MeshStandardMaterial({color:0xffc406,emissive:0xff8c00,emissiveIntensity:.39,metalness:.18,roughness:.36})
const blue=new T.MeshStandardMaterial({color:0xff6288,emissive:0xff1746,emissiveIntensity:.34})
const collectibles=[]
function newTrail(){
 const lanes=[0,-2.62,0,2.62,0,2.62,0,-2.62]
 for(let i=0;i<96;i++){
 let d=6+6*i,lane=lanes[Math.floor(i/3)%8],up=i%6===5
 if(i>=24)lane=lanes[(Math.floor(i/3)+4)%8]
 let g=group(scene,path(d)+lane,up?2.74:1.04,-d)
 obj(g,starGeo,up?blue:gold,0,0,0,1,1,1)
 ball(g,0xfffcdd,-.114,.122,.203,.083,.086,.029)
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
let mode='home',clock=60,score=0,dist=0,lane=0,vel=0,air=0,vy=0,t=0,phase=0,record=0,again=0,combo=0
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
function resize(){
 let w=innerWidth,h=innerHeight;vertical=h>w
 renderer.setPixelRatio(min(devicePixelRatio,Math.sqrt(1500000/w/h),2))
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=vertical?72:54;camera.updateProjectionMatrix()
 $('full').hidden=!document.fullscreenEnabled||vertical&&mode==='run'
 console.info('Widok',w,h,vertical?'pion':'poziom','dotyk',touchMode)}
function ui(){
 let playing=mode==='run',home=mode==='home',end=mode==='end'
 $('hud').hidden=!playing;$('menu').hidden=playing;$('stop').hidden=!playing
 $('logo').hidden=!home;$('card').hidden=home||playing
 $('action').textContent=home?'Graj':end?'Jeszcze raz':'Wznów'
 $('heading').textContent=end?'Brawo!':'Pauza'
 $('stats').textContent='Wynik: '+score+'   •   '+(end?'Rekord: '+record:'Pozostało '+Math.ceil(clock)+' s')
 $('touch').hidden=!playing||!touchMode
 $('full').hidden=!document.fullscreenEnabled||vertical&&playing
 $('help').innerHTML='<strong>60 s · Złote +1 · Różowe +3</strong><br>'+(touchMode?'Drążek na boki · Skok po różowe':pad?'Lewa gałka · A — skok i start · Menu — pauza':'← → lub A D · Spacja — skok i start · Pad — A')
 if(!playing){keys={};resetStick();$('msg').textContent=''}
}
function begin(){
 unlock()
 if(mode==='end'&&t<again)return
 if(mode==='run'){
 if(air<.01&&vy<=0){vy=9.7;fx(313,.24)}
 return}
 if(mode!=='pause'){
 clock=60;score=dist=lane=air=vy=vel=combo=0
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
 lane=max(-3.64,min(3.64,lane+vel*dt));dist+=9.6*dt;phase+=dt*13
 vy-=23*dt;air+=vy*dt;if(air<=0)air=vy=0
 clock-=dt
 for(let s of collectibles){
 if(s.got||abs(s.d-dist)>.96||abs(s.lane-lane)>1.12||s.up&&air<.69)continue
 s.got=true;score+=s.up?3:1;glitter(s.g.position);fx(s.up?936:724)
 if(s.up){$('msg').textContent='+3';combo=t+.55}}
 if(t>combo)$('msg').textContent=''
 if(clock<=0){clock=0;mode='end';again=t+.5;record=max(record,score);try{localStorage.galopBest=record}catch{}fx(414,.47);ui()}
}
function render(dt){
 const home=mode==='home',run=mode==='run',x=path(dist)+lane
 pony.position.set(x,air,-dist);pony.rotation.y=home?-2.34+sin(t*.72)*.08:-yaw(dist)-vel*.046
 shadow.position.set(x,.023,-dist);shadow.scale.x=.69-air*.09
 body.position.y=run?.055*sin(phase*2):.035*sin(t*3)
 body.rotation.x=air>0?vy*.019:sin(phase)*.034
 legs.forEach((l,i)=>{l.rotation.x=air?(i%2?.4:-.51):sin(phase+(i===0||i===3?0:pi))*.64})
 tail.rotation.x=-.13+sin(phase+2*t)*.139;tail.rotation.y=.23*sin(t*4)
 for(let s of collectibles){
 let near=s.d-dist
 s.g.visible=s.sh.visible=!s.got&&near>-1.2&&near<69
 if(s.g.visible){s.g.rotation.y=.41*sin(3*t+s.d);s.g.position.y=(s.up?2.74:1.04)+sin(t*3+s.d)*.115}}
 for(let m of sparks)if(m.visible){
 let u=m.userData;u.t-=dt;m.visible=u.t>0;m.position.x+=u.x*dt;m.position.y+=u.y*dt;u.y-=11*dt;m.position.z+=u.z*dt;m.scale.setScalar(max(0,u.t*.19))}
 backdrop.position.z=-dist
 let back=home?(vertical?7.3:7.45):(vertical?9.3:8.6)
 let cx=path(dist-back)+lane*(vertical?.68:.88)
 camera.position.set(cx,home?2.85:(vertical?6.6:5.95)+air*.2,-dist+back)
 camera.lookAt(path(dist+4)+lane*.62,home?(vertical?1.26:.9):1.26+air*.12,-dist-4)
 $('points').textContent=score;$('seconds').textContent=clock>59?'1:00':'0:'+String(Math.ceil(clock)).padStart(2,'0')
 renderer.render(scene,camera)
}
let last=0
function frame(now){
 let dt=last?min(.5,(now-last)/1000):0;last=now;t+=dt;poll()
 let rest=dt;while(rest>0&&mode==='run'){let d=min(rest,1/90);step(d);rest-=d}
 render(mode==='pause'?0:dt);requestAnimationFrame(frame)}
resize();ui();requestAnimationFrame(frame)
