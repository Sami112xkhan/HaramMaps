import {makePlan} from './plan.js'
export function cachedView(canvas,canRender){
 const ctx=canvas.getContext('2d'),images={}
 let view,worker,last,pending=false,timer
 // Project the vector plan onto the ground plane when the cached scene
 // cannot cover the city. This preserves mapped streets on devices without GPU.
 const ground=document.createElement('canvas')
 let groundWidth=1,groundHeight=1
 Object.defineProperties(ground,{clientWidth:{get:()=>groundWidth},clientHeight:{get:()=>groundHeight}})
 const plan=makePlan(ground)
 function load(key){
  if(images[key])return
  const im=images[key]=new Image()
  im.onload=()=>{if(view)paint()}
  im.src='/'+key+'.jpg'
 }
 load('model')
 function project(x,z,y=0){
  const a=view.angle,s=view.scale
  return [view.cx+((x-view.x)*Math.cos(a)-(z-view.z)*Math.sin(a))*s,
    view.cy+(((x-view.x)*Math.sin(a)+(z-view.z)*Math.cos(a))*Math.sin(view.tilt)-y*Math.cos(view.tilt))*s]
 }
 function resize(){
  const dpr=Math.min(devicePixelRatio,1.75)
  canvas.width=canvas.clientWidth*dpr;canvas.height=canvas.clientHeight*dpr
  ctx.setTransform(dpr,0,0,dpr,0,0)
  groundWidth=Math.ceil(canvas.clientWidth*1.5)
  groundHeight=Math.ceil(canvas.clientHeight*2.5)
  plan.resize()
 }
 function paint(){
  ctx.clearRect(0,0,canvas.width,canvas.height)
  if(view&&(Math.hypot(view.x,view.z)>360||view.scale<.65)){
   const ox=(groundWidth-canvas.clientWidth)/2
   const k=Math.sin(view.tilt)
   plan.draw({...view,cx:view.cx+ox,cy:groundHeight/2})
   ctx.save()
   ctx.translate(-ox,view.cy-k*groundHeight/2)
   ctx.scale(1,k)
   ctx.drawImage(ground,0,0,groundWidth,groundHeight)
   ctx.restore()
   return
  }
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
  view=current
  if(current.scale>4)load('kaaba')
  if(current.scale*640<canvas.clientWidth+Math.hypot(view.x,view.z)*2*current.scale||current.angle!==1.31)load('wide')
  paint();clearTimeout(timer);timer=setTimeout(request,130)
 }
 return {resize,project,draw,fallback:!canRender,cached:true}
}
