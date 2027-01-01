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
  console, assert, pads
}
const read = file => fs.readFileSync(path.join(__dirname,'../dist',file),'utf8')
const game = read('game.js')
vm.createContext(env)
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
t+=1
begin()
assert(score===0 && dist===0)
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
console.log('Animacja: kopyta nad drogą, brak poślizgu, skok i pauza')
const skins=pony.children.filter(m=>m.isSkinnedMesh)
assert.equal(skins.length,4)
const bones=skins[0].skeleton.bones,point=new T.Vector3
const hooves=[0,1,2,3].map(i=>skins.flatMap(mesh=>{
  const {skinIndex,skinWeight,position}=mesh.geometry.attributes,out=[]
  for(let k=0;k<position.count;k++)if(bones[skinIndex.getX(k)].name==='hoof'+i&&skinWeight.getX(k)>.99)out.push([mesh,k])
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
const held=pose();pause();render(0);render(0)
assert.deepEqual(pose(),held,'pauza zamraża pozę')
console.log('PASS')
`,env)
