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
console.log('PASS')
`,env)
