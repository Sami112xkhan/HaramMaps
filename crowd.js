// Orthographically projected walkers. Render only the visible streams.
// Body, head, arms and stride are pre-painted once per sprite.
export function makeCrowd(canvas){
 const ctx=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let seed=1045
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 let w,h,raf,view,render,lastTime=0
 function sprite(dark,skin,step){
  const el=document.createElement('canvas');el.width=48;el.height=62
  const c=el.getContext('2d')
  function oval(x,y,a,b,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill()}
  oval(28,54,18,5,'#50342140')
  oval(19,52+step,3,3,'#463327');oval(26,52-step,3,3,'#48342e')
  const cloth=c.createLinearGradient(12,0,34,0)
  for(const [offset,col] of [[0,dark?'#111016':'#a79f97'],[.45,dark?'#443d40':'#ffffff'],[.8,dark?'#211e25':'#e8e4df'],[1,dark?'#17151c':'#ada39a']])cloth.addColorStop(offset,col)
  oval(23,36,9,17,cloth)
  oval(23,24,11,10,cloth)
  oval(13,30-step,2.8,9,cloth);oval(33,30+step,2.8,9,cloth)
  oval(23,15,6,7,dark?'#29252a':skin)
  oval(23,12,5,4,dark?'#393339':skin==='#ad7354'?'#342c27':'#f8f4e9')
  return el
 }
 const sprites=Array.from({length:12},(_,i)=>sprite(i%3===0,i%2?'#ad7354':'#bd9174',i<6?-2:2))
 const pilgrims=[],gathering=[]
 function stream(radius,n,upper=false){
  for(let i=0;i<n;i++)pilgrims.push({r:radius+random()*.52,a:Math.PI*2*(i+random()*.64)/n,rate:(.83+.19*random())/radius,upper,style:Math.floor(random()*6)})
 }
 for(let i=0;i<11;i++)stream(16.4+i*1.04,Math.round((16+i)*3.8))
 // Upper floors require surveyed paths; simulate the ground stream only.
 for(let i=0;i<100;i++){
  const r=.6+Math.sqrt(random())*5.5,a=random()*3.6-1.42
  gathering.push({x:7+r*Math.cos(a),z:2+r*Math.sin(a),style:Math.floor(random()*6)})
 }
 function resize(){
  const dpr=Math.min(devicePixelRatio,1.65)
  w=canvas.clientWidth;h=canvas.clientHeight
  canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr)
 }
 function paint(now){
  if(reduced.matches)now=0
  const {scale:s,angle,tilt,level}=view
  ctx.clearRect(0,0,w,h)
  if(s<.8||Math.hypot(view.x,view.z)>110+Math.max(w,h)/s)return
  const cx=render.project(0,0)[0],cy=render.project(0,0)[1],k=Math.sin(tilt),dy=Math.cos(tilt)
  const size=Math.max(1.4,s*1.6)
  const height=s*(1.72*dy+.64*k)
  const phase=Math.floor(now/305)
  const upperY=({'0':0.2,'0.5':4.75,'1':9.5,'1.5':14.5,'2':20,'3':29,roof:33})[level]??33
  function draw(x,y,id){
   if(x<0||x>w||y<0||y>h+height)return
   ctx.drawImage(sprites[id+((phase+id)%2)*6],x-size*.48,y-height*.91,size,height)
  }
  if(level&&level!=='0')return
  for(const p of pilgrims){
   const a=p.a+now*.001*p.rate-angle
   const x=s*p.r*Math.sin(a),z=s*p.r*Math.cos(a)
   if(!p.upper&&z<0&&Math.abs(x)<7*s&&z*k>-15*s*dy)continue
   draw(cx+x,cy+z*k-(p.upper?upperY*s*dy:0),p.style)
  }
  for(const p of gathering){
   const [x,y]=render.project(p.x,p.z+.1*Math.sin(now/950+p.style))
   if(y>=cy||Math.abs(x-cx)>6*s)draw(x,y,p.style)
  }
 }
 function loop(now){
  if(!reduced.matches&&!document.hidden&&now-lastTime>=32){paint(now);lastTime=now}
  raf=requestAnimationFrame(loop)
 }
 function update(v,r){
  view=v;render=r
  if(v.tilt>=1.57||v.scale<.8||Math.hypot(v.x,v.z)>160+Math.max(w,h)/v.scale){
   cancelAnimationFrame(raf);raf=null;ctx.clearRect(0,0,w,h);return
  }
  paint(performance.now());lastTime=performance.now()
  if(!raf&&!reduced.matches)raf=requestAnimationFrame(loop)
 }
 function stop(){cancelAnimationFrame(raf);raf=null;ctx.clearRect(0,0,w||0,h||0)}
 return {resize,update,stop}
}
