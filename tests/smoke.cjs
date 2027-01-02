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
vm.runInContext(read('materials.js'), env)
vm.runInContext(read('unicorn.js'), env)
vm.runInContext(read('paint.js'), env)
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
console.log('Świat: faktury i mapy normalnych bez canvas, poziomy jakości, wiatr i pusty korytarz')
assert.equal(paintTextures().made,false)
// nachylenia z wysokości: 128 to płasko, rampa w x pochyla tylko pierwszy kanał, w y tylko drugi
for(const axis of [0,1]){const ramp=new Float32Array(256);for(let i=0;i<256;i++)ramp[i]=(axis?i>>4:i%16)/16
  const slope=slopesFrom(ramp,16,16,1),at=(5*16+5)*2
  assert(slope[at+axis]>130&&slope[at+1-axis]===128,'mapa nachyleń, oś '+axis)}
const chunkMeshes=world.chunks.flatMap(c=>c.group.children)
assert(world.chunks.every(c=>c.group.children[0].geometry.attributes.ground),'teren ma współrzędne drogi')
assert(world.chunks.some(c=>c.leaves.length)&&world.chunks.some(c=>c.fine.length))
const all=[];scene.traverse(o=>{if(o.isMesh)all.push(o)})
// klucz shadera: painted = pbr,low,relief,wall,wind; earth = low,relief,wind; foliage = wind
const shaders=()=>all.flatMap(m=>[m.material].flat()).map(m=>/(painted|earth|foliage)([01]+)$/.exec(m.customProgramCacheKey?.()||''))
  .filter(Boolean).map(([,kind,k])=>({relief:kind!=='foliage'&&k[kind==='painted'?2:1]==='1',wind:k.at(-1)==='1'}))
const hardParts=pony.children.find(m=>m.isSkinnedMesh&&m.geometry.groups.length===3)
assert(hardParts,'kopyta, rzęsy i róg to osobne grupy')
setQuality('high')
const water=new Map(chunkMeshes.filter(m=>m.material.isShaderMaterial).map(m=>[m,m.material]))
assert(water.size>0)
assert(shaders().some(k=>k.relief)&&shaders().some(k=>k.wind),'high ma rzeźbę i wiatr')
assert(Array.isArray(hardParts.material),'high: gładkie kopyta osobnym materiałem')
setQuality('low')
assert(world.chunks.every(c=>c.leaves.every(m=>m.count===m.userData.half)&&c.fine.every(m=>!m.visible)),'low rysuje mniej')
assert(shaders().length>0&&shaders().every(k=>!k.relief&&!k.wind),'low bez map normalnych i wiatru')
assert([...water].every(([m,material])=>m.material!==material&&m.material.isShaderMaterial),'low ma tańszą wodę')
assert(!Array.isArray(hardParts.material))
setQuality('high')
assert(world.chunks.every(c=>c.leaves.every(m=>m.count===m.userData.all)&&c.fine.every(m=>m.visible)))
assert([...water].every(([m,material])=>m.material===material),'woda wraca po przełączeniu')
assert(Array.isArray(hardParts.material))
// zamek ma ciosy (surf 8) i środki wież; kołyszą się tylko rośliny
let blocks=0,towers=0,moving=0
for(const {geometry} of all){
  const {surf,sway,tower}=geometry.attributes
  if(tower)for(let i=0;i<tower.count;i++)if(tower.getZ(i)>0)towers++
  if(surf)for(let i=0;i<surf.count;i++)if(surf.getX(i)%16===8)blocks++
  if(sway)for(let i=0;i<sway.count;i++){const v=sway.getX(i)
    assert(v>=0&&v<=.1,'wychylenie najwyżej 10 cm')
    if(v>0)moving++
    if(surf&&!geometry.attributes.sway.isInstancedBufferAttribute&&[1,2,3,5,7,8].includes(surf.getX(i)%16))assert.equal(v,0,'kora, deski, skały, słupki i mur stoją')}}
assert(blocks>0&&towers>0&&moving>0)
// wykończenia: każda pozycja tabeli ma szorstkość i metaliczność, każdy surf wskazuje istniejącą
const entries=o=>'roughness' in o?[o]:Object.values(o).flatMap(entries)
assert(entries(MATERIALS).length>25&&entries(MATERIALS).every(m=>m.roughness>=0&&m.roughness<=1&&m.metalness>=0&&m.metalness<=1))
assert.equal(finishTable.value.length,Object.keys(MATERIALS.world).length)
const used=new Set
for(const {geometry} of all){const surf=geometry.attributes.surf
  if(surf)for(let i=0;i<surf.count;i++){const code=surf.getX(i),kind=code%16,finish=Math.floor(code/16)||kind
    assert(kind<=8&&finish<finishTable.value.length,'nieznany surf '+code);used.add(Object.keys(MATERIALS.world)[finish])}}
for(const name of ['bark','plank','stone','gold','crystal','roof','mushroom','glass','cloth','petal','paint'])assert(used.has(name),'brak wykończenia '+name)
assert(MATERIALS.world.bark.roughness===1&&MATERIALS.ground.roughness===1,'kora i ziemia są matowe')
assert(['gold','crystal'].every(n=>MATERIALS.world[n].reflect>=1&&MATERIALS.world[n].roughness<.3))
assert(MATERIALS.stars.gold.metalness>.4&&MATERIALS.unicorn.horn.metalness>.4&&gold.color.getHex()!==blue.color.getHex())
// mokro przy rzece liczy shader: jego zakręty muszą zgadzać się z drogą
for(let d=-40;d<600;d+=7)assert(Math.abs(BENDS.reduce((x,[a,f])=>x+a*Math.sin(d*f),0)-path(d))<1e-9,'shader zna inną drogę')
// zamek: na high błyszczące złocenia i okna, na low tani materiał
assert(world.castle.material.isMeshStandardMaterial)
setQuality('low');assert(world.castle.material.isMeshLambertMaterial);setQuality('high')
// źdźbła i kwiaty są zakotwiczone przy ziemi
for(const mesh of world.chunks.flatMap(c=>c.fine)){
  const {position,sway}=mesh.geometry.attributes
  if(sway)for(let i=0;i<position.count;i++)if(position.getY(i)<.01)assert(sway.getX(i)<.005,'podstawa roślin stoi')}
// nic z krajobrazu nie stoi na drodze: w korytarzu gry nie ma geometrii na wysokości przeszkody
const matrix=new T.Matrix4(),base=new T.Matrix4()
for(const mesh of chunkMeshes){
  mesh.updateMatrixWorld(true)
  const position=mesh.geometry.attributes.position
  mesh.geometry.computeBoundingSphere()
  for(let n=0;n<(mesh.isInstancedMesh?mesh.userData.all??mesh.count:1);n++){
    base.copy(mesh.matrixWorld)
    if(mesh.isInstancedMesh){mesh.getMatrixAt(n,matrix);base.multiply(matrix)
      const c=mesh.geometry.boundingSphere.center.clone().applyMatrix4(base),r=mesh.geometry.boundingSphere.radius*base.getMaxScaleOnAxis()
      if(Math.abs(c.x-path(-c.z))>4+r+1)continue}
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(base)
      if(point.y>.3&&point.y<3.4)assert(Math.abs(point.x-path(-point.z))>3.8,'przeszkoda na drodze przy d='+(-point.z).toFixed(1)+' y='+point.y.toFixed(2))}}}
console.log('Cienie: zakamarki w wierzchołkach, mapa na łące, pod kopytami i na sierści')
const strengths=[SHADE.ground,SHADE.unicorn,SHADE.world].flatMap(Object.values).concat(SHADE.leaves,SHADE.water)
assert(strengths.every(v=>v>=0&&v<=1)&&SHADE.tint.every(v=>v>.2&&v<1),'cienie łagodne i barwne, nie czarne')
const painted5=all.filter(m=>/painted[01]+$/.test(m.material.customProgramCacheKey?.()||''))
assert(painted5.every(m=>m.geometry.attributes.shade),'każda bryła świata ma atrybut shade')
assert(painted5.filter(m=>m.geometry.attributes.shade.array.some(v=>v>0)).length>20,'zakamarki wypalone')
// most: spód pomostu ciemniejszy od wierzchu, a mosty stoją tam, gdzie shader wody rysuje ich cień
const bridges=painted5.filter(m=>{if(!m.isInstancedMesh)return false;m.geometry.computeBoundingBox();const b=m.geometry.boundingBox
  return b.min.x<-3.3&&b.max.x>3.3&&b.max.z<1.4})
assert(bridges.length>0)
{const {shade,normal}=bridges[0].geometry.attributes,sum=[0,0],n=[0,0]
 for(let i=0;i<normal.count;i++){const y=normal.getY(i);if(Math.abs(y)<.7)continue;const side=y<0?0:1;sum[side]+=shade.array[i*2]/255;n[side]++}
 assert(sum[0]/n[0]>sum[1]/n[1]+.2,'spód mostu ciemniejszy')}
for(const mesh of bridges)for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);const d=-matrix.elements[14]
  assert(Math.abs(((d-20)%56+56+28)%56-28)<.01,'cień na wodzie zgubił most przy d='+d)
  assert(world.shadeAt(-5,d)>.2,'brzeg pod mostem')}
// drzewa rzucają miękki cień, a droga zostaje jasna
let shadedTrees=0,trees=0
for(const mesh of painted5){if(!mesh.isInstancedMesh)continue;mesh.geometry.computeBoundingBox();const top=mesh.geometry.boundingBox.max.y
  if(top<4||top>7)continue
  for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);const d=-matrix.elements[14],off=matrix.elements[12]-path(d)
   if(Math.abs(off)>20||d<-40||d>600||matrix.elements[13]>5)continue;trees++;if(world.shadeAt(off,d)>.3)shadedTrees++}}
assert(trees>100&&shadedTrees>=trees*.95,'cień pod drzewami '+shadedTrees+'/'+trees)
// przy krawędzi mogą leżeć drobne cienie kamyczków, ale nic większego
{let shaded=0,samples=0
 for(let d=-40;d<520;d+=.5)for(let off=-3.1;off<=3.1;off+=.31){samples++;const v=world.shadeAt(off,d);if(v>.02)shaded++
  if(Math.abs(off)<1.8)assert(v<.02,'cień na środku drogi d='+d)}
 assert(shaded<samples*.01,'cienie na drodze: '+shaded)}
// kopyta: ciemny krążek pod stojącym, znika w skoku; krążek tułowia zostaje i pokazuje wysokość
const discs=contact.mesh.geometry.attributes,DISC=discs.position.count/5
const disc=i=>({x:discs.position.getX(i*DISC),z:discs.position.getZ(i*DISC),alpha:discs.color.getW(i*DISC),y:discs.position.getY(i*DISC)})
mode='pause';begin();mode='home';begin();dist=100
for(let i=0;i<30;i++)frameStep()
let touches=0
for(let i=0;i<100;i++)frameStep().forEach((f,k)=>{const d=disc(k+1)
  assert(d.y>0&&d.y<.04)
  if(f.low<.006){touches++;assert(Math.hypot(d.x-f.x,d.z-f.z)<.16,'cień obok kopyta: '+Math.hypot(d.x-f.x,d.z-f.z).toFixed(2));assert(d.alpha>SHADE.unicorn.hoof*.8,'cień pod stojącym kopytem')}
  if(f.low>.5)assert(d.alpha===0,'uniesione kopyto bez cienia')})
assert(touches>20)
$('jump').onpointerdown({preventDefault:()=>{}})
for(let i=0;i<36;i++)frameStep()
assert(air>1.5&&[1,2,3,4].every(i=>disc(i).alpha===0)&&disc(0).alpha>.25,'w skoku zostaje tylko cień tułowia')
// sierść: ciemniejsza przy nasadach nóg i pod grzywą, ale nie cała
const fur=horse.coatShade,dark=fur.filter(v=>v>.3).length
assert(dark>800&&dark<fur.length*.55&&fur.every(v=>v>=0&&v<=.86),'zacienienie sierści '+dark)
console.log('Niebo: nisko stojące słońce, jeden kierunek światła, panorama za światem i mgiełka w barwie horyzontu')
// słońce: około 20 stopni nad horyzontem, trochę w lewo od trasy
assert(Math.abs(Math.asin(SUN[1])*180/Math.PI-20)<.01&&Math.abs(Math.hypot(...SUN)-1)<1e-9,'wysokość słońca')
const sunSide=Math.atan2(SUN[0],-SUN[2])*180/Math.PI
assert(sunSide<-3&&sunSide>-30,'słońce trochę w lewo: '+sunSide)
assert(light.isDirectionalLight&&light.position.clone().normalize().distanceTo(new T.Vector3(...SUN))<1e-6,'światło świeci ze słońca')
assert(SURROUNDINGS.includes(glsl(SUN)),'odbicia widzą to samo słońce')
assert.equal(scene.fog.color.getHex(),SKY.haze)
// niebo: jeden trójkąt w tle, rysowany po świecie, bez zapisu głębi, z panoramą w obu poziomach jakości
const skies=[];scene.traverse(o=>{if(o.isMesh&&o.material.isShaderMaterial&&o.material.uniforms.map&&!o.material.depthWrite&&o.renderOrder===1)skies.push(o)})
assert.equal(skies.length,1)
assert(skies[0].geometry.attributes.position.count===3&&!skies[0].frustumCulled)
assert(skies[0].material.uniforms.map.value.isTexture)
for(const q of ['low','high']){setQuality(q);assert(skies[0].visible)}
// panorama sięga ponad górę kadru menu i mety, a pod horyzont na tyle, by nie było widać jej brzegu
assert(SKY.pano.high>=36&&SKY.pano.low<0&&SKY.pano.side>=75)
// mgiełka wszystkich materiałów: barwa liczona z kierunku (horyzont, góry, niebo), a z bliska tylko leciutka
assert(T.ShaderChunk.fog_vertex.includes('hazeColour(')&&T.ShaderChunk.fog_pars_vertex.includes('vec3 hazeColour'))
console.log('PASS')
`,env)
