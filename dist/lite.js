function lite(canvas,T){
 const c=canvas.getContext('2d'),v=new T.Vector3(),m=new T.Matrix4(),cache=new Map()
 let w,h,ratio=1,focal
 function project(x,y,z){
  v.set(x,y,z).applyMatrix4(m)
  if(v.z>-.35)return null
  let k=-focal/v.z
  return [w/2+v.x*k,h/2-v.y*k,k]
 }
 function poly(coords,color){
  c.fillStyle=color;c.beginPath();for(let p of coords)c.lineTo(p[0],p[1]);c.closePath();c.fill()
 }
 function blob(x,y,a,b,color,angle=0){
  if(x+a<0||x-a>w||y+b<0||y-b>h)return
  let img=cache.get(color)
  if(!img){
   img=document.createElement('canvas');img.width=img.height=128
   const ctx=img.getContext('2d'),grad=ctx.createRadialGradient(41,32,1,63,64,69)
   const source=new T.Color(color)
   grad.addColorStop(0,'#'+source.clone().lerp(new T.Color(0xffffff),.29).getHexString())
   grad.addColorStop(.51,color);grad.addColorStop(1,'#'+source.clone().multiplyScalar(.56).getHexString())
   ctx.fillStyle=grad;ctx.beginPath();ctx.arc(64,64,64,0,Math.PI*2);ctx.fill();cache.set(color,img)
  }
  c.save();c.translate(x,y);c.rotate(angle);c.drawImage(img,-a,-b,a*2,b*2);c.restore()
 }
 function orb(x,y,z,a,b,color){let p=project(x,y,z);if(p)blob(p[0],p[1],a*p[2],b*p[2],color)}
 // płaski wielokąt w świecie: punkty [x,y,z]
 function face(points,color){const p=points.map(q=>project(...q));if(p.every(Boolean))poly(p,color)}
 const rect=(x,y,z,a,b,color)=>face([[x-a/2,y,z],[x+a/2,y,z],[x+a/2,y+b,z],[x-a/2,y+b,z]],color)
 function castle(){
  const d=FINISH+48,x=path(d-6),z=-d
  rect(x,0,z,19,4.8,'#fff0e4');rect(x,4.8,z-3,8,5.5,'#f6e2ee')
  for(const [dx,h,r,roof] of [[0,13,2.1,'#4fb4f0'],[-4.6,11.4,1.05,'#a978f5'],[4.6,11.4,1.05,'#a978f5'],[-10.2,7,1.6,'#8f6fe0'],[10.2,7,1.6,'#8f6fe0'],[-3.4,8.2,1.25,'#ff6fae'],[3.4,8.2,1.25,'#ff6fae']]){
   rect(x+dx,0,z,r*2,h,'#ffe9f1')
   face([[x+dx-r*1.45,h,z],[x+dx+r*1.45,h,z],[x+dx,h+r*2.7,z]],roof)
   face([[x+dx,h+r*2.7,z],[x+dx,h+r*3.7,z],[x+dx+r,h+r*3.4,z]],'#ffd93d')}
  rect(x,0,z,3.5,4.2,'#6a3f7f')
 }
 function gate(){
  const x=path(FINISH),z=-FINISH
  for(let i=0;i<16;i++){const a=x-4+i*.5
   face([[a,0,z+.5],[a+.5,0,z+.5],[a+.5,0,z-.5],[a,0,z-.5]],i%2?'#6a3f8f':'#fffaf0')
   rect(a+.25,5.2,z,.5,.9,i%2?'#fffaf0':'#6a3f8f')}
  for(const s of [-1,1]){for(let i=0;i<6;i++)rect(x+s*4.55,i,z,.4,1,i%2?'#fffaf0':'#ff6fae');orb(x+s*4.55,6.4,z,.45,.45,'#ffc42e')}
 }
 // --- koń: smukłe bryły rozpięte na kościach szkieletu, malowane od najdalszej ---
 let shapes=null,shadowLocal=null
 function horseShapes(){
  const bone=name=>horse.bones[horse.id[name]]
  // punkt przyczepiony do kości: położenie w pozycji wiązania i promień w metrach
  const point=(name,x,y,z,r)=>{const a=horse.at[horse.id[name]];return {bone:bone(name),local:new T.Vector3(x-a.x,y-a.y,z-a.z),r,x:0,y:0,k:0}}
  const joint=(name,r,dy=0)=>{const a=horse.at[horse.id[name]];return point(name,a.x,a.y+dy,a.z,r)}
  const list=[],shape=(chains,fill,edge,bias=0)=>list.push({chains,fill,edge,bias,depth:0})
  for(const side of ['L','R']){
   const s=side==='L'?-1:1
   for(const [leg,top] of [['Front_',.14],['Hind_',.19]]){
    const hoof=horse.at[horse.id[leg+'Hoof_'+side]]
    shape([[joint(leg+'Upper_'+side,top),joint(leg+'Lower_'+side,.082),joint(leg+'Cannon_'+side,.06),joint(leg+'Hoof_'+side,.055)]],'#eee8f0','#9d8ba8')
    shape([[point(leg+'Hoof_'+side,hoof.x,.15,hoof.z,.06),point(leg+'Hoof_'+side,hoof.x,.06,hoof.z-.04,.085)]],'#eab5c6','#a9687f',.02)}
   shape([[point('Head',s*.08,2.3,-1.46,.045),point('Head',s*.13,2.48,-1.45,.008)]],'#f4eef4','#9d8ba8')}
  shape([
   [point('Hips',0,1.47,.62,.33),point('Hips',0,1.42,.32,.38),point('Spine',0,1.38,-.08,.36),point('Chest',0,1.4,-.5,.37),point('Chest',0,1.36,-.72,.3)],
   [point('Chest',0,1.5,-.72,.28),point('Neck2',0,1.82,-1.08,.21),point('Neck3',0,2.07,-1.25,.17),point('Head',0,2.2,-1.43,.15)],
   [point('Head',0,2.17,-1.5,.15),point('Head',0,1.93,-1.7,.11),point('Head',0,1.75,-1.84,.08)]],'#f5f0f6','#9d8ba8')
  shape([[point('Head',0,2.33,-1.57,.035),point('Head',0,2.82,-1.93,.004)]],'#ffd978','#b98a2e',.06)
  // oczy widać tylko z tej strony, po której są
  const eyes=HORSE_DATA.eye.map(e=>point('Head',e.centre[0]*1.5,e.centre[1],e.centre[2],.04))
  // grzywa: pasma wzdłuż łańcuszków kości i grzywka
  const mane=[],stroke=(points,hue,bias)=>mane.push({points,color:'#'+rainbow(hue).getHexString(),bias,depth:0})
  const crest=crestLine(),last=HORSE_DATA.crest.length-1
  for(let k=0;k<MANE_CHAINS;k++){
   const st=(k+.5)/MANE_CHAINS*last,c=crest(st),names=[0,1,2].map(j=>'Mane'+k+'_'+j)
   for(let n=0;n<3;n++){
    const dz=(n-1)*.09,low=c.left[3]
    stroke([point(maneCarrier(st),c.top.x,c.top.y+.04,c.top.z+dz,.05),point(names[0],c.left[1].x-.07,c.left[1].y,c.left[1].z+dz,.075),
     point(names[1],c.left[2].x-.09,c.left[2].y,c.left[2].z+dz+.04,.06),point(names[2],low.x-.1,low.y-.16-.05*n,low.z+dz+.18,.012)],k*.95+n*.25,.05)}}
  for(let n=0;n<3;n++){const s=n-1
   stroke([point('Head',0,2.34,-1.48,.04),point('Head',s*.1,2.33,-1.62,.04),point('Head',s*.17,2.1,-1.72,.008)],n*.8,.08)}
  const tail=[],names=[1,2,3,4,5,6,7].map(i=>'Tail'+i)
  for(let n=0;n<11;n++){
   const angle=n*2.4,spread=n?.14:0,sx=Math.sin(angle)*spread,sz=Math.cos(angle)*spread*.6,r=[.05,.08,.11,.12,.11,.09,.06]
   const points=names.map((name,i)=>{const a=horse.at[horse.id[name]],w=Math.min(1,i/2.5);return point(name,a.x+sx*w,a.y+sz*w*.4,a.z+sz*w,r[i])})
   points.push(point('Tail7',sx*.5,TAIL_TIP[0]+(n%3)*.09,TAIL_TIP[1]+sz,.01))
   tail.push({points,color:'#'+rainbow(n*.62).getHexString(),bias:0,depth:0})}
  return {list,eyes,strokes:[...mane,...tail]}
 }
 const spot=new T.Vector3()
 // rzut punktu kości na ekran; k = piksele na metr (0, gdy za kamerą)
 function place(p){
  spot.copy(p.local).applyMatrix4(p.bone.matrixWorld).applyMatrix4(m)
  if(spot.z>-.35){p.k=0;return 0}
  p.k=-focal/spot.z;p.x=w/2+spot.x*p.k;p.y=h/2-spot.y*p.k
  return -spot.z
 }
 // stożkowaty odcinek z okrągłymi końcami
 function capsule(a,b,ra,rb){
  if(!a.k||!b.k)return
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),turn=Math.atan2(dy,dx),lean=len>Math.abs(ra-rb)?Math.acos((ra-rb)/len):0
  if(!lean){const big=ra>rb?a:b;c.moveTo(big.x+Math.max(ra,rb),big.y);c.arc(big.x,big.y,Math.max(ra,rb),0,2*Math.PI);return}
  c.moveTo(a.x+Math.cos(turn+lean)*ra,a.y+Math.sin(turn+lean)*ra)
  c.arc(a.x,a.y,ra,turn+lean,turn-lean+2*Math.PI)
  c.arc(b.x,b.y,rb,turn-lean,turn+lean);c.closePath()
 }
 function solid(chains,color,grow){
  c.fillStyle=color
  for(const chain of chains)for(let i=1;i<chain.length;i++){
   const a=chain[i-1],b=chain[i];c.beginPath();capsule(a,b,a.r*a.k+grow,b.r*b.k+grow);c.fill()}
 }
 const byDepth=(a,b)=>b.depth-a.depth
 let order=null
 function drawHorse(){
  shapes??=horseShapes()
  pony.updateMatrixWorld(true)
  const p=project(pony.position.x,.03,pony.position.z)
  if(p){c.fillStyle='#975d374a';c.beginPath();c.ellipse(p[0],p[1],p[2]*.62,p[2]*.34,0,0,2*Math.PI);c.fill()}
  order??=[...shapes.list,...shapes.strokes]
  for(const s of shapes.list){let sum=0,n=0;for(const chain of s.chains)for(const q of chain){sum+=place(q);n++}s.depth=sum/n-s.bias}
  for(const s of shapes.strokes){let sum=0;for(const q of s.points)sum+=place(q);s.depth=sum/s.points.length-s.bias}
  order.sort(byDepth)
  const left=place(shapes.eyes[0]),right=place(shapes.eyes[1])
  for(const s of order){
   if(s.chains){
    solid(s.chains,s.edge,1.2);solid(s.chains,s.fill,0)
    // oczy zaraz po głowie, żeby przykryły je grzywa i to, co bliżej
    if(s.chains.length===3){
     const q=shapes.eyes[left<right?0:1]
     const head=s.chains[2][0]
     if(q.k&&Math.min(left,right)<place(head)){
      c.fillStyle='#2a1720';c.beginPath();c.ellipse(q.x,q.y,q.k*.045,q.k*.035,0,0,2*Math.PI);c.fill()
      c.fillStyle='#fff';c.beginPath();c.arc(q.x-q.k*.012,q.y-q.k*.012,q.k*.012,0,2*Math.PI);c.fill()}}
   }else{
    c.fillStyle=s.color
    const q=s.points
    for(let i=1;i<q.length;i++){c.beginPath();capsule(q[i-1],q[i],q[i-1].r*q[i-1].k,q[i].r*q[i].k);c.fill()}}
  }
 }
 function render(){
  camera.updateMatrixWorld();m.copy(camera.matrixWorldInverse);focal=h*camera.projectionMatrix.elements[5]/2
  c.clearRect(0,0,w,h)
  let horizon=project(camera.position.x+camera.matrixWorld.elements[8]*-1000,0,camera.position.z-1000)[1]
  // niebo w barwach późnego popołudnia, jak w widoku 3D: błękit przechodzący w brzoskwiniowy horyzont
  const air=c.createLinearGradient(0,0,0,horizon)
  air.addColorStop(0,'#74b2f2');air.addColorStop(.6,'#c6dcfb');air.addColorStop(1,'#f7d9d8');c.fillStyle=air;c.fillRect(0,0,w,horizon)
  c.fillStyle='#98d951';c.fillRect(0,horizon,w,h)
  for(let i=-5;i<6;i++){
   let x=w/2+(i+.4*sin(i+dist*.018))*h*.33
   blob(x,horizon-h*(.128+.06*cos(i)),h*.102,h*.036,'#fffdf1')
   blob(x+h*.027,horizon-h*(.145+.06*cos(i)),h*.041,h*.043,'#fffdf1')
   blob(x,horizon+h*.046,h*.32,h*(.12+.05*cos(i*12+4)),'#6bcfa4')
  }
  for(let i=72;i>=-10;i--){
   let d=Math.floor(dist)+i
   // droga i rzeka po lewej stronie
   for(const [from,to,color] of [[-4,4,'#ffcf89'],[-10.4,-5.4,i%3?'#49bfea':'#66d3f1']]){
    let points=[[d,from],[d,to],[d+1,to],[d+1,from]].map(([u,s])=>project(path(u)+s,0,-u))
    if(points.every(Boolean)){c.lineWidth=2;poly(points,color);c.strokeStyle=color;c.stroke()}}
  }
  castle()
  for(let d=Math.floor(dist)+68;d>=dist-8;d--){
   if(d<0)continue
   if(d===FINISH)gate()
   if(d%56===20&&Math.abs(d-FINISH)>10){ // most nad rzeką
    const x=path(d)-7.9,arc=(dy,w,color)=>{const p=[-3.3,-2,-.7,.7,2,3.3].map(u=>project(x+u,dy+Math.cos(u/3.3*pi/2),-d));if(p.every(Boolean)){c.beginPath();for(const q of p)c.lineTo(q[0],q[1]);c.lineWidth=p[0][2]*w;c.strokeStyle=color;c.stroke()}}
    arc(0,.3,'#c98550');arc(.8,.14,'#f0b878')}
   if(d%78===29&&d<FINISH-30){
    let p=project(path(d),0,-d)
    if(p){for(let i=0;i<6;i++){
     c.beginPath();c.arc(p[0],p[1],p[2]*(8.42-i*.4),Math.PI,Math.PI*2)
     c.lineWidth=p[2]*.43;c.strokeStyle='#'+rainbowCols[i].toString(16);c.stroke()}
     for(let s of [-1,1])for(let i=0;i<5;i++)orb(path(d)+s*(5.65+i*.83),i===2?1.26:.48,-d,1.17,1.24,'#fffafa')}
   }
   for(let s of [-1,1]){
    let x=path(d)+s*((s<0?12:7)+.86*sin(d*7))
    if(Math.abs(d-FINISH-48)<24)continue
    if(d%8===(s===1?2:5)){
     let color=d%3?'#57bc68':'#ff9bb9'
     orb(x,1.42,-d,.38,1.7,'#ad613c')
     orb(x,3.8,-d,1.83,1.91,color)
     for(let j of [-1,1]){orb(x+j,2.85,-d,1.32,1.26,color);orb(x+j,3.13,-d+.14,.19,.19,'#ff5760')}
    }
    if(d%2===0){if(s>0)orb(path(d)+5.25,.18,-d,1,.48,'#6dbf4a')
     orb(path(d)+s*4.55,.42,-d,.19,.19,'#fffdec')
     orb(path(d)+s*4.55,.42,-d,.083,.087,'#ffab16')}
   }
  }
  for(let s of [...collectibles].reverse())if(s.g.visible){
   let p=project(s.g.position.x,s.g.position.y,-s.d)
   if(!p)continue
   let [x,y,k]=p,points=[]
   for(let i=0;i<10;i++){let r=k*(i%2?.34:.65);points.push([x+r*sin(pi*i/5),y-r*cos(pi*i/5)])}
   c.lineWidth=max(1,k*.078);c.lineJoin='round';poly(points,s.up?'#ff5587':'#ffc315');c.strokeStyle='#fff4a8';c.stroke()
   blob(x-k*.13,y-k*.16,k*.088,k*.088,'#fffad1')
  }
  drawHorse()
  for(let s of sparks)if(s.visible)orb(s.position.x,s.position.y,s.position.z,.081,.081,'#fffda6')
 }
 return {render,setSize(x,y){w=canvas.width=Math.floor(x*ratio);h=canvas.height=Math.floor(y*ratio)},setPixelRatio(x){ratio=Math.min(x,1.35)},lite:true}
}
