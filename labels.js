// Draw and hit-test the same rectangles. Safari only has to composite one
// marker surface, including when the map is rotated rapidly.
import {ic} from './icons.js'
import {categories,K,S,M,A} from './directory.js'
const top=new Set([K,S,A,M,'n4318154228','n4318154227','n3210622327','n4589923995','n4589923996','car','w640888427','w958867174','w431611519','n5875608247'])
const icons=new Map()
export function createLabels(container,onLoad){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.id='labels'
 container.prepend(canvas)
 let boxes=[],sprites=new Map(),w,h,ratio
 function resize(){
  w=container.clientWidth;h=container.clientHeight
  ratio=Math.min(2,devicePixelRatio)
  canvas.width=w*ratio;canvas.height=h*ratio
  ctx.scale(ratio,ratio);sprites.clear()
 }
 function icon(key){
  if(!icons.has(key)){
   const im=new Image();icons.set(key,im)
   im.onload=onLoad
   im.src='data:image/svg+xml,'+encodeURIComponent(ic(key,48).replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"').replaceAll('currentColor','white'))
  }
  return icons.get(key)
 }
 function sprite(text,key,tone,kaaba,night,ar,small){
  const id=[text,key,tone,kaaba,night,ar,small].join('|')
  if(sprites.has(id))return sprites.get(id)
  const font='750 '+(small?11:12.5)+'px "Manrope Variable","Noto Sans Arabic Variable",sans-serif'
  ctx.font=font
  let tw=ctx.measureText(text).width
  if(tw>(small?125:200)){
    while(text.length>4&&ctx.measureText(text+'…').width>(small?125:200))text=text.slice(0,-1)
    text+='…';tw=ctx.measureText(text).width
  }
  const dia=text?(small?29:34):(small?26:30),width=text?Math.ceil(tw)+dia+11:dia,height=dia+5
  const sheet=document.createElement('canvas')
  sheet.width=(width+14)*ratio;sheet.height=(height+14)*ratio
  const c=sheet.getContext('2d');c.scale(ratio,ratio);c.translate(7,7)
  const bg=kaaba?'#075946':night?'#182c39':'#fff'
  c.shadowColor='#20170548';c.shadowBlur=4*ratio;c.shadowOffsetY=2*ratio
  c.fillStyle=bg;c.beginPath();c.roundRect(0,0,width,dia,dia/2);c.fill()
  c.shadowColor='transparent'
  c.beginPath();c.moveTo(width/2-5,dia-1);c.lineTo(width/2,dia+4);c.lineTo(width/2+5,dia-1);c.fill()
  const cx=ar?width-dia/2:dia/2
  c.fillStyle=tone;c.beginPath();c.arc(cx,dia/2,dia/2-(text?3:2),0,2*Math.PI);c.fill()
  const im=icon(key)
  if(im.naturalWidth)c.drawImage(im,cx-8,dia/2-8,16,16)
  c.font=font;c.textBaseline='middle';c.direction=ar?'rtl':'ltr'
  c.fillStyle=night||kaaba?'white':'#15312c';c.fillText(text,ar?width-dia-2:dia+2,dia/2+.5)
  const item={width,height,sheet}
  if(im.naturalWidth)sprites.set(id,item)
  if(sprites.size>400)sprites.clear()
  return item
 }
 function paint(items,render,{scale,visible,night,ar,small,mode,flat,blocked,level}){
  ctx.clearRect(0,0,w,h);boxes=[]
  const used=new Set(),hits=[],overview=['home','gps'].includes(mode)
  const preferred=scale>(small?2.7:3.3)
  const limit=small?16:42
  for(const item of items){
   const {p}=item
   const [x,y]=render.project(p.x,p.z,flat?0:item.y)
   if(x<-5||x>w+5||y<0||y>visible)continue
   if(p.id==='gps'){
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,10,0,7);ctx.fill()
    ctx.fillStyle='#166aef';ctx.beginPath();ctx.arc(x,y,7,0,7);ctx.fill()
    boxes.push({x:x-14,y:y-14,w:28,h:28,p});continue
   }
   let score=top.has(p.id)?200:p.entrance==='main'?90:item.priority?60:p.kind==='hotel'?35:p.kind==='stairs'?0:22
   if(p.id===K)score=500
   if(!overview)score=20
   const center=Math.hypot(x-w/2,y-visible/2)
   hits.push({item,x,y,rank:score-center*.025})
  }
  hits.sort((a,b)=>b.rank-a.rank)
  const counts={}
  for(const hit of hits){
   const {item,x}=hit,{p}=item
   if(boxes.length>=limit)break
   const named=top.has(p.id)||mode==='route'||mode==='detail'||p.kind==='hotel'||p.kind==='gate'&&p.ref||preferred||!overview
   if(overview&&scale<2.4&&!top.has(p.id)&&(counts[p.kind]||0)>=3)continue
   const title=p.id===S?(ar?'الصفا والمروة':'Safa & Marwah'):item.text
   const y=hit.y-(p.id===K?(flat?6:5)*scale+6:0)
   const key=p.id===K?'Kaaba':item.icon
   const tone=categories[p.kind]?.[3]||'#237769'
   const label=named&&!used.has(title)&&title.length
   for(const withName of label?[true,false]:[false]){
    const {width,height,sheet}=sprite(withName?title:'',key,tone,p.id===K,night,ar,small)
    const b={x:x-width/2,y:y-height,w:width,h:height,p}
    if(b.x<5||b.x+width>w-5||b.y<6||y>visible-5)continue
    const overlaps=o=>b.x<o.x+o.w+6&&b.x+b.w+6>o.x&&b.y<o.y+o.h+6&&b.y+b.h+6>o.y
    if(blocked.some(overlaps)||boxes.some(overlaps))continue
    if(overview&&p.id!==K&&scale>1.3){
     const [kx,ky]=render.project(0,0,0)
     if(overlaps({x:kx-8*scale,y:ky-18*scale,w:16*scale,h:26*scale}))continue
    }
    boxes.push(b)
    if(withName)used.add(title)
    counts[p.kind]=(counts[p.kind]||0)+1
    ctx.drawImage(sheet,b.x-7,b.y-7,width+14,height+14)
    break
   }
  }
 }
 function hit(x,y){return boxes.find(b=>x>=b.x-3&&x<=b.x+b.w+3&&y>=b.y-3&&y<=b.y+b.h+3)?.p}
 return {resize,paint,hit}
}
