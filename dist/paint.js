'use strict'
// Faktury malowane w kodzie pociągnięciami pędzla (Canvas 2D): bez pobierania plików, działają
// z file://. Każda jest bezszwowa i ma własne ziarno (nie rnd()). Bez canvasu (test w Node)
// powstają jednopikselowe zaślepki.

// Rzeźba powierzchni (mapy normalnych): z wysokości malowanej w kodzie liczy nachylenie wzdłuż u i v,
// zapisane w dwóch bajtach wokół 128 (kafel bez szwów). height: tablica w*h w zakresie 0..1.
function slopesFrom(height,w,h,strength,smooth=1){
 let a=Float32Array.from(height),b=new Float32Array(w*h)
 for(let pass=0;pass<smooth;pass++)for(const [dx,dy] of [[1,0],[0,1]]){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)
   b[y*w+x]=(a[((y-dy+h)%h)*w+(x-dx+w)%w]+a[y*w+x]*2+a[((y+dy)%h)*w+(x+dx)%w])/4
  const t=a;a=b;b=t}
 const out=new Uint8Array(w*h*2)
 for(let y=0;y<h;y++){
  const up=((y+1)%h)*w,down=((y-1+h)%h)*w
  for(let x=0;x<w;x++){
   const gx=(a[y*w+(x+1)%w]-a[y*w+(x-1+w)%w])*strength,gy=(a[up+x]-a[down+x])*strength
   out[(y*w+x)*2]=128+Math.max(-127,Math.min(127,gx*127));out[(y*w+x)*2+1]=128+Math.max(-127,Math.min(127,gy*127))}}
 return out
}

// size: 1 pełne faktury, .5 dla słabszych telefonów
function paintTextures(size=1){
 const T=THREE,TAU=Math.PI*2
 const blank=()=>{const t=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);t.needsUpdate=true;return t}
 // dane do próbkowania z powtarzaniem i mipmapami (szczegóły brył, mapy nachyleń)
 const tiled=t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
 if(typeof document==='undefined'||!document.createElement){
  const flat=new T.DataArrayTexture(new Uint8Array(5*4).fill(128),1,1,5);flat.needsUpdate=true
  return {grass:blank(),path:blank(),detail:blank(),leaves:blank(),decals:blank(),cloud:blank(),bed:blank(),sky:blank(),made:false,
   relief:{layers:flat,path:blank(),waves:blank()}}}

 const seeded=n=>()=>(n=n*16807%2147483647)/2147483647
 const surface=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d',{willReadFrequently:true})]}
 const rgb=(r,g,b,a=1)=>`rgba(${r|0},${g|0},${b|0},${a})`
 // rysuje kształt także po drugiej stronie krawędzi, żeby faktura się sklejała
 function wrap(x,y,reach,w,h,draw){
  for(const dx of [-w,0,w])for(const dy of [-h,0,h])
   if(x+dx>-reach&&x+dx<w+reach&&y+dy>-reach&&y+dy<h+reach)draw(x+dx,y+dy)
 }
 // pociągnięcie pędzla: wygięta kreska o zwężonych końcach
 function stroke(g,x,y,angle,len,width,color,bend=0){
  const c=Math.cos(angle),s=Math.sin(angle)
  g.fillStyle=color;g.beginPath()
  g.moveTo(x-c*len/2,y-s*len/2)
  g.quadraticCurveTo(x-s*(width/2+bend),y+c*(width/2+bend),x+c*len/2,y+s*len/2)
  g.quadraticCurveTo(x+s*(width/2-bend),y-c*(width/2-bend),x-c*len/2,y-s*len/2)
  g.fill()
 }
 function dab(g,x,y,rx,ry,color,angle=0){g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);g.fill()}
 // miękka plama: duże zróżnicowanie tonów pod spodem
 function wash(g,x,y,r,color){
  const grad=g.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,color);grad.addColorStop(1,color.replace(/[\d.]+\)$/,'0)'))
  g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)
 }
 function texture(canvas,{colour=false,repeat=true}={}){
  const t=new T.CanvasTexture(canvas)
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
  if(colour)t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4;return t
 }
 // liść: szpic, dwa boki, jasny nerw i cień od spodu
 function leaf(g,x,y,angle,len,wide,light,dark){
  g.save();g.translate(x,y);g.rotate(angle)
  const grad=g.createLinearGradient(0,-wide,0,wide)
  grad.addColorStop(0,light);grad.addColorStop(1,dark)
  g.fillStyle=grad;g.beginPath();g.moveTo(-len/2,0)
  g.quadraticCurveTo(-len*.1,-wide,len/2,0);g.quadraticCurveTo(-len*.1,wide,-len/2,0);g.fill()
  g.strokeStyle='rgba(255,255,255,.45)';g.lineWidth=Math.max(.7,wide*.12);g.beginPath();g.moveTo(-len*.4,0);g.quadraticCurveTo(0,-wide*.15,len*.38,0);g.stroke()
  g.restore()
 }

 // --- trawa: mnożnik barwy (szary 128 = bez zmian), źdźbła, jasne i chłodne plamy, koniczyna ---
 function grass(){
  const S=512*size,k=size,[c,g]=surface(S),r=seeded(1213)
  g.fillStyle=rgb(128,128,128);g.fillRect(0,0,S,S)
  const washes=[[158,150,92],[92,124,126],[138,156,108],[104,120,100],[150,140,110]]
  for(let i=0;i<46;i++){const col=washes[i%5],x=r()*S,y=r()*S,rad=(40+r()*80)*k
   wrap(x,y,rad,S,S,(a,b)=>wash(g,a,b,rad,rgb(...col,.5)))}
  const blades=[[176,174,108],[82,108,100],[152,176,112],[108,128,94],[190,190,128],[96,122,118]]
  for(let i=0;i<3000;i++){
   const x=r()*S,y=r()*S,col=blades[(r()*6)|0],angle=-Math.PI/2+(r()-.5)*1.5,len=(7+r()*15)*k,width=(1.6+r()*2.2)*k,bend=(r()-.5)*5*k
   wrap(x,y,len,S,S,(a,b)=>stroke(g,a,b,angle,len,width,rgb(...col,.62),bend))}
  // koniczyna w kępach: trzy serduszka z jasnym łukiem
  for(let p=0;p<11;p++){
   const cx=r()*S,cy=r()*S
   for(let i=0;i<13;i++){
    const x=cx+(r()-.5)*62*k,y=cy+(r()-.5)*62*k,rad=(4.2+r()*3)*k,turn=r()*TAU,light=r()<.5
    wrap(x,y,rad*3,S,S,(a,b)=>{
     for(let n=0;n<3;n++){const t=turn+n*TAU/3,px=a+Math.cos(t)*rad,py=b+Math.sin(t)*rad
      dab(g,px+1.4*k,py+1.8*k,rad*.95,rad*.78,rgb(60,90,80,.45),t)
      dab(g,px,py,rad*.95,rad*.78,light?rgb(150,178,124,.95):rgb(112,152,108,.95),t)
      dab(g,px+Math.cos(t)*rad*.15,py+Math.sin(t)*rad*.15,rad*.28,rad*.5,rgb(186,204,160,.55),t+Math.PI/2)}})}}
  // drobne jasne i żółte kwiatuszki
  for(let i=0;i<150;i++){const x=r()*S,y=r()*S,col=r()<.6?[230,232,214]:[226,204,96],rad=(1.3+r()*1.4)*k
   wrap(x,y,6,S,S,(a,b)=>dab(g,a,b,rad,rad,rgb(...col,.85)))}
  return texture(c)
 }

 // --- ścieżka: ciepły piasek, ślady pędzla, kamyki, wydeptane pasy (pełne kolory) ---
 let pathHeight=null
 function path(){
  const S=512*size,k=size,[c,g]=surface(S),r=seeded(2707)
  const [,hg]=surface(S),bumps=seeded(811) // wysokość do mapy normalnych: koleiny, żwir, kamyki
  hg.fillStyle=rgb(120,120,120);hg.fillRect(0,0,S,S)
  for(let i=0;i<70;i++){const x=bumps()*S,y=bumps()*S,rad=(20+bumps()*50)*k,v=bumps()<.5?85:158
   wrap(x,y,rad,S,S,(a,b)=>wash(hg,a,b,rad,rgb(v,v,v,.5)))}
  for(const u of [.3,.7])for(let y=0;y<S;y+=8*k){ // dwie płytkie, wydeptane koleiny
   const x=(u+Math.sin(y/S*TAU*2+u*9)*.018)*S
   wrap(x,y,40*k,S,S,(a,b)=>wash(hg,a,b,36*k,'rgba(70,70,70,0.16)'))}
  for(let i=0;i<2200;i++){const x=bumps()*S,y=bumps()*S,rad=(.8+bumps()*1.4)*k,v=bumps()<.35?94:174 // częściej ziarenka niż dołki
   wrap(x,y,6,S,S,(a,b)=>dab(hg,a,b,rad,rad,rgb(v,v,v,.6)))}
  g.fillStyle='#eec084';g.fillRect(0,0,S,S)
  const washes=[[252,216,156],[222,158,96],[244,198,140],[214,150,104],[255,228,172]]
  for(let i=0;i<60;i++){const col=washes[i%5],x=r()*S,y=r()*S,rad=(34+r()*70)*k
   wrap(x,y,rad,S,S,(a,b)=>wash(g,a,b,rad,rgb(...col,.5)))}
  // dwa jaśniejsze, ubite pasy, którymi najczęściej się biegnie
  for(let i=0;i<340;i++){const u=(i%2?.3:.7)+Math.sin(i*.37)*.015+(r()-.5)*.1,y=r()*S,len=(16+r()*34)*k
   wrap(u*S,y,len,S,S,(a,b)=>stroke(g,a,b,Math.PI/2+(r()-.5)*.2,len,(4+r()*7)*k,rgb(255,229,178,.3)))}
  const dabs=[[250,212,150],[218,152,92],[236,180,120],[255,232,186],[200,138,96]]
  for(let i=0;i<2200;i++){
   const x=r()*S,y=r()*S,col=dabs[(r()*5)|0],angle=Math.PI/2+(r()-.5)*1.3,len=(5+r()*18)*k,width=(1.5+r()*4)*k
   wrap(x,y,len,S,S,(a,b)=>stroke(g,a,b,angle,len,width,rgb(...col,.42),(r()-.5)*3*k))}
  for(let i=0;i<1500;i++){const x=r()*S,y=r()*S
   dab(g,x,y,(.7+r())*k,(.7+r())*k,r()<.5?rgb(160,104,70,.4):rgb(255,240,206,.55))}
  // kamyki: cień, bryłka, światło od góry
  const stones=[[226,196,160],[198,164,138],[240,220,186],[186,158,150],[212,170,128]]
  for(let i=0;i<150;i++){
   const edge=r()<.5,x=(edge?(r()<.5?.04+r()*.13:.83+r()*.13):r())*S,y=r()*S
   const rx=(edge?3+r()*6:2+r()*3.6)*k,ry=rx*(.6+r()*.25),turn=(r()-.5)*1.6,col=stones[(r()*5)|0]
   wrap(x,y,rx*2,S,S,(a,b)=>{
    for(const [s,v] of [[1.15,140],[.95,178],[.72,208],[.45,232]])dab(hg,a,b,rx*s,ry*s,rgb(v,v,v),turn) // obły kamyk
    dab(g,a+rx*.2,b+ry*.55,rx*1.08,ry,rgb(150,94,60,.45),turn)
    dab(g,a,b,rx,ry,rgb(...col),turn)
    dab(g,a-rx*.18,b-ry*.28,rx*.52,ry*.4,rgb(255,248,226,.75),turn)})}
  // DataTexture nie odwraca wierszy jak płótno (flipY), więc wysokość trzeba odwrócić, by trafiała w barwę
  const level=grey(hg,S);pathHeight=new Float32Array(S*S)
  for(let y=0;y<S;y++)pathHeight.set(level.subarray((S-1-y)*S,(S-y)*S),y*S)
  return texture(c,{colour:true})
 }

 // jasność płótna jako wysokość 0..1
 const grey=(g,S)=>{const d=g.getImageData(0,0,S,S).data,out=new Float32Array(S*S);for(let i=0;i<S*S;i++)out[i]=d[i*4]/255;return out}

 // --- mur zamku: ciosy kamienne i spoiny; barwa (mnożnik) i osobno wysokość ---
 function blocks(S){
  const k=S/256,[,g]=surface(S),[,h]=surface(S),r=seeded(3571)
  g.fillStyle=rgb(92,92,92);g.fillRect(0,0,S,S);h.fillStyle=rgb(40,40,40);h.fillRect(0,0,S,S)
  const stone=(ctx,x,y,w,hh,round,color)=>{ctx.fillStyle=color;ctx.beginPath()
   ctx.moveTo(x+round,y);ctx.lineTo(x+w-round,y);ctx.quadraticCurveTo(x+w,y,x+w,y+round);ctx.lineTo(x+w,y+hh-round)
   ctx.quadraticCurveTo(x+w,y+hh,x+w-round,y+hh);ctx.lineTo(x+round,y+hh);ctx.quadraticCurveTo(x,y+hh,x,y+hh-round)
   ctx.lineTo(x,y+round);ctx.quadraticCurveTo(x,y,x+round,y);ctx.fill()}
  const rows=4,high=S/rows,gap=5*k
  for(let row=0;row<rows;row++){
   const y=row*high,widths=[.9+r()*.4,.9+r()*.5,.8+r()*.4],sum=widths[0]+widths[1]+widths[2]
   let x=(row%2?.17:0)*S+r()*14*k
   for(const part of widths){
    const w=part/sum*S,v=118+r()*74,lift=185+r()*40
    for(const dx of [-S,0,S]){
     stone(g,x+dx+gap/2,y+gap/2,w-gap,high-gap,9*k,rgb(v,v,v))
     for(const [inset,level] of [[0,.62],[2.5,.82],[5,.94],[9,1]]) // zaokrąglone krawędzie ciosu
      stone(h,x+dx+gap/2+inset*k,y+gap/2+inset*k,w-gap-inset*2*k,high-gap-inset*2*k,9*k,rgb(lift*level,lift*level,lift*level))}
    for(let i=0;i<46;i++){const px=x+gap+r()*(w-gap*2),py=y+gap+r()*(high-gap*2),len=(5+r()*14)*k,light=r()<.5,angle=(r()-.5)*.8
     wrap(px,py,len,S,S,(a,b)=>{stroke(g,a,b,angle,len,(2+r()*5)*k,rgb(light?215:80,light?215:80,light?215:80,.35))
      dab(h,a,b,(2+r()*4)*k,(1.5+r()*3)*k,light?'rgba(255,255,255,.16)':'rgba(0,0,0,.18)')})}
    x+=w}}
  return {albedo:grey(g,S),height:grey(h,S)}
 }

 // --- dno rzeki widoczne przez wodę: piasek ze zmarszczkami, otoczaki i kępy glonów ---
 function bed(){
  const S=256*size,k=size,[c,g]=surface(S),r=seeded(6151)
  g.fillStyle=rgb(212,188,138);g.fillRect(0,0,S,S)
  for(let i=0;i<60;i++){const x=r()*S,y=r()*S,rad=(16+r()*40)*k,light=r()<.5
   wrap(x,y,rad,S,S,(a,b)=>wash(g,a,b,rad,light?rgb(244,224,176,.5):rgb(160,132,92,.45)))}
  for(let i=0;i<260;i++){const x=r()*S,y=r()*S,len=(8+r()*18)*k
   wrap(x,y,len,S,S,(a,b)=>stroke(g,a,b,(r()-.5)*.5,len,(1.5+r()*2.5)*k,r()<.5?rgb(250,234,190,.35):rgb(150,120,82,.25),(r()-.5)*6*k))}
  for(let i=0;i<5;i++){const x=r()*S,y=r()*S
   for(let j=0;j<18;j++){const px=x+(r()-.5)*30*k,py=y+(r()-.5)*30*k,len=(6+r()*10)*k
    wrap(px,py,len,S,S,(a,b)=>stroke(g,a,b,r()*TAU,len,(2+r()*3)*k,rgb(86,128,72,.4)))}}
  const stones=[[176,146,112],[142,122,104],[214,184,138],[170,122,90],[128,116,104],[196,160,112]]
  for(let i=0;i<190;i++){
   const x=r()*S,y=r()*S,rx=(1.8+Math.pow(r(),2.4)*7)*k,turn=r()*TAU,col=stones[(r()*6)|0]
   const edge=Array.from({length:7},(_,j)=>{const a=turn+j/7*TAU,d=rx*(.72+r()*.45);return [Math.cos(a)*d,Math.sin(a)*d*.75]})
   const pebble=(a,b,color)=>{g.fillStyle=color;g.beginPath()
    for(let j=0;j<7;j++){const p=edge[j],q=edge[(j+1)%7];g.quadraticCurveTo(a+p[0],b+p[1],a+(p[0]+q[0])/2,b+(p[1]+q[1])/2)}g.fill()}
   wrap(x,y,rx*2,S,S,(a,b)=>{pebble(a+rx*.2,b+rx*.3,rgb(96,70,44,.4));pebble(a,b,rgb(...col,.92))
    dab(g,a-rx*.18,b-rx*.18,rx*.4,rx*.26,rgb(244,220,176,.28),turn)})}
  return texture(c) // bez zamiany przestrzeni barw: shader wody robi to sam
 }

 // --- warstwy do map normalnych (tylko mocniejszy sprzęt): 0 kora, 1 słoje, 2 kamień, 3 ciosy muru,
 // 4 liście; w każdej R,G nachylenie, B ta sama jasność co w detail ---
 function layers(S,detailData){
  const data=new Uint8Array(S*S*5*4),wall=blocks(S)
  const channel=c=>{const out=new Float32Array(S*S);for(let i=0;i<S*S;i++)out[i]=detailData[i*4+c]/255;return out}
  const set=[[channel(0),3.2],[channel(1),3],[channel(2),2.6],[wall.height,3.4],[channel(3),0]]
  set.forEach(([height,strength],n)=>{
   const slope=slopesFrom(height,S,S,strength,n===3?1:2),albedo=n===3?wall.albedo:height
   for(let i=0;i<S*S;i++){const o=(n*S*S+i)*4
    data[o]=slope[i*2];data[o+1]=slope[i*2+1];data[o+2]=albedo[i]*255;data[o+3]=255}})
  return tiled(new T.DataArrayTexture(data,S,S,5))
 }

 // --- drobne fale: suma sinusów o całkowitej liczbie okresów na kafel, więc bez szwów ---
 function waves(S){
  const r=seeded(1931),height=new Float32Array(S*S)
  for(let n=0;n<22;n++){
   let kx=0,ky=0;while(!kx&&!ky){kx=Math.round((r()-.5)*10);ky=Math.round((r()-.5)*10)}
   const amp=.5/Math.pow(Math.hypot(kx,ky),1.25),phase=r()*TAU
   for(let y=0;y<S;y++)for(let x=0;x<S;x++)height[y*S+x]+=amp*Math.sin(TAU*(kx*x+ky*y)/S+phase)}
  let top=0;for(const v of height)top=Math.max(top,Math.abs(v))
  for(let i=0;i<S*S;i++)height[i]=height[i]/top*.5+.5
  const slope=slopesFrom(height,S,S,5.5,0),data=new Uint8Array(S*S*4)
  for(let i=0;i<S*S;i++){data[i*4]=slope[i*2];data[i*4+1]=slope[i*2+1];data[i*4+2]=height[i]*255;data[i*4+3]=255}
  return tiled(new T.DataTexture(data,S,S))
 }

 // --- szczegóły brył w czterech kanałach: R kora, G słoje drewna, B kamień/tynk, A gąszcz liści ---
 function detail(){
  const S=256*(size<1?.5:1),k=S/256,r=seeded(4099)
  const layer=paint=>{const [c,g]=surface(S);g.fillStyle=rgb(128,128,128);g.fillRect(0,0,S,S);paint(g);return g.getImageData(0,0,S,S).data}
  const grey=(v,a=1)=>rgb(v,v,v,a)
  const bark=layer(g=>{ // pionowe bruzdy i jaśniejsze grzbiety
   for(let i=0;i<420;i++){const x=r()*S,y=r()*S,len=(22+r()*66)*k,w=(2+r()*6)*k,dark=r()<.48
    wrap(x,y,len,S,S,(a,b)=>stroke(g,a,b,Math.PI/2+(r()-.5)*.22,len,w,grey(dark?30+r()*45:165+r()*75,.7),(r()-.5)*7*k))}
   for(let i=0;i<14;i++){const x=r()*S,y=r()*S
    wrap(x,y,20,S,S,(a,b)=>{dab(g,a,b,5*k,9*k,grey(55,.85));dab(g,a,b,2*k,4*k,grey(25,.9))})}})
  const wood=layer(g=>{ // długie, faliste słoje i sęki
   for(let x0=2;x0<S;x0+=(3+r()*7)*k){
    const phase=r()*TAU,amp=(1+r()*3)*k,w=(.8+r()*2.4)*k,v=r()<.6?45+r()*40:180+r()*60
    for(const off of [-S,0,S]){g.strokeStyle=grey(v,.75);g.lineWidth=w;g.beginPath()
     for(let y=-4;y<=S+4;y+=6*k)g.lineTo(x0+off+Math.sin(y/S*TAU*2+phase)*amp,y)
     g.stroke()}}
   for(let i=0;i<700;i++){const x=r()*S,y=r()*S
    wrap(x,y,12,S,S,(a,b)=>stroke(g,a,b,Math.PI/2,(4+r()*12)*k,1.2*k,grey(r()<.5?60:200,.45)))}
   for(let i=0;i<5;i++){const x=r()*S,y=r()*S
    wrap(x,y,30,S,S,(a,b)=>{for(let n=4;n>0;n--){g.strokeStyle=grey(n%2?40:190,.8);g.lineWidth=1.8*k;g.beginPath();g.ellipse(a,b,n*2.2*k,n*4.6*k,0,0,TAU);g.stroke()}
     dab(g,a,b,2*k,4*k,grey(30))})}})
  const stone=layer(g=>{ // plamy, wyraźne pociągnięcia pędzla, rysy i nakrapiane porosty
   for(let i=0;i<60;i++){const x=r()*S,y=r()*S,rad=(12+r()*30)*k,v=r()<.5?80:180
    wrap(x,y,rad,S,S,(a,b)=>wash(g,a,b,rad,grey(v,.6)))}
   for(let i=0;i<520;i++){const x=r()*S,y=r()*S,len=(9+r()*24)*k,light=r()<.5,angle=(r()-.5)*.9,wide=(3+r()*7)*k
    wrap(x,y,len,S,S,(a,b)=>{
     stroke(g,a,b+2*k,angle,len,wide,grey(45,.4))
     stroke(g,a,b,angle,len,wide,grey(light?170+r()*70:80+r()*55,.72))})}
   for(let i=0;i<34;i++){let x=r()*S,y=r()*S,a=r()*TAU
    g.strokeStyle=grey(28,.9);g.lineWidth=(1.2+r()*1.4)*k;g.beginPath();g.moveTo(x,y)
    for(let n=0;n<5;n++){a+=(r()-.5)*1.3;x+=Math.cos(a)*8*k;y+=Math.sin(a)*8*k;g.lineTo(x,y)}
    g.stroke()}
   for(let i=0;i<420;i++){const x=r()*S,y=r()*S,rad=(1+r()*2.6)*k
    wrap(x,y,6,S,S,(a,b)=>dab(g,a,b,rad,rad*.8,grey(r()<.6?225:50,.75)))}})
  const foliage=layer(g=>{ // gęste listki, ciemne głębie i jasne czubki
   for(let i=0;i<620;i++){const x=r()*S,y=r()*S,len=(8+r()*13)*k,v=r()<.5?40+r()*60:150+r()*95,angle=r()*TAU
    wrap(x,y,len,S,S,(a,b)=>leaf(g,a,b,angle,len,len*.34,grey(Math.min(255,v+35)),grey(v*.7)))}})
  const data=new Uint8Array(S*S*4)
  for(let i=0;i<S*S;i++){data[i*4]=bark[i*4];data[i*4+1]=wood[i*4];data[i*4+2]=stone[i*4];data[i*4+3]=foliage[i*4]}
  return tiled(new T.DataTexture(data,S,S))
 }

 // Atlas z przezroczystością: mipmapy liczone ręcznie, żeby z daleka listki nie znikały,
 // a przezroczyste piksele nie ciemniły brzegów (ważenie kryciem, średni kolor w dziurach).
 // soft: naklejki półprzezroczyste; ślad kopyta (ćwiartka 0,0) nie jest z daleka wzmacniany
 function alphaTexture(canvas,g,soft=false){
  const W=canvas.width,H=canvas.height,base=new Uint8Array(g.getImageData(0,0,W,H).data)
  // kolor przezroczystych pikseli = średni kolor, żeby brzegi nie czerniały
  let r=0,gr=0,b=0,n=0
  for(let i=0;i<base.length;i+=4)if(base[i+3]>200){r+=base[i];gr+=base[i+1];b+=base[i+2];n++}
  if(n)for(let i=0;i<base.length;i+=4)if(!base[i+3]){base[i]=r/n;base[i+1]=gr/n;base[i+2]=b/n}
  // przy naklejkach kolor dziur bierzemy z własnej ćwiartki, żeby ślad nie miał zielonej obwódki
  if(soft)for(let q=0;q<4;q++){
   const x0=(q&1)*W/2,y0=(q>>1)*H/2,sum=[0,0,0,0]
   const each=fn=>{for(let y=y0;y<y0+H/2;y++)for(let x=x0;x<x0+W/2;x++)fn((y*W+x)*4)}
   each(i=>{const al=base[i+3];for(let j=0;j<3;j++)sum[j]+=base[i+j]*al;sum[3]+=al})
   each(i=>{if(base[i+3]<8&&sum[3])for(let j=0;j<3;j++)base[i+j]=sum[j]/sum[3]})}
  const count=d=>{let c=0;for(let i=3;i<d.length;i+=4)if(d[i]>110)c++;return c/(d.length/4)}
  const target=count(base),mipmaps=[{data:base,width:W,height:H}]
  let w=W,h=H,source=base
  while(w>1||h>1){
   const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),next=new Uint8Array(nw*nh*4)
   for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
    let cr=0,cg=0,cb=0,wa=0,a=0
    for(let q=0;q<4;q++){const j=(Math.min(h-1,y*2+(q>>1))*w+Math.min(w-1,x*2+(q&1)))*4,al=source[j+3]+.5;cr+=source[j]*al;cg+=source[j+1]*al;cb+=source[j+2]*al;wa+=al;a+=source[j+3]}
    const i=(y*nw+x)*4;next[i]=cr/wa;next[i+1]=cg/wa;next[i+2]=cb/wa;next[i+3]=a/4}
   // skalowanie krycia do pokrycia z poziomu 0
   let lo=.5,hi=4
   for(let s=0;s<7;s++){const m=(lo+hi)/2;let c=0;for(let i=3;i<next.length;i+=4)if(next[i]*m>110)c++;if(c/(next.length/4)<target)lo=m;else hi=m}
   const out=next.slice(),m=(lo+hi)/2
   for(let i=3;i<out.length;i+=4){const p=i>>2;if(!(soft&&p%nw<nw/2&&p/nw<nh/2))out[i]=Math.min(255,out[i]*m)}
   mipmaps.push({data:out,width:nw,height:nh})
   w=nw;h=nh;source=next
  }
  const t=new T.DataTexture(mipmaps[0].data,W,H)
  t.mipmaps=mipmaps;t.generateMipmaps=false;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;return t
 }

 // --- listowie: atlas 2×2 (liście, gałązka iglasta, kwiaty, jabłka); jasne, barwę nadaje drzewo ---
 function leaves(){
  const S=512*size,half=S/2,k=size,[c,g]=surface(S),r=seeded(5903)
  const tile=(tx,ty,paint)=>{g.save();g.beginPath();g.rect(tx*half,ty*half,half,half);g.clip();g.translate(tx*half+half/2,ty*half+half/2);paint();g.restore()}
  const shade=(v,warm=0)=>rgb(Math.min(255,v+warm),Math.min(255,v),Math.min(255,v*.9))
  const cluster=(count,len,spread)=>{
   for(let i=0;i<count;i++){
    const a=r()*TAU,d=Math.sqrt(r())*spread*k,x=Math.cos(a)*d,y=Math.sin(a)*d
    // od spodu ciemniej, od góry jaśniej; ostatnie listki leżą na wierzchu
    const v=150+78*(i/count)-y/k*.45+(r()-.5)*40
    leaf(g,x,y,a+(r()-.5)*1.1,(len+r()*len*.5)*k,(len*.36)*k,shade(v+30,8),shade(v-42))}}
  tile(0,0,()=>cluster(95,34,104))
  tile(1,0,()=>{ // wachlarz igieł wokół kilku gałązek
   for(let n=0;n<15;n++){
    const a=Math.PI/2+(n-7)*.2+(r()-.5)*.12,len=(108+r()*56)*k*(1-Math.abs(n-7)*.035),from=(-96+r()*26)*k
    for(let i=0;i<34;i++){const t=i/34,x=(n-7)*3*k+Math.cos(a)*len*t,y=from+Math.sin(a)*len*t
     for(const side of [-1,1]){const v=120+105*t+(r()-.5)*70
      stroke(g,x,y,a+side*(.7+r()*.4),(30-16*t)*k,6*k,shade(v),(r()-.5)*3*k)}}}})
  tile(0,1,()=>{cluster(46,30,96)
   for(let i=0;i<17;i++){
    const a=r()*TAU,d=Math.sqrt(r())*88*k,x=Math.cos(a)*d,y=Math.sin(a)*d,rad=(11+r()*8)*k,turn=r()*TAU
    for(let n=0;n<5;n++){const t=turn+n*TAU/5;dab(g,x+Math.cos(t)*rad*.62,y+Math.sin(t)*rad*.62,rad*.62,rad*.46,rgb(255,250-n*6,252,1),t)}
    dab(g,x,y,rad*.3,rad*.3,rgb(255,206,90))}})
  tile(1,1,()=>{
   for(const [x,y,rad] of [[-34,8,38],[38,-18,34],[14,44,30]]){
    const grad=g.createRadialGradient((x-rad*.35)*k,(y-rad*.4)*k,2,x*k,y*k,rad*k)
    grad.addColorStop(0,'#ffd27a');grad.addColorStop(.35,'#ff6a4d');grad.addColorStop(1,'#b8203e')
    g.fillStyle=grad;g.beginPath();g.arc(x*k,y*k,rad*k,0,TAU);g.fill()
    stroke(g,x*k,(y-rad-6)*k,-1.9,18*k,5*k,'#7a4a2c')}
   for(const [x,y,a] of [[-6,-40,.4],[60,16,1.2],[-58,-30,-.6],[-20,58,2.4]])leaf(g,x*k,y*k,a,52*k,17*k,'#b4e06a','#4f9a48')})
  return alphaTexture(c,g)
 }

 // --- naklejki na ziemię: ślad kopyta, kamyki, koniczyna, kępa kwiatów ---
 function decals(){
  const S=512*size,half=S/2,k=size,[c,g]=surface(S),r=seeded(6689)
  const tile=(tx,ty,paint)=>{g.save();g.beginPath();g.rect(tx*half,ty*half,half,half);g.clip();g.translate(tx*half+half/2,ty*half+half/2);paint();g.restore()}
  tile(0,0,()=>{ // odcisk niekutego kopyta w miękkiej ziemi: otwarta podkowa (przerwa z tyłu), bez wypełnienia
   const arc=(dx,dy,width,color)=>{g.strokeStyle=color;g.shadowColor=color;g.shadowBlur=7*k;g.lineWidth=width*k;g.beginPath()
    g.ellipse(dx*k,dy*k,70*k,78*k,0,Math.PI*.73,Math.PI*2.27);g.stroke()}
   g.lineCap='round'
   arc(6,12,30,'rgba(255,238,204,.6)')  // jasny rant od tyłu i z boku
   arc(0,0,44,'rgba(168,108,70,.38)')    // płytkie, miękkie wgłębienie
   arc(-6,-10,20,'rgba(126,76,48,.46)')  // cień pod jedną krawędzią
   g.shadowBlur=0
   for(let i=0;i<26;i++){const a=Math.PI*(.7+r()*1.6),d=(92+r()*18)*k
    dab(g,Math.cos(a)*d,Math.sin(a)*d,(1+r()*2.4)*k,(1+r()*1.8)*k,r()<.5?'rgba(150,96,62,.35)':'rgba(255,234,196,.45)')}})
  tile(1,0,()=>{
   const stones=[[226,196,160],[190,168,160],[240,222,190],[170,146,140],[214,174,132]]
   for(let i=0;i<13;i++){
    const a=r()*TAU,d=Math.sqrt(r())*90*k,x=Math.cos(a)*d,y=Math.sin(a)*d,rx=(9+r()*(i<4?30:14))*k,ry=rx*(.62+r()*.25),turn=(r()-.5)*2,col=stones[i%5]
    dab(g,x+rx*.14,y+ry*.45,rx*1.06,ry,'rgba(136,84,56,.5)',turn)
    dab(g,x,y,rx,ry,rgb(...col),turn)
    dab(g,x+rx*.18,y+ry*.2,rx*.6,ry*.52,rgb(col[0]-28,col[1]-30,col[2]-28,.6),turn)
    dab(g,x-rx*.2,y-ry*.3,rx*.5,ry*.36,'rgba(255,250,232,.85)',turn)}})
  tile(0,1,()=>{ // koniczyna
   for(let i=0;i<58;i++){
    const a=r()*TAU,d=Math.sqrt(r())*104*k,x=Math.cos(a)*d,y=Math.sin(a)*d,rad=(9+r()*8)*k,turn=r()*TAU,v=r()
    for(let n=0;n<3;n++){const t=turn+n*TAU/3,px=x+Math.cos(t)*rad,py=y+Math.sin(t)*rad
     dab(g,px+2*k,py+3*k,rad,rad*.82,'rgba(30,96,52,.8)',t)
     dab(g,px,py,rad,rad*.82,v<.33?'#6fcf52':v<.66?'#52b848':'#8fdc5a',t)
     dab(g,px+Math.cos(t)*rad*.2,py+Math.sin(t)*rad*.2,rad*.2,rad*.52,'rgba(220,255,190,.7)',t+Math.PI/2)}}
   for(let i=0;i<5;i++){const x=(r()-.5)*150*k,y=(r()-.5)*150*k
    for(let n=0;n<14;n++){const t=n/14*TAU;stroke(g,x+Math.cos(t)*7*k,y+Math.sin(t)*7*k,t,13*k,6*k,n%2?'#fff4fb':'#f6c3ea')}}})
  tile(1,1,()=>{ // kwiaty na łące
   for(let i=0;i<60;i++){const a=r()*TAU,d=Math.sqrt(r())*96*k
    stroke(g,Math.cos(a)*d,Math.sin(a)*d,-Math.PI/2+(r()-.5)*1.6,(20+r()*22)*k,6*k,r()<.5?'#5cb84a':'#8ad454',(r()-.5)*8*k)}
   const hues=['#ff7fb8','#ffffff','#ffd84a','#b493ff','#ff9a62','#7fd2ff']
   for(let i=0;i<19;i++){
    const a=r()*TAU,d=Math.sqrt(r())*92*k,x=Math.cos(a)*d,y=Math.sin(a)*d,rad=(10+r()*10)*k,col=hues[(r()*6)|0],turn=r()*TAU
    dab(g,x+2*k,y+3*k,rad,rad,'rgba(40,110,50,.4)')
    for(let n=0;n<6;n++){const t=turn+n*TAU/6;dab(g,x+Math.cos(t)*rad*.58,y+Math.sin(t)*rad*.58,rad*.54,rad*.34,col,t)}
    dab(g,x,y,rad*.3,rad*.3,col==='#ffd84a'?'#e8801f':'#ffc21f')}})
  return alphaTexture(c,g,true)
 }

 // --- chmura malowana: miękkie dotknięcia pędzla, płaski spód z chłodnym cieniem ---
 function cloud(){
  const W=512*size,H=256*size,k=size,[c,g]=surface(W,H),r=seeded(7523)
  const lumps=[[110,168,62],[176,138,78],[258,112,92],[340,140,74],[404,170,56],[228,174,70],[306,176,66]]
  const soft=(x,y,rad,col,a)=>wash(g,x*k,y*k,rad*k,rgb(...col,a))
  for(const [x,y,rad] of lumps){dab(g,x*k,y*k,rad*.86*k,rad*.72*k,'rgba(236,240,255,.96)');soft(x,y,rad*1.1,[240,244,255],.85)}
  for(let i=0;i<420;i++){
   const [x,y,rad]=lumps[(r()*lumps.length)|0],a=r()*TAU,d=Math.sqrt(r())*rad*.8,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d*.75
   const top=py<y-rad*.15,low=py>y+rad*.2
   stroke(g,px*k,py*k,a+Math.PI/2,(16+r()*30)*k,(6+r()*10)*k,low?rgb(196,210,246,.12):top?rgb(255,252,240,.28):rgb(250,244,252,.14),(r()-.5)*10*k)}
  for(const [x,y,rad] of lumps){soft(x-rad*.2,y-rad*.34,rad*.6,[255,253,244],.75);soft(x,y+rad*.55,rad*.6,[190,204,244],.4)}
  // brzeg rozciągnięty pędzlem, żeby nie było widać równych kółek
  for(let i=0;i<520;i++){
   const [x,y,rad]=lumps[(r()*lumps.length)|0],a=r()*TAU,d=rad*(.72+r()*.42),px=x+Math.cos(a)*d*1.06,py=y+Math.sin(a)*d*.76
   stroke(g,px*k,py*k,a+Math.PI/2+(r()-.5)*.7,(14+r()*34)*k,(3+r()*9)*k,py>y+rad*.2?rgb(206,218,248,.22):rgb(250,250,255,.2+r()*.2),(r()-.5)*14*k)}
  g.globalCompositeOperation='destination-out'
  for(let i=0;i<70;i++){
   const [x,y,rad]=lumps[(r()*lumps.length)|0],a=r()*TAU,d=rad*(.8+r()*.3)
   stroke(g,(x+Math.cos(a)*d)*k,(y+Math.sin(a)*d*.72)*k,a+Math.PI/2+(r()-.5),(12+r()*26)*k,(2+r()*6)*k,'rgba(0,0,0,.35)',(r()-.5)*10*k)}
  const fade=g.createLinearGradient(0,196*k,0,240*k);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,1)')
  g.fillStyle=fade;g.fillRect(0,196*k,W,H)
  return texture(c,{colour:true,repeat:false})
 }

 // --- panorama nieba: przejście od błękitu do brzoskwini, słońce, obłoki, góry i daleka tęcza ---
 // Kolumny to azymut, wiersze to tangens wysokości (jak w shaderze skyMesh w world.js).
 function sky(){
  const W=1536*size,H=384*size,[c,g]=surface(W,H),{side,low,high}=SKY.pano,rad=Math.PI/180
  const tl=Math.tan(low*rad),th=Math.tan(high*rad)
  const X=az=>(az/(2*side)+.5)*W,Y=el=>(th-Math.tan(el*rad))/(th-tl)*H
  const perX=W/(2*side),perY=rad*H/(th-tl) // piksele na stopień w bok i (przy horyzoncie) w górę
  const parts=(p,a=1)=>rgb(p[0]*255,p[1]*255,p[2]*255,a)
  const mixed=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  // niebo i horyzont cieplejszy pod słońcem: w pionie przejście, w bok co kilka stopni
  for(let x=0;x<W;x+=8*size){
   const az=((x+4*size)/W-.5)*2*side,horizon=horizonParts(az),grad=g.createLinearGradient(0,0,0,H)
   const near=Math.max(0,Math.cos((az-SKY.azimuth)*rad))**8
   for(const [el,colour] of SKY.stops){
    const warm=el<8?near*(1-el/8):0
    grad.addColorStop(Y(el)/H,parts(mixed(rgbParts(colour),rgbParts(SKY.warm),warm)))}
   grad.addColorStop(Y(0)/H,parts(horizon));grad.addColorStop(1,parts(horizon))
   g.fillStyle=grad;g.fillRect(x,0,8*size+1,H)
  }
  // słońce: szeroka poświata, jasny krąg i tarcza (kółka w stopniach, więc rozciągnięte jak płótno)
  const sunX=X(SKY.azimuth),sunY=Y(SKY.elevation),stretch=perY*(1+Math.tan(SKY.elevation*rad)**2)/perX
  g.save();g.translate(sunX,sunY);g.scale(1,stretch)
  for(const [r,stops] of [[34,[[0,[255,214,150,.6]],[.35,[255,208,160,.3]],[1,[255,200,170,0]]]],
    [9,[[0,[255,244,204,1]],[.3,[255,232,170,.7]],[1,[255,220,160,0]]]],
    [2.1,[[0,[255,255,244,1]],[.72,[255,250,222,1]],[1,[255,238,180,0]]]]]){
   const grad=g.createRadialGradient(0,0,0,0,0,r*perX)
   for(const [at,col] of stops)grad.addColorStop(at,rgb(...col))
   g.fillStyle=grad;g.beginPath();g.arc(0,0,r*perX,0,TAU);g.fill()}
  g.restore()
  // przy górnej krawędzi poświata gaśnie: wyżej powtarza się ostatni wiersz i byłoby widać pionową smugę
  const [zenith,blue]=SKY.stops[0],fadeOut=g.createLinearGradient(0,0,0,Y(zenith-9)),cover=rgbParts(blue)
  fadeOut.addColorStop(0,parts(cover));fadeOut.addColorStop(1,parts(cover,0))
  g.fillStyle=fadeOut;g.fillRect(0,0,W,Y(zenith-9))
  // puszyste obłoki: kłęby na płaskim spodzie, kremowe od góry, brzoskwiniowo-różowe od spodu;
  // bez widocznych pociągnięć, bo na niebie są oglądane w dużym powiększeniu
  const fluffy=(seed,warm)=>{const k=size,[t,tg]=surface(384*k,192*k),r=seeded(seed),base=150,lumps=[[192,base-46,62],[104,base-22,40],[282,base-26,46]]
   for(let i=0;i<9;i++){const x=58+r()*268,rad=(22+r()*30)*(1.2-Math.abs(x-192)/230);lumps.push([x,base-rad*(.55+r()*.45),rad])}
   const ball=(x,y,rad,col,core,alpha=1)=>{const grad=tg.createRadialGradient(x*k,y*k,0,x*k,y*k,rad*k)
    grad.addColorStop(0,rgb(...col,alpha));grad.addColorStop(core,rgb(...col,alpha));grad.addColorStop(1,rgb(...col,0))
    tg.fillStyle=grad;tg.fillRect((x-rad)*k,(y-rad)*k,2*rad*k,2*rad*k)}
   for(const [x,y,rad] of lumps)ball(x,y,rad*1.08,[255,240,236],.74)
   tg.globalCompositeOperation='source-atop'
   const grad=tg.createLinearGradient(0,50*k,0,base*k)
   grad.addColorStop(0,warm?'rgb(255,236,200)':'rgb(255,247,238)');grad.addColorStop(.55,warm?'rgb(255,214,186)':'rgb(250,226,234)');grad.addColorStop(1,warm?'rgb(232,154,162)':'rgb(188,170,222)')
   tg.fillStyle=grad;tg.fillRect(0,0,t.width,t.height)
   for(const [x,y,rad] of lumps.slice().sort((a,b)=>a[1]-b[1]))ball(x-rad*.16,y-rad*.3,rad*.82,warm?[255,242,214]:[255,252,246],.25,.72)
   tg.globalCompositeOperation='destination-out'
   const fade=tg.createLinearGradient(0,(base-12)*k,0,(base+10)*k);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,1)')
   tg.fillStyle=fade;tg.fillRect(0,(base-12)*k,t.width,t.height)
   return t}
  const shapes=[[11,29],[47,83]].map(seeds=>[fluffy(seeds[0],false),fluffy(seeds[1],true)])
  // [azymut, wysokość środka, szerokość w stopniach, krycie, odbicie]
  const cloudAt=([az,el,w,alpha=1,flip=false],n)=>{
   const pw=w*1.12*perX,ph=w*.56*perY*(1+Math.tan(el*rad)**2)
   g.save();g.globalAlpha=alpha;g.translate(X(az),Y(el));if(flip)g.scale(-1,1)
   g.drawImage(shapes[n%2][Math.abs(az-SKY.azimuth)<28?1:0],-pw/2,-ph/2,pw,ph);g.restore()}
  // niskie ławice za górami (widoczne w biegu) i duże obłoki wyżej (menu i meta)
  ;[[-58,6,30],[-31,5.4,24,1,true],[-14,4.6,13,.85],[10,6.4,19],[27,4.4,22,.95,true],[52,7,30],[72,5,24]].forEach(cloudAt)
  ;[[-68,17,26,.95],[-40,24,30,1,true],[-27,11.5,23],[5,13,17,.96,true],[19,23,30],[40,14,27,1,true],[62,25,28],[-4,32,22,.9],[34,34,20,.85,true],[-56,33,24,.85]].forEach(cloudAt)
  // góry: dwa pasma, niżej w środku doliny (tam stoi zamek), dół tonie w mgiełce
  const hill=t=>{const i=Math.floor(t),f=t-i,h=n=>{const s=Math.sin(n*127.1+31.7)*43758.5453;return s-Math.floor(s)}
   return h(i)+(h(i+1)-h(i))*f*f*(3-2*f)}
  const peak=t=>1-Math.abs(2*hill(t)-1) // ostre wierzchołki
  const valley=az=>{const t=Math.max(0,Math.min(1,(Math.abs(az-2)-3)/21));return .3+.7*t*t*(3-2*t)}
  const ranges=[
   {height:az=>1.6+valley(az)*(1.3+1.6*peak(az*.11+3)+.45*peak(az*.43)),top:rgbParts(SKY.mountains[0]).map(v=>v*255),light:[255,216,196]},
   {height:az=>.7+valley(az)*(.75+1.2*peak(az*.17+7)+.3*peak(az*.61+2)),top:rgbParts(SKY.mountains[1]).map(v=>v*255),light:[230,180,198]}]
  for(const {height,top,light} of ranges){
   const crest=[];for(let az=-side;az<=side;az+=.5)crest.push([az,height(az)])
   const silhouette=()=>{g.beginPath();g.moveTo(0,H);for(const [az,el] of crest)g.lineTo(X(az),Y(el));g.lineTo(W,H);g.closePath()}
   g.save();silhouette();g.clip()
   for(let x=0;x<W;x+=16*size){
    const az=((x+8*size)/W-.5)*2*side,horizon=horizonParts(az),near=Math.max(0,Math.cos((az-SKY.azimuth)*rad))**10
    const body=mixed(top.map(v=>v/255),horizon,.05+.16*near)
    const grad=g.createLinearGradient(0,Y(4.5),0,Y(-.5))
    grad.addColorStop(0,parts(body));grad.addColorStop(.62,parts(mixed(body,horizon,.28)));grad.addColorStop(1,parts(horizon));g.fillStyle=grad;g.fillRect(x,0,16*size+1,H)}
   // światło na zboczach zwróconych do słońca
   for(let i=1;i<crest.length;i++){
    const [a0,e0]=crest[i-1],[a1,e1]=crest[i],facing=(e1-e0)*(a0<SKY.azimuth?1:-1)
    if(facing<=.02)continue
    g.fillStyle=rgb(...light,Math.min(.5,facing*1.6))
    g.beginPath();g.moveTo(X(a0),Y(e0));g.lineTo(X(a1),Y(e1));g.lineTo(X(a1),Y(e1-.9));g.lineTo(X(a0),Y(e0-.9));g.fill()}
   g.restore()
  }
  // daleka, blada tęcza łukiem nad doliną, niknąca przy ziemi
  const bow={az:-4,half:16,base:-1.5,top:8.2,band:.34}
  g.lineCap='butt';g.lineWidth=bow.band*perY*1.15
  const colours=[[255,120,140],[255,170,90],[255,226,110],[140,226,150],[110,196,255],[150,150,245],[190,140,240]]
  colours.forEach((col,i)=>{
   const apex=bow.top-i*bow.band,half=bow.half-i*.9,grad=g.createLinearGradient(0,Y(bow.top),0,Y(0))
   grad.addColorStop(0,rgb(...col,.44));grad.addColorStop(.75,rgb(...col,.4));grad.addColorStop(1,rgb(...col,0))
   g.strokeStyle=grad;g.beginPath()
   for(let k=0;k<=96;k++){
    const a=Math.PI*(1-k/96),x=X(bow.az+half*Math.cos(a)),y=Y(bow.base+(apex-bow.base)*Math.sin(a))
    k?g.lineTo(x,y):g.moveTo(x,y)}
   g.stroke()})
  const t=texture(c,{repeat:false});t.generateMipmaps=false;t.minFilter=T.LinearFilter
  return t
 }

 const made={grass:grass(),path:path(),detail:detail(),leaves:leaves(),decals:decals(),cloud:cloud(),bed:bed(),sky:sky(),made:true}
 const P=512*size,pathSlopes=tiled(new T.DataTexture(slopesFrom(pathHeight,P,P,2.6,1),P,P,T.RGFormat))
 const S=made.detail.image.width
 made.relief={layers:layers(S,made.detail.image.data),path:pathSlopes,waves:waves(128)}
 return made
}
