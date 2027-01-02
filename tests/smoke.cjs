const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const THREE = require('../dist/three.min.js')
const nodes = {}, pads = [], stub = () => {}
class MockRenderer {
  setPixelRatio() {}
  setSize() {}
  render(scene, camera) {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    scene.traverse(o => {
      if (!o.isMesh) return
      assert(o.matrixWorld.elements.every(Number.isFinite))
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
      assert(Number.isFinite(o.geometry.boundingSphere.radius))
    })
  }
}
const env = {
  THREE: {...THREE, WebGLRenderer: MockRenderer},
  localStorage: {}, requestAnimationFrame: stub,
  innerWidth: 390, innerHeight: 844, devicePixelRatio: 3,
  matchMedia: () => ({matches:true}),
  navigator: {getGamepads: () => pads, maxTouchPoints: 5},
  document: {getElementById: id => nodes[id] ??= {
    style:{}, getAttribute:stub, setPointerCapture:stub,
    getBoundingClientRect: () => ({left:0, width:140})
  }},
  console, assert, pads, atob
}
const read = file => fs.readFileSync(path.join(__dirname,'../dist',file),'utf8')
const game = read('game.js')
vm.createContext(env)
vm.runInContext(read('horse-data.js'), env)
vm.runInContext(read('unicorn.js'), env)
vm.runInContext(read('animation.js'), env)
vm.runInContext(read('world.js'), env)
vm.runInContext(game + `
console.log('[1/5] Model 3D i widok pionowy')
render(0)
assert(vertical)
begin()
assert(!$('touch').hidden)
console.log('[2/5] Równoczesny skręt i skok')
$('stick').onpointerdown({pointerId:1,clientX:130})
$('jump').onpointerdown({preventDefault:()=>{}})
step(.01)
assert(air>0 && lane>0)
resetStick()
pause()
console.log('[3/5] Zmiana orientacji i wznawianie padem')
innerWidth=1920
innerHeight=1080
resize()
assert(!vertical)
pads.push({id:'sim',buttons:[{pressed:true}],axes:[-1]})
poll()
assert(mode==='run' && analog===-1)
pads[0].axes[0]=0
pads[0].buttons[0].pressed=false
poll()
console.log('[4/5] Meta przy zamku, punkty i rekord')
assert.equal(quality,'high')
assert(collectibles.every(s=>s.d<500))
let steps=0
for(;steps<20000 && mode==='run';steps++){
  step(1/90)
  if(steps%500===0) render(.01)
}
render(.01)
assert(mode==='end' && score>0)
assert.equal(dist,500)
assert(Math.abs(steps/90-500/9.6)<.5)
assert.equal(Number(localStorage.galopBest),score)
console.log('Wynik symulacji',score)
console.log('[5/5] Restart, premia za skok i odłączenie pada')
// przez 3 s po mecie nic nie restartuje biegu, a przycisku „Jeszcze raz” nie widać
const key=(code,repeat=false)=>onkeydown({code,repeat,preventDefault(){}})
const stillEnded=()=>assert(mode==='end' && dist===500 && score>0)
assert($('go').hidden && !$('card').hidden && $('action').textContent==='Jeszcze raz')
const finishedAt=t
for(const after of [0,1,2.9]){
  t=finishedAt+after
  $('go').onclick();begin();stillEnded()
  for(const code of ['Space','Enter','ArrowUp','KeyW']){key(code);stillEnded()}
  pads[0].buttons[0].pressed=true;poll();stillEnded()
  pads[0].buttons[0].pressed=false;poll()
  render(.01);assert($('go').hidden)}
// przycisk i klawisz trzymane w chwili końca blokady też nie restartują
pads[0].buttons[0].pressed=true;poll()
t=finishedAt+3.1;render(.01)
assert(!$('go').hidden)
poll();stillEnded()
key('Space',true);stillEnded()
pads[0].buttons[0].pressed=false;poll();stillEnded()
pads[0].buttons[0].pressed=true;poll()
assert(mode==='run' && score===0 && dist===0)
pads[0].buttons[0].pressed=false;poll()
const bonus=collectibles.find(s=>s.up)
dist=bonus.d
lane=bonus.lane
step(.01)
assert.equal(score,0)
air=1
step(.01)
assert.equal(score,3)
pads.pop()
poll()
assert.equal(mode,'pause')
// jakość obniża się raz, po kilku sekundach wolnego biegu, i nie zmienia rozgrywki
mode='run'
for(let i=0;i<200;i++) measure(1/60)
assert.equal(quality,'high')
sampled=sampleTime=0
for(let i=0;i<100;i++) measure(1/30)
assert.equal(quality,'low')
for(let i=0;i<400;i++) measure(1/60)
assert.equal(quality,'low')
render(.01)
assert.equal(score,3)
console.log('Meta: hamowanie, obrót do gracza, świętowanie i blokada restartu')
for(const dt of [1/60,.5]){
  mode='home';begin();dist=499;for(let i=0;i<20;i++){step(1/90);render(1/90)}
  assert.equal(mode,'end')
  let turned=false
  for(let s=0;s<6;s+=dt){t+=dt;render(dt)
    // przód konia (oś -z) skierowany do kamery
    if(s<3){const face=new T.Vector3(0,0,-1).applyQuaternion(pony.quaternion),eye=camera.position.clone().sub(pony.position)
      face.y=eye.y=0;turned||=face.normalize().dot(eye.normalize())>.6}
    assert(pony.matrixWorld.elements.every(Number.isFinite))
    // sprężyny grzywy i ogona nie wybuchają także przy bardzo długich klatkach
    for(const b of pony.children.find(m=>m.isSkinnedMesh).skeleton.bones)
      assert([...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()].every(Number.isFinite))}
  assert(turned,'jednorożec obraca się do gracza w ciągu 3 s')
  assert(Math.abs(dist+coast-500-COAST)<1e-6,'zatrzymuje się za metą')
  camera.updateMatrixWorld();pony.updateMatrixWorld(true)
  const bones=pony.children.find(m=>m.isSkinnedMesh).skeleton.bones
  const face=bones.find(b=>b.name==='Head').getWorldPosition(new T.Vector3()).project(camera)
  assert(Math.abs(face.x)<.4 && face.y>-.5 && face.y<.5,'pyszczek w środku kadru')
  assert(!$('go').hidden)
  begin();assert.equal(mode,'run')
}
console.log('Animacja: kopyta nad drogą, brak poślizgu, skok i pauza')
const skins=pony.children.filter(m=>m.isSkinnedMesh)
assert.equal(skins.length,6)
assert(skins.reduce((n,m)=>n+m.geometry.index.count/3,0)<=40000,'koń ma najwyżej 40 tys. trójkątów')
const bones=skins[0].skeleton.bones,point=new T.Vector3
const hooves=['Front_Hoof_L','Hind_Hoof_L','Front_Hoof_R','Hind_Hoof_R'].map(name=>skins.flatMap(mesh=>{
  const {skinIndex,skinWeight,position}=mesh.geometry.attributes,out=[]
  for(let k=0;k<position.count;k++)if(bones[skinIndex.getX(k)].name===name&&skinWeight.getX(k)>.99)out.push([mesh,k])
  return out}))
assert(hooves.every(h=>h.length>100))
// najniższy punkt każdego kopyta i środek jego podeszwy, już po skinningu
const feet=()=>{pony.updateMatrixWorld(true);return hooves.map(h=>{
  let low=Infinity,x=0,y=0,z=0,n=0
  for(const [mesh,k] of h){
    const local=mesh.geometry.attributes.position
    point.fromBufferAttribute(local,k);const sole=point.y<.008
    mesh.applyBoneTransform(k,point);point.applyMatrix4(mesh.matrixWorld)
    low=Math.min(low,point.y);if(sole){x+=point.x;y+=point.y;z+=point.z;n++}}
  return {low,x:x/n,y:y/n,z:z/n}})}
const pose=()=>bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()])
const frameStep=()=>{step(1/90);render(1/90);return feet()}
mode='home';ui();dist=0;coast=0;air=vy=vel=0;render(.1)
assert(feet().every(f=>Math.abs(f.low)<.01),'w menu kucyk stoi na drodze')
mode='pause';begin();mode='home';begin();dist=100
for(let i=0;i<30;i++)frameStep()
const grounded=[0,0,0,0],highest=[0,0,0,0],planted=[null,null,null,null]
for(let i=0;i<100;i++)frameStep().forEach((f,k)=>{
  assert(f.low>-.01,'kopyto pod drogą')
  highest[k]=Math.max(highest[k],f.low)
  if(f.y<.006){grounded[k]++;planted[k]??=f;assert(Math.hypot(f.x-planted[k].x,f.z-planted[k].z)<.03,'kopyto się ślizga')}
  else planted[k]=null})
assert(grounded.every(n=>n>4)&&highest.every(h=>h>.15),'każda noga dotyka ziemi i unosi się')
// wybicie widać już w pierwszej klatce po skoku
const before=pose();$('jump').onpointerdown({preventDefault:()=>{}});frameStep()
assert(air>0&&pose().some((v,i)=>Math.abs(v-before[i])>.02))
let apex=0
for(let i=0;i<120;i++){const f=frameStep();assert(f.every(h=>h.low>-.01),'kopyto pod drogą w skoku')
  apex=Math.max(apex,Math.min(...f.map(h=>h.low)))}
assert(apex>1.8&&air===0,'skok i lądowanie')
const held=pose();pause();for(let i=0;i<20;i++){t+=.5;render(0)}
assert.deepEqual(pose(),held,'pauza zamraża pozę')
// mruganie: w ciągu kilku sekund oko się zamyka i znów otwiera
begin();mode='home';const lid=bones.find(b=>b.name==='Lid_L')
let closed=0,open=0
for(let i=0;i<600;i++){render(1/60);if(lid.scale.y>.8)closed++;if(lid.scale.y<.05)open++}
assert(closed>0&&open>400,'mruganie')
console.log('PASS')
`,env)
