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
 function render(){
  camera.updateMatrixWorld();m.copy(camera.matrixWorldInverse);focal=h*camera.projectionMatrix.elements[5]/2
  c.clearRect(0,0,w,h)
  let horizon=project(camera.position.x+camera.matrixWorld.elements[8]*-1000,0,camera.position.z-1000)[1]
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
  const commands=[]
  function part(x,y,z,a,b,col,angle=0){
   let p=project(x,y,z);if(!p)return
   commands.push({k:p[2],fn:()=>blob(p[0],p[1],a*p[2],b*p[2],col,angle)})
  }
  pony.updateMatrixWorld(true)
  let p=project(pony.position.x,.03,pony.position.z)
  c.fillStyle='#975d374a';c.beginPath();c.ellipse(p[0],p[1],p[2]*.78,p[2]*.27,0,0,2*pi);c.fill()
  for(let q of liteParts){
   let center=q.center.clone().applyMatrix4(q.group.matrixWorld)
   part(center.x,center.y,center.z,q.r[0],q.r[1],q.col,q.a)
  }
  for(let l of legs)for(let child of l.children){
   let center=child.getWorldPosition(new T.Vector3())
   part(center.x,center.y,center.z,.17,child.geometry===cyl?.13:.455,child.geometry===cyl?'#ff5aa8':'#fdf6f8',.42*l.rotation.x)}
  for(let o of commands.sort((a,b)=>a.k-b.k))o.fn()
  for(let s of sparks)if(s.visible)orb(s.position.x,s.position.y,s.position.z,.081,.081,'#fffda6')
 }
 return {render,setSize(x,y){w=canvas.width=Math.floor(x*ratio);h=canvas.height=Math.floor(y*ratio)},setPixelRatio(x){ratio=Math.min(x,1.35)},lite:true}
}
