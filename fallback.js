export function cachedView(canvas,canRender){
 const ctx=canvas.getContext('2d'),images={}
 let view,worker,last,pending=false,timer
 function load(key){
  if(images[key])return
  const im=images[key]=new Image()
  im.onload=()=>{if(view)paint()}
  im.src='/'+key+'.jpg'
 }
 load('model')
 // Match the six moving streams omitted from the static 3D render.
 const crowd=document.createElement('canvas')
 crowd.style.pointerEvents='none'
 canvas.after(crowd)
 const people=crowd.getContext('2d')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const walkers=[]
 for(let i=0;i<6;i++){
   const radius=16.65+i*2.07,n=Math.round(radius*2.41)
   for(let j=0;j<n;j++)walkers.push({
    r:radius+Math.random()*.68,a:(j+Math.random()*.55)*2*Math.PI/n,
    speed:(.84+i*.03)/radius,dark:Math.random()<.22
   })
 }
 let pendingFrame=0,previous=0
 function animate(now){
  pendingFrame=0
  const {scale:s,tilt,angle}=view
  if(canvas.style.opacity==='0'||!canvas.isConnected||s<1||Math.hypot(view.x,view.z)>170){
   people.clearRect(0,0,crowd.width,crowd.height);return
  }
  if(!reduce.matches)pendingFrame=requestAnimationFrame(animate)
  if(now-previous<58&&now!==0)return
  previous=now
  people.clearRect(0,0,crowd.width,crowd.height)
  const [cx,cy]=project(0,0)
  for(const w of walkers){
    const a=w.a+(reduce.matches?0:now*.001*w.speed)-angle
    const x=cx+s*w.r*Math.sin(a),y=cy+s*w.r*Math.cos(a)*Math.sin(tilt)
    if(y<cy&&Math.abs(x-cx)<s*7.2&&y>cy-15*s)continue
    const height=s*1.35*Math.cos(tilt)
    people.fillStyle='#47311933'
    people.beginPath();people.ellipse(x+s*.34,y,s*.78,s*.23,-.37,0,2*Math.PI);people.fill()
    people.fillStyle=w.dark?'#5a514c':'#d6cfc6'
    people.beginPath();people.ellipse(x,y-height/2,s*.29,height/2+s*.16,0,0,2*Math.PI);people.fill()
    people.fillStyle=w.dark?'#483e37':'#a37f60'
    people.beginPath();people.arc(x,y-height,s*.185,0,2*Math.PI);people.fill()
  }
 }
 function project(x,z,y=0){
  const a=view.angle,s=view.scale
  return [view.cx+((x-view.x)*Math.cos(a)-(z-view.z)*Math.sin(a))*s,
    view.cy+(((x-view.x)*Math.sin(a)+(z-view.z)*Math.cos(a))*Math.sin(view.tilt)-y*Math.cos(view.tilt))*s]
 }
 function resize(){
  const dpr=Math.min(devicePixelRatio,1.75)
  canvas.width=canvas.clientWidth*dpr;canvas.height=canvas.clientHeight*dpr
  ctx.scale(dpr,dpr);crowd.width=canvas.width;crowd.height=canvas.height;people.scale(dpr,dpr)
 }
 function paint(){
  ctx.clearRect(0,0,canvas.width,canvas.height)
  function layer(im,size,angle=1.31,x=0,z=0){
   if(!im?.width)return
   ctx.save();ctx.translate(...project(x,z))
   ctx.scale(1,Math.sin(view.tilt));ctx.rotate(view.angle-angle);ctx.scale(1,1/Math.sin(.77))
   const half=view.scale*size/2
   ctx.drawImage(im,-half,-half,2*half,2*half)
   ctx.restore()
  }
  layer(images.wide,2200)
  layer(images.model,720)
  if(view.scale>4)layer(images.kaaba,112)
  if(last&&view.angle!==1.31)layer(last.image,last.size,last.angle,last.x,last.z)
 }
 function request(){
  if(!canRender||pending||view.angle===1.31||view.tilt>1.55)return
  if(!worker){
   worker=new Worker(new URL('./scene-worker.js',import.meta.url),{type:'module'})
   worker.onmessage=({data})=>{
    last?.image.close();last=data;pending=false;paint()
    if(data.angle!==view.angle)request()
   }
   worker.onerror=()=>{canRender=false}
  }
  pending=true
  worker.postMessage({...view,tilt:.77,size:Math.max(canvas.clientWidth,canvas.clientHeight)*2/view.scale})
 }
 function draw(current){
  view=current;cancelAnimationFrame(pendingFrame);animate(0)
  if(current.scale>4)load('kaaba')
  if(current.scale*640<canvas.clientWidth+Math.hypot(view.x,view.z)*2*current.scale||current.angle!==1.31)load('wide')
  paint();clearTimeout(timer);timer=setTimeout(request,130)
 }
 return {resize,project,draw,fallback:!canRender,cached:true}
}
