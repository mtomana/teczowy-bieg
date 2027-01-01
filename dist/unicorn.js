'use strict'
// Model jednorożca i gwiazdki. Wszystko powstaje w kodzie, raz przy starcie.
// Korzysta z globalnych T, group, obj, sphere, cyl i liteParts z game.js (wywoływany dopiero stamtąd)
// oraz ze szkieletu i wag skóry z animation.js.
// Nie wolno tu używać rnd(): to ziarno świata.

const V=(x,y,z)=>new THREE.Vector3(x,y,z),C=hex=>new THREE.Color(hex)
const clamp01=x=>Math.max(0,Math.min(1,x))
const ease=(a,b,x)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t)}

// --- zbieranie geometrii: jeden worek = jedna siatka = jedno wywołanie rysowania
const bag=()=>({pos:[],norm:[],col:[],idx:[]})
function put(b,geo,color,matrix){
 const p=geo.attributes.position,n=geo.attributes.normal,c=geo.attributes.color,base=b.pos.length/3
 const nm=matrix&&new T.Matrix3().getNormalMatrix(matrix),v=V()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);if(matrix)v.applyMatrix4(matrix);b.pos.push(v.x,v.y,v.z)
  v.fromBufferAttribute(n,i);if(nm)v.applyNormalMatrix(nm);b.norm.push(v.x,v.y,v.z)
  if(color)b.col.push(color.r,color.g,color.b);else b.col.push(c.getX(i),c.getY(i),c.getZ(i))}
 if(geo.index)for(const i of geo.index.array)b.idx.push(i+base)
 else for(let i=0;i<p.count;i++)b.idx.push(i+base)
}
function geometry(pos,norm,col,idx){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 if(norm)g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 g.setIndex(idx);if(!norm)g.computeVertexNormals()
 return g
}
const solid=(b,material,parent)=>{const m=new T.Mesh(geometry(b.pos,b.norm,b.col,b.idx),material);parent.add(m);return m}

// Siatka parametryczna nu x nv, zamknięta dookoła (v). fn(u,k) zwraca [punkt, kolor].
// Orientacja trójkątów jest dobierana tak, by normalne wskazywały na zewnątrz.
function grid(b,nu,nv,fn){
 const pos=[],col=[],idx=[],pts=[]
 for(let i=0;i<=nu;i++)for(let j=0;j<nv;j++){
  const [p,c]=fn(i/nu,j/nv*Math.PI*2,i,j);pts.push(p);pos.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b)}
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
  const a=i*nv+j,d=i*nv+(j+1)%nv;idx.push(a,a+nv,d,d,a+nv,d+nv)}
 const mid=V();for(const p of pts)mid.add(p);mid.divideScalar(pts.length)
 let volume=0;const x=V(),y=V(),z=V()
 for(let i=0;i<idx.length;i+=3){
  x.copy(pts[idx[i]]).sub(mid);y.copy(pts[idx[i+1]]).sub(mid);z.copy(pts[idx[i+2]]).sub(mid)
  volume+=x.dot(y.cross(z))}
 if(volume<0)for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]]
 put(b,geometry(pos,null,col,idx))
}

// Przeciągnięcie spłaszczonej elipsy wzdłuż krzywej: kosmyki, rzęsy, uśmiech, chusta.
// out(t) wyznacza kierunek grubości, radius(t) półszerokość, flat stosunek grubości do szerokości.
function sweep(b,points,{out,radius,flat=1,color,seg=16,around=8,closed=false}){
 const curve=new T.CatmullRomCurve3(points,closed,'centripetal'),o=V(),w=V()
 grid(b,seg,around,(u,a)=>{
  const t=closed?u%1:u,p=curve.getPoint(t),d=curve.getTangent(t)
  o.copy(typeof out==='function'?out(t,p):out).addScaledVector(d,-o.dot(d)).normalize()
  w.crossVectors(d,o)
  const r=radius(u)
  p.addScaledVector(w,Math.cos(a)*r).addScaledVector(o,Math.sin(a)*r*flat)
  return [p,typeof color==='function'?color(u,a):color]})
}

// --- skóra: pole odległości z płynnie łączonych brył, zamienione w siatkę metodą surface nets
function sdfBlob(x,y,z,rx,ry,rz){
 return (px,py,pz)=>{
  const a=(px-x)/rx,b=(py-y)/ry,c=(pz-z)/rz,k0=Math.sqrt(a*a+b*b+c*c),k1=Math.sqrt(a*a/rx/rx+b*b/ry/ry+c*c/rz/rz)
  return k1?k0*(k0-1)/k1:-Math.min(rx,ry,rz)}
}
// kapsuła o różnych promieniach na końcach
function sdfCone(ax,ay,az,ra,bx,by,bz,rb){
 const dx=bx-ax,dy=by-ay,dz=bz-az,len=dx*dx+dy*dy+dz*dz
 return (px,py,pz)=>{
  const x=px-ax,y=py-ay,z=pz-az,h=clamp01((x*dx+y*dy+z*dz)/len),u=x-dx*h,v=y-dy*h,w=z-dz*h
  return Math.sqrt(u*u+v*v+w*w)-ra-(rb-ra)*h}
}
const parts=[
 // [bryła, promień wygładzenia złączenia]
 [sdfBlob(0,1.03,.05,.46,.45,.7),0],
 [sdfBlob(0,1.14,.36,.48,.47,.47),.16],          // zaokrąglony zad
 [sdfBlob(0,1.08,-.36,.43,.45,.4),.16],          // pierś
 [sdfBlob(.23,.96,.44,.26,.34,.31),.09],[sdfBlob(-.23,.96,.44,.26,.34,.31),.09],  // uda
 [sdfBlob(.23,.94,-.44,.24,.32,.25),.09],[sdfBlob(-.23,.94,-.44,.24,.32,.25),.09], // łopatki
 [sdfCone(0,1.15,-.38,.31,0,1.5,-.66,.225),.17],      // wygięta szyja
 [sdfCone(0,1.5,-.66,.225,0,1.88,-.7,.24),.05],
 [sdfBlob(0,1.99,-.83,.46,.45,.44),.11],         // duża głowa
 [sdfBlob(.17,1.84,-.98,.23,.2,.23),.11],[sdfBlob(-.17,1.84,-.98,.23,.2,.23),.11], // policzki
 [sdfCone(0,1.86,-1.08,.27,0,1.77,-1.39,.19),.1],     // krótki pyszczek
]
// nogi są częścią tej samej skóry co tułów, więc nie ma szwu przy biodrze; liczone dla |x|
const limbs=[[-.46,-.015],[.46,.04]].map(([z,knee])=>({z,parts:[
 sdfCone(.267,1,z,.15,.267,.62,z+knee,.118),sdfCone(.267,.62,z+knee,.118,.267,.43,z+knee*.4,.098),
 sdfCone(.267,.43,z+knee*.4,.098,.267,.28,z,.112),sdfCone(.267,.28,z,.112,.267,.15,z,.094)]}))
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
function sdf(x,y,z){
 let d=parts[0][0](x,y,z)
 for(let i=1;i<parts.length;i++)d=smin(d,parts[i][0](x,y,z),parts[i][1])
 const ax=Math.abs(x)
 if(y<1.45&&Math.abs(ax-.267)<.5)for(let l=0;l<2;l++){
  const limb=limbs[l];if(Math.abs(z-limb.z)>.5)continue
  let m=limb.parts[0](ax,y,z)
  for(let i=1;i<4;i++)m=smin(m,limb.parts[i](ax,y,z),.04)
  d=smin(d,m,.09)}
 return d
}
function gradient(p){
 const e=.004,{x,y,z}=p
 return V(sdf(x+e,y,z)-sdf(x-e,y,z),sdf(x,y+e,z)-sdf(x,y-e,z),sdf(x,y,z+e)-sdf(x,y,z-e)).normalize()
}
// punkt na skórze, idąc od punktu wewnętrznego w kierunku dir; lift odsuwa go wzdłuż normalnej
function surface(from,dir,lift=0){
 const p=from.clone(),step=dir.clone().normalize()
 let d=sdf(p.x,p.y,p.z),last=p.clone()
 for(let i=0;i<60&&d<0;i++){last.copy(p);p.addScaledVector(step,Math.max(-d,.012));d=sdf(p.x,p.y,p.z)}
 for(let i=0;i<8;i++){const m=last.clone().lerp(p,.5);if(sdf(m.x,m.y,m.z)<0)last=m;else p.copy(m)}
 const n=gradient(p)
 return {p:p.addScaledVector(n,lift),n}
}

const WHITE=0xf4eef2,PINK=0xffa6bc
function skinPainter(){
 const white=C(WHITE),shade=C(0xddd0ee),muzzle=C(0xffbcc4),blush=C(0xff8fae)
 return (x,y,z)=>{
  const c=white.clone()
  c.lerp(shade,ease(1.1,.55,y)*.5)                       // delikatny cień pod brzuchem
  c.lerp(muzzle,ease(.44,.2,Math.hypot(x,(y-1.76)*1.15,z+1.46)))
  c.lerp(blush,ease(.19,.03,Math.hypot(Math.abs(x)-.37,y-1.79,z+1.08))*.75)
  return c}
}
// Próbki pola na siatce. Daleko od powierzchni wystarcza znak z środka bloku, a model jest
// symetryczny w x, więc liczona jest tylko połowa: kilkanaście razy szybciej na telefonie.
function sample(lo,h,nx,ny,nz){
 const f=new Float32Array(nx*ny*nz),B=3,half=Math.ceil(nx/2)
 for(let bk=0;bk<nz;bk+=B)for(let bj=0;bj<ny;bj+=B)for(let bi=0;bi<half;bi+=B){
  const far=sdf(lo[0]+(bi+1)*h,lo[1]+(bj+1)*h,lo[2]+(bk+1)*h),skip=Math.abs(far)>h*3.2
  for(let k=bk;k<Math.min(nz,bk+B);k++)for(let j=bj;j<Math.min(ny,bj+B);j++)for(let i=bi;i<Math.min(half,bi+B);i++){
   const q=j*nx+k*nx*ny
   f[q+i]=f[q+nx-1-i]=skip?far:sdf(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h)}}
 return f
}
function skin(b,h){
 const n=[2*Math.ceil(.68/h)+1,Math.ceil(2.56/h)+1,Math.ceil(2.6/h)+1],lo=[-(n[0]-1)/2*h,0,-1.66]
 const [nx,ny,nz]=n,f=sample(lo,h,nx,ny,nz),stride=[1,nx,nx*ny]
 const vert=new Int32Array(nx*ny*nz).fill(-1),pos=[],norm=[],col=[],idx=[],paintAt=skinPainter()
 const corner=[0,1,2,3,4,5,6,7].map(c=>(c&1)+(c>>1&1)*nx+(c>>2&1)*nx*ny)
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  const q=i+j*nx+k*nx*ny
  let mask=0;for(let c=0;c<8;c++)if(f[q+corner[c]]<0)mask|=1<<c
  if(!mask||mask===255)continue
  let sx=0,sy=0,sz=0,count=0
  for(let c=0;c<8;c++)for(const bit of [1,2,4]){
   if(c&bit)continue
   const a=f[q+corner[c]],e=f[q+corner[c|bit]]
   if((a<0)===(e<0))continue
   const t=a/(a-e)
   sx+=(c&1)+(bit===1?t:0);sy+=(c>>1&1)+(bit===2?t:0);sz+=(c>>2&1)+(bit===4?t:0);count++}
  const p=V(lo[0]+(i+sx/count)*h,lo[1]+(j+sy/count)*h,lo[2]+(k+sz/count)*h),g=gradient(p)
  p.addScaledVector(g,-sdf(p.x,p.y,p.z))                  // dociągnięcie na powierzchnię
  vert[q]=pos.length/3;pos.push(p.x,p.y,p.z);norm.push(g.x,g.y,g.z)
  const c=paintAt(p.x,p.y,p.z);col.push(c.r,c.g,c.b)}
 for(let a=0;a<3;a++){
  const u=(a+1)%3,v=(a+2)%3,su=stride[u],sv=stride[v],at=[0,0,0]
  for(at[2]=0;at[2]<nz;at[2]++)for(at[1]=0;at[1]<ny;at[1]++)for(at[0]=0;at[0]<nx;at[0]++){
   if(at[a]>=n[a]-1||!at[u]||!at[v]||at[u]>=n[u]-1||at[v]>=n[v]-1)continue
   const q=at[0]+at[1]*nx+at[2]*nx*ny,inside=f[q]<0
   if(inside===(f[q+stride[a]]<0))continue
   const c=[vert[q-su-sv],vert[q-sv],vert[q],vert[q-su]]
   if(!inside)c.reverse()
   idx.push(c[0],c[1],c[2],c[0],c[2],c[3])}}
 put(b,geometry(pos,norm,col,idx))
}

// --- głowa: oczy, nozdrza, uśmiech, uszy, róg
// Zwraca układy obu oczu (dla powiek) i zakresy rzęs w worku gloss.
function face(matte,gloss,shine){
 const head=V(0,1.99,-.83),dark=C(0x3a1538),eyes=[]
 for(const s of [-1,1]){
  // oko: wypukła kopułka w układzie (bok, góra, przód) przyklejona do głowy
  const {p,n}=surface(head,V(s*.68,.04,-.73))
  const front=n.clone().lerp(V(s*.35,0,-1).normalize(),.25).normalize()
  const right=V().crossVectors(V(0,1,0),front).normalize(),up=V().crossVectors(front,right)
  const rx=.125,ry=.158,rz=.075,centre=p.clone().addScaledVector(front,-.022)
  const at=(x,y,z)=>centre.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(front,z)
  const dome=(x,y)=>rz*Math.sqrt(Math.max(0,1-(x/rx)**2-(y/ry)**2))
  // pierścienie podwojone na granicach kolorów: źrenica, tęczówka, obwódka, białko
  const rings=[[0,0x12061c],[.25,0x12061c],[.5,0x12061c],[.5,0x6a46c8],[.66,0x6a46c8],[.79,0x5536a8],[.79,0x2a1040],[.9,0x2a1040],[.9,0xfbf6ff],[1,0xfbf6ff],[1.04,0xfbf6ff]]
  grid(gloss,rings.length-1,24,(u,a,i)=>{
   const [r,hex]=rings[i],x=Math.cos(a)*r*rx,y=Math.sin(a)*r*ry,c=C(hex)
   if(hex===0x6a46c8||hex===0x5536a8)c.lerp(C(0x63d6f0),ease(.1,-.9,Math.sin(a))*.85) // jaśniejszy dół tęczówki
   return [at(x,y,r>1?-.03:dome(x,y)),c]})
  for(const [x,y,r] of [[-.04,.058,.039],[.045,-.052,.018]]){
   const m=new T.Matrix4().compose(at(x,y,dome(x,y)),new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front)),V(r,r*1.12,r*.45))
   put(shine,new T.SphereGeometry(1,8,6),C(0xffffff),m)}
  // powieka, kreska i rzęsy; znak "o" to zewnętrzny kącik
  const o=Math.sign(right.dot(V(s,0,0)))
  const arc=(grow,lift,from,to)=>[0,1,2,3,4,5].map(i=>{
   const a=from+(to-from)*i/5,x=Math.cos(a)*rx*grow*o,y=Math.sin(a)*ry*grow
   return at(x,y,dome(x*.9,y*.9)+lift)})
  sweep(matte,arc(1.14,.001,.16*Math.PI,.86*Math.PI),{out:front,radius:u=>.012+.02*Math.sin(u*Math.PI),flat:.8,color:C(0xe3c6e4),seg:10,around:6})
  const lashes=gloss.pos.length/3
  sweep(gloss,arc(1.02,.012,.08*Math.PI,.86*Math.PI),{out:front,radius:u=>.008+.01*Math.sin(u*Math.PI),color:dark,seg:10,around:5})
  for(const [a,len] of [[.16,.085],[.27,.09],[.38,.075]]){
   const ang=a*Math.PI,x=Math.cos(ang)*rx*o,y=Math.sin(ang)*ry,root=at(x,y,dome(x*.9,y*.9)+.012)
   const dir=right.clone().multiplyScalar(Math.cos(ang)*o).addScaledVector(up,Math.sin(ang)*.7)
   sweep(gloss,[root,root.clone().addScaledVector(dir,len*.6).addScaledVector(front,.022),root.clone().addScaledVector(dir,len).addScaledVector(up,len*.5).addScaledVector(front,.02)],
    {out:front,radius:u=>.014*(1-u)+.002,color:dark,seg:5,around:5})}
  eyes.push({side:s<0?'L':'R',o,at,dome,right,up,front,rx,ry,lashes:[lashes,gloss.pos.length/3]})
  // nozdrze
  const nose=surface(V(0,1.8,-1.35),V(s*.5,.2,-.86))
  const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),nose.n)
  put(gloss,new T.SphereGeometry(1,10,7),C(0xb2527a),new T.Matrix4().compose(nose.p.addScaledVector(nose.n,-.004),q,V(.03,.042,.014)))
 }
 const mouth=[-.62,-.4,-.14,.14,.4,.62].map(x=>surface(V(0,1.78,-1.33),V(x,-.5+.42*x*x,-.8),.004).p)
 sweep(gloss,mouth,{out:(t,p)=>gradient(p),radius:u=>.004+.012*Math.sin(u*Math.PI),flat:.6,color:C(0xa8416c),seg:14,around:5})
 return eyes
}
// Powieki i kreski zamkniętych oczu, każde na swojej kości. Otwarte oko: powieka zwinięta
// w górnej krawędzi (skala 0), kreski schowane w gałce ocznej. Animacją steruje eye().
function eyelids(matte,gloss,rig,eyes){
 const lid=C(WHITE).lerp(C(0xd7b6e6),.1),edge=C(0xe2c6e8),dark=C(0x3a1538)
 for(const e of eyes){
  const {side,o,at,dome,right,up,front,rx,ry}=e
  const turn=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front))
  rig.eyeBone('lid'+side,at(0,ry*1.1,-.012),turn)
  for(const name of ['lash','shut','glad'])rig.eyeBone(name+side,at(0,0,0),turn)
  rebind(gloss,...e.lashes,rig.id['lash'+side])
  let from=matte.pos.length/3
  grid(matte,7,22,(u,a)=>{
   const x=Math.cos(a)*u*rx*1.1,y=Math.sin(a)*u*ry*1.1
   return [at(x,y,dome(x*.9,y*.9)+.027-(u>.99?.018:0)),lid.clone().lerp(edge,ease(.75,1,u))]})
  bindSkin(matte,from,(x,y,z,add)=>add(rig.id['lid'+side],1))
  // ⌣ przy mrugnięciu, ∩ przy radości; po trzy rzęsy w zewnętrznym kąciku
  for(const [name,bend] of [['shut',1],['glad',-1]]){
   from=gloss.pos.length/3
   const point=(k,lift)=>{const x=k*rx*.86,y=(k*k-.55)*ry*.4*bend;return at(x,y,dome(x,y)+lift)}
   sweep(gloss,[-1,-.6,-.2,.2,.6,1].map(k=>point(k,.044)),{out:front,radius:u=>.01+.016*Math.sin(u*Math.PI),flat:.7,color:dark,seg:12,around:5})
   for(const [k,dx,dy] of [[.98,.055,.035],[.78,.05,-.012*bend],[.55,.03,-.04*bend]]){
    const root=point(k*o,.044),tip=root.clone().addScaledVector(right,dx*o).addScaledVector(up,dy).addScaledVector(front,-.012)
    sweep(gloss,[root,root.clone().lerp(tip,.5).addScaledVector(front,.008),tip],{out:front,radius:u=>.011*(1-u)+.002,color:dark,seg:4,around:5})}
   bindSkin(gloss,from,(x,y,z,add)=>add(rig.id[name+side],1))}
 }
}
function ears(matte,rig){
 const white=C(WHITE),pink=C(PINK)
 for(const s of [-1,1]){
  const q=new T.Quaternion().setFromEuler(new T.Euler(-.08,s*-.25,s*-.42)),base=V(s*.27,2.3,-.72)
  const from=matte.pos.length/3
  grid(matte,10,16,(u,a)=>{
   const w=.135*Math.pow(1-u*u,.75)*(.8+.35*Math.sin(Math.PI*u*.8))+.004,cx=Math.cos(a),cz=Math.sin(a)
   const inner=cz<0?1-cx*cx:0                              // przednia ścianka jest wklęsła i różowa
   const p=V(cx*w,u*.38,cz*w*.58+inner*w*.62-u*u*.04).applyQuaternion(q).add(base)
   return [p,white.clone().lerp(pink,ease(.35,.75,inner)*ease(1,.8,u)*ease(0,.2,u))]})
  bindSkin(matte,from,(x,y,z,add,k)=>{
   const w=ease(0,.35,Math.floor(k/16)/10);add(rig.id.head,1-w);add(rig.id[s<0?'earL':'earR'],w)})}
}
function horn(gloss){
 const base=surface(V(0,1.99,-.83),V(0,.88,-.47)).p.add(V(0,-.05,.025))
 const axis=V(0,.9,-.43).normalize(),side=V(1,0,0),front=V().crossVectors(side,axis)
 const deep=C(0xffa800),light=C(0xffec9a),len=.64
 grid(gloss,30,14,(u,a)=>{
  const twist=a*2-u*22,ridge=.5+.5*Math.cos(twist)                // dwa zwoje spirali
  const r=(.098*(1-u)+.006)*(.83+.22*Math.pow(ridge,.6))*(u>.999?0:1)
  const p=base.clone().addScaledVector(axis,u*len).addScaledVector(side,Math.cos(a)*r).addScaledVector(front,Math.sin(a)*r)
  return [p,deep.clone().lerp(light,ridge*.8+u*.2)]})
}

// --- grzywa i grzywka
const RAINBOW=[0xff5c9d,0xff9a3c,0xffd93d,0x5fd98a,0x45c3f7,0xa978f5]
// weigh(x,y,z,dodaj,u) przypisuje wierzchołki kosmyka do kości; u biegnie od nasady do końca
function lock(b,points,width,hex,out,seg,weigh){
 const base=C(hex),tip=base.clone().lerp(C(0xffffff),.3),from=b.pos.length/3
 sweep(b,points,{out,flat:.5,seg,around:7,color:(u,a)=>base.clone().lerp(tip,ease(.35,1,u)*.8+Math.max(0,Math.sin(a))*.14),
  radius:u=>width*(u<.25?.55+.45*Math.sin(u/.25*Math.PI/2):Math.pow(Math.max(0,Math.cos((u-.25)/.75*Math.PI/2)),1.15))+.007*(u<.999)})
 bindSkin(b,from,(x,y,z,add,k)=>weigh(x,y,z,add,Math.floor(k/7)/seg))
}
function mane(hair,rig){
 // grzbiet od czubka głowy po kłąb: punkt wewnętrzny i kierunek na zewnątrz
 const crest=[[V(0,2.05,-.86),V(0,1,-.12)],[V(0,2.03,-.82),V(0,1,.45)],[V(0,1.97,-.8),V(0,.52,.86)],[V(0,1.76,-.72),V(0,.18,1)],[V(0,1.52,-.66),V(0,.45,.9)],[V(0,1.22,-.42),V(0,.86,.5)]]
 const ridge=s=>{
  const x=clamp01(s)*(crest.length-1),i=Math.min(crest.length-2,Math.floor(x)),t=x-i
  return [crest[i][0].clone().lerp(crest[i+1][0],t),crest[i][1].clone().lerp(crest[i+1][1],t).normalize()]}
 // punkt nad skórą: s wzdłuż grzbietu, angle w bok od grzbietu (dodatni = prawa strona)
 const on=(s,angle,lift)=>{
  const [from,up]=ridge(s),dir=up.multiplyScalar(Math.cos(angle)).add(V(Math.sin(angle),0,0))
  return surface(from,dir,lift).p}
 // grubość kosmyka: od osi głowy i szyi na zewnątrz (tańsze niż gradient pola)
 const out=(t,p)=>V(p.x,p.y-Math.max(1.2,Math.min(2,p.y-.15)),p.z+.72)
 const chain=(k,hold)=>(x,y,z,add,u)=>skinMane(rig,k,u,x,y,z,add,hold)
 const strand=(s,angle,slide,width,hex,lift)=>{
  const side=Math.sign(angle),end=on(s+slide,angle,lift+.05)
  lock(hair,[on(s-.06,-.12*side,-.03),on(s,angle*.25,lift+.02),on(s+slide*.35,angle*.65,lift+.025),on(s+slide*.7,angle*.92,lift+.03),end,
   end.clone().add(V(.04*side,-.12,.05)),end.clone().add(V(.08*side,-.15,.17)),end.clone().add(V(.11*side,-.06,.23))],
   width,hex,out,18,chain(Math.min(3,Math.floor((s+slide*.7)*4)),side<0?.15:1))} // kość wg miejsca, gdzie kosmyk wisi
 // kosmyki spływają w dół i do tyłu po prawej stronie szyi; dwa kolory na każdym odcinku
 for(let i=0;i<12;i++){
  const s=.03+i*.066,hex=RAINBOW[i>>1],odd=i%2
  strand(s,odd?1.36:.98,.22+.04*odd,.118-.012*odd,hex,.022+.012*odd+.003*i)}
 for(let i=0;i<3;i++)strand(.14+i*.22,-.62,.13,.075,RAINBOW[i*2+1],.012)
 // grzywka: trzy loki spomiędzy uszu, za rogiem, odgarnięte nad prawe oko
 const head=V(0,1.99,-.83)
 const p=(x,y,z,l=.05)=>surface(head,V(x,y,z),l).p
 for(const [hex,w,path] of [
  [RAINBOW[0],.1,[p(-.02,1,.05,-.02),p(.08,1,-.36,.08),p(.3,.84,-.56,.08),p(.55,.66,-.56,.08),p(.72,.6,-.4,.1),p(.68,.72,-.34,.13)]],
  [RAINBOW[1],.09,[p(0,1,.12,-.02),p(.2,1,-.14,.1),p(.5,.86,-.3,.08),p(.78,.62,-.24,.07),p(.88,.46,-.08,.1),p(.84,.55,0,.14)]],
  [RAINBOW[5],.08,[p(.02,1,-.05,-.02),p(-.14,1,-.34,.07),p(-.36,.82,-.48,.06),p(-.56,.68,-.38,.07),p(-.66,.72,-.22,.11)]],
 ])lock(hair,path,w,hex,out,13,chain(4,path[path.length-1].x<0?.15:1))
}
// oś ogona we współrzędnych względem jego nasady TAIL_OFFSET
const tailAxis=()=>new T.CatmullRomCurve3([V(0,.13,-.05),V(0,.36,.23),V(0,.29,.52),V(0,0,.69),V(0,-.31,.75),V(0,-.5,.92),V(0,-.43,1.08)])
function tailLocks(hair,rig){
 // pióropusz: kosmyki oplatają wspólną oś
 const axis=tailAxis()
 const swell=u=>.04+.19*Math.sin(Math.PI*Math.min(1,u*.86))
 const strand=(angle,spread,from,to,width,hex,twist,seg)=>{
  const pts=[]
  for(let i=0;i<7;i++){
   const u=from+(to-from)*i/6,p=axis.getPoint(u),d=axis.getTangent(u),side=V(1,0,0),top=V().crossVectors(d,side).normalize()
   const a=angle+twist*u,r=swell(u)*spread*ease(0,.12,u)
   pts.push(p.addScaledVector(side,Math.sin(a)*r*1.25).addScaledVector(top,Math.cos(a)*r))}
  const first=hair.pos.length/3
  lock(hair,pts,width,hex,(t,p)=>p.clone().sub(axis.getPoint(Math.min(1,t*to))),seg,(x,y,z,add,u)=>skinTail(rig,from+(to-from)*u,add))
  for(let k=first;k<hair.pos.length/3;k++)for(let j=0;j<3;j++)hair.pos[k*3+j]+=TAIL_OFFSET[j]}
 // kolory po kolei od lewej do prawej; krótsze kosmyki w tych samych kolorach dodają puszystości
 for(let i=0;i<6;i++)strand((i-2.5)*.7,1,0,i%2?1:.94,.138,RAINBOW[i],.12,20)
 for(let i=0;i<6;i++)strand((i-2.5)*.9+.2,1.55,.06,.6+.11*(i%3),.08,RAINBOW[i],.2,15)
}

// --- chusta: pas materiału dookoła szyi, węzeł i dwa krótkie końce
function scarf(matte){
 const teal=C(0x20c7b8),deep=C(0x10a39d),mid=V(0,1.43,-.57)
 const axis=V(0,.82,-.57).normalize(),side=V(1,0,0),front=V().crossVectors(axis,side)
 if(front.z>0)front.negate()
 const around=(a,lift)=>surface(mid.clone().addScaledVector(axis,-.05*Math.cos(a)),side.clone().multiplyScalar(Math.sin(a)).addScaledVector(front,Math.cos(a)),lift).p
 const ring=[];for(let i=0;i<24;i++)ring.push(around(i/24*Math.PI*2,.018))
 sweep(matte,ring,{closed:true,seg:40,around:10,flat:.32,out:(t,p)=>gradient(p),radius:()=>.09,
  color:(u,a)=>teal.clone().lerp(deep,Math.max(0,Math.sin(a*2+u*40))*.35+(Math.cos(a)>.75?.6:0))})
 const knot=around(.55,.055),n=gradient(knot)
 put(matte,new T.SphereGeometry(1,12,9),teal,new T.Matrix4().compose(knot,new T.Quaternion().setFromUnitVectors(V(0,0,1),n),V(.085,.075,.06)))
 for(const [a,len] of [[.3,.3],[.95,.25]]){
  const end=surface(V(0,knot.y-len,knot.z+.3),V(Math.sin(a),0,-Math.cos(a)),.045).p
  sweep(matte,[knot,knot.clone().lerp(end,.5).addScaledVector(n,.07),end],{out:n,flat:.22,seg:8,around:8,
   radius:u=>(.035+.045*u)*(u>.999?0:1),color:u=>teal.clone().lerp(deep,u>.72&&u<.88?.9:u*.3)})}
}

// --- różowe kopytka; podeszwa leży na y=0
function hoof(b,x,z){
 const pink=C(0xff5aa8),light=C(0xff9ccc),from=b.pos.length/3
 const curve=new T.CatmullRomCurve3(HOOF_PROFILE.map(([r,y])=>V(r,y,0)),false,'centripetal')
 grid(b,16,14,(u,a)=>{
  const q=curve.getPoint(u),r=Math.max(0,q.x),y=Math.max(0,q.y)
  return [V(x+Math.cos(a)*r,y,z+Math.sin(a)*r),pink.clone().lerp(light,ease(.16,.22,y))]})
 return from
}

// --- tryb uproszczony: ręcznie dobrane elipsy [x,y,z,szerokość,wysokość,kolor,obrót]
function liteModel(body,tail){
 const add=(g,list)=>{for(const [x,y,z,a,b,col,angle=0] of list)liteParts.push({group:g,center:V(x,y,z),r:[a,b],col,a:angle})}
 const white='#fdf6f8',rose='#ffc1cc',hex=i=>'#'+RAINBOW[i].toString(16).padStart(6,'0')
 add(body,[
  [0,1.03,.05,.52,.45,white],[0,1.12,.38,.47,.46,white],[0,1.1,-.35,.43,.45,white],
  [0,1.36,-.55,.29,.36,white],[0,1.62,-.67,.26,.34,white],[0,1.43,-.57,.33,.11,'#20c7b8'],[.24,1.25,-.8,.07,.17,'#20c7b8',-.3],
  [0,1.99,-.83,.47,.45,white],[0,1.8,-1.3,.27,.22,rose]])
 for(const s of [-1,1])add(body,[
  [s*.33,2.43,-.72,.11,.22,white,s*.42],[s*.33,2.43,-.76,.06,.15,'#ffa6bc',s*.42],
  [s*.37,2,-1.14,.12,.155,'#2a1040'],[s*.4,2.065,-1.2,.04,.045,'#ffffff'],[s*.36,1.79,-1.15,.09,.055,'#ff9fba'],[s*.1,1.82,-1.57,.028,.034,'#b2527a']])
 for(let i=0;i<4;i++)add(body,[[0,2.4+i*.12,-1.05-i*.055,.085-i*.019,.085-i*.008,i%2?'#ffe27a':'#ffb012']])
 for(let i=0;i<6;i++){
  const y=2.43-i*.18,z=-.66+[0,.17,.26,.27,.3,.4][i]
  add(body,[[.1,y,z,.17,.14,hex(i),.5],[.25,y-.13,z+.05,.12,.16,hex(i),-.4]])
  const x=(i-2.5)*.1
  add(tail,[[x*.6,.2,.2,.12,.17,hex(i)],[x,.17,.52,.13,.19,hex(i)],[x*1.25,-.15,.7,.12,.2,hex(i)],[x*1.4,-.47,.84,.09,.14,hex(i)]])}
}

// Zwraca szkielet (null w trybie uproszczonym). W legs trafiają cztery nogi: LP, LT, PP, PT.
function unicornModel(pony,body,tail,legs,lite){
 if(lite){
  for(const s of [-1,1])for(const f of [-1,1])legs.push(group(pony,s*.267,.91,f*.46))
  liteModel(body,tail)
  for(const l of legs){obj(l,sphere,0xfdf6f8,0,-.335,0,.163,.464,.167);obj(l,cyl,0xff5aa8,0,-.79,0,.171,.22,.174)}
  return null}
 const rig=ponyRig(pony)
 const std=roughness=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness:0})
 const matte=bag(),hair=bag(),gloss=bag(),shine=bag()
 const rigid=(b,from,bone)=>bindSkin(b,from,(x,y,z,add)=>add(rig.id[bone],1))
 const count=b=>b.pos.length/3
 const onSkin=(b,from)=>bindSkin(b,from,(x,y,z,add)=>skinBody(rig,x,y,z,add))
 skin(matte,.052);onSkin(matte,0);ears(matte,rig)
 let from=count(matte);scarf(matte);onSkin(matte,from)
 from=count(matte);const eyes=face(matte,gloss,shine);horn(gloss)
 rigid(matte,from,'head');rigid(gloss,0,'head');rigid(shine,0,'head')
 eyelids(matte,gloss,rig,eyes)
 mane(hair,rig);tailLocks(hair,rig)
 for(let i=0;i<4;i++)rigid(gloss,hoof(gloss,i<2?-.267:.267,i%2?.46:-.46),'hoof'+i)
 skinnedMesh(rig,matte,std(.72));skinnedMesh(rig,hair,std(.5));skinnedMesh(rig,gloss,std(.22))
 skinnedMesh(rig,shine,new T.MeshBasicMaterial({color:0xffffff,vertexColors:true}))
 for(let i=0;i<4;i++)legs.push(rig.bones[rig.id['upper'+i]])
 return rig
}

// --- pulchna gwiazdka: zaokrąglony obrys i wypukły przekrój po obu stronach
function starGeometry(){
 const corner=i=>{const a=i*Math.PI/5,r=i%2?.34:.68;return new T.Vector2(Math.sin(a)*r,Math.cos(a)*r)}
 const outline=[]
 for(let i=0;i<10;i++){
  const p=corner(i),round=i%2?.24:.3
  const from=p.clone().lerp(corner((i+9)%10),round),to=p.clone().lerp(corner((i+1)%10),round)
  const curve=new T.QuadraticBezierCurve(from,p,to)
  for(let j=0;j<5;j++)outline.push(curve.getPoint(j/4))}
 const n=outline.length,rings=[1,.95,.84,.66,.44,.22],pos=[],idx=[]
 const add=(x,y,z)=>pos.push(x,y,z)/3-1
 const rim=outline.map(p=>add(p.x,p.y,0))
 for(const side of [1,-1]){
  const loops=rings.map((s,r)=>r?outline.map(p=>add(p.x*s,p.y*s,side*.17*Math.sqrt(1-Math.pow(s,2.4)))):rim)
  const centre=add(0,0,side*.17)
  const tri=(a,b,c)=>side>0?idx.push(a,c,b):idx.push(a,b,c)
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   for(let r=0;r<rings.length-1;r++){
    tri(loops[r][i],loops[r][j],loops[r+1][i]);tri(loops[r+1][i],loops[r][j],loops[r+1][j])}
   tri(loops[rings.length-1][i],loops[rings.length-1][j],centre)}}
 return geometry(pos,null,null,idx)
}
