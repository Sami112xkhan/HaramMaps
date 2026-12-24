import * as T from 'three'
import features from './geo/features.json'

// Local east/south coordinates in metres, centered on the Kaaba.
// Geometry derived from OpenStreetMap contributors (ODbL), see geo/ for provenance.
function local([lon,lat]){return [(lon-39.826183)*103650,(21.4225181-lat)*110720]}
function ring(coords){
 const pts=coords.map(local)
 if(pts.length>2&&Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.01)pts.pop()
 return pts
}
function inside(x,z,poly){
 let hit=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[i],[c,d]=poly[j]
  if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit
 }
 return hit
}
const mosqueIds=['w925367096','r12795517','r12790673','r13020659','w967545523','w967545524','w967545525','w967545526','w967545704','w301820698','w301822142','w136524020','w136524024','w301818188','w301818189','w301818190']
const areas=features.filter(f=>mosqueIds.includes(f.id)).map(f=>({
 ...f,outline:ring(f.points),voids:(f.holes||[]).map(ring),h:parseFloat(f.tags.height)
}))
export function roofElevation(x,z){
 let height=0
 for(const {outline,voids,h} of areas)if(h>height&&inside(x,z,outline)&&!voids.some(hole=>inside(x,z,hole)))height=h
 return height
}
function extent(poly){
 const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
 const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs)
 return {x:(l+r)/2,z:(t+b)/2,w:r-l,d:b-t}
}
function edges(poly,fn){
 for(let i=0;i<poly.length;i++){
  const [x,z]=poly[i],[x2,z2]=poly[(i+1)%poly.length]
  const width=Math.hypot(x2-x,z2-z)
  if(width>.05)fn((x+x2)*.5,(z+z2)*.5,width,Math.atan2(z-z2,x2-x),i)
 }
}


export function makeScene(canvas, {staticFrame=false}={}) {
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,5000)
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
 const mobile=typeof navigator!=='undefined'&&navigator.maxTouchPoints>0
 renderer.setClearColor(0xede7dc)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 const sun=new T.DirectionalLight(0xfff3da,2.04)
 sun.position.set(-255,395,175)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-280,right:280,bottom:-280,top:280,near:1,far:1000})
 sun.shadow.mapSize.setScalar(mobile?1536:2048)
 sun.shadow.normalBias=.07; sun.shadow.bias=-.00015;sun.shadow.radius=2
 scene.add(new T.HemisphereLight(0xfffaff,0xe4d5c6,1.95),sun)
 const pi=Math.PI, tau=pi*2, {sin,cos}=Math
 let seed=127
 function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
 const ivory=0xfff9ed,stone=0xead9bd, edge=0xc5af8c, gold=0xcf993d, dark=0x594e40,green=0x287460
 const boxG=new T.BoxGeometry(), cylG=new T.CylinderGeometry(1,1,1,12), domeG=new T.SphereGeometry(1,14,7,0,tau,0,pi/2), coneG=new T.CylinderGeometry(.06,1,1,12)
 const base=new T.MeshLambertMaterial(),batches=new Map(),dummy=new T.Object3D()
 // Batch small repeated architectural elements, including their contact shadows.
 const tones=new Map()
 function tone(color){if(!tones.has(color))tones.set(color,new T.Color(color));return tones.get(color)}
 function instance(geo,x,y,z,w,h,d,col,a=0,shadow=true,material=base,pitch=0){
   const key=geo.id+'-'+shadow+'-'+material.id
   if(!batches.has(key))batches.set(key,{geo,shadow,material,items:[]})
   dummy.position.set(x,y,z); dummy.rotation.set(pitch,a,0,'YXZ'); dummy.scale.set(w,h,d);dummy.updateMatrix()
   batches.get(key).items.push([dummy.matrix.clone(),tone(col)])
 }
 function box(x,y,z,w,h,d,col,a=0,shadow=true){instance(boxG,x,y,z,w,h,d,col,a,shadow)}
 function cyl(x,y,z,r,h,c,g=cylG,shadow=true){instance(g,x,y,z,r,h,r,c,0,shadow)}
 function mesh(g,m,x,y,z,a=0){
   const obj=new T.Mesh(g,m);obj.position.set(x,y,z);obj.rotation.y=a;obj.receiveShadow=true;scene.add(obj);return obj
 }
 function texture(w,h,draw){
   const c=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');c.width=w;c.height=h
   draw(c.getContext('2d'),w,h)
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
   return t
 }
 const plane=new T.PlaneGeometry()
 function flat(x,z,y,w,d,mat,a=0){
   const o=mesh(plane,mat,x,y,z);o.rotation.order='YXZ';o.rotation.x=-pi/2;o.rotation.y=a;o.scale.set(w,d,1);return o
 }
 const shadowMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,128,ctx=>{
   const g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#49372280');g.addColorStop(.56,'#58382639');g.addColorStop(1,'#6e462300');ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 })})
 function shade(x,z,w,d,y=.08,a=0){instance(plane,x,y,z,w,d,1,0xffffff,a,false,shadowMat,-pi/2)}
 function marble(tint,size){
   const map=texture(512,512,c=>{
    for(let x=0;x<512;x+=32)for(let y=0;y<512;y+=32){c.fillStyle=tint;c.fillRect(x,y,32,32);c.fillStyle='rgba(136,124,110,'+random()*.065+')';c.fillRect(x,y,32,32);c.strokeStyle='#8e795325';c.strokeRect(x,y,32,32)}
    for(let i=0;i<35;i++){
     c.lineWidth=.5;c.strokeStyle='#beb4aa22';c.beginPath()
     let x=random()*512,y=random()*512
     c.moveTo(x,y)
     for(let j=0;j<11;j++){x+=random()*7;y+=random()*6-1;c.lineTo(x,y)}
     c.stroke()
    }
   });map.repeat.set(size,size);return new T.MeshLambertMaterial({map})
 }
 flat(0,0,-.08,4400,4400,marble('#ebe7dd',81))
 flat(0,0,0,205,205,marble('#fffdf9',7))
 const lineMat=new T.MeshLambertMaterial({color:0xd7cdb9})
 for(let r=13;r<71;r+=4.7){
   const ring=mesh(new T.RingGeometry(r,r+.14,128),lineMat,0,.035,0);ring.rotation.x=-pi/2
 }
 // Street network, plazas and built area.
 const streets=new Set(['trunk','trunk_link','motorway','motorway_link','primary','primary_link','residential','secondary','tertiary','unclassified','service'])
 for(const f of features){
   const t=f.tags
   if(!streets.has(t.highway)||t.tunnel==='yes'||Number(t.layer)<0)continue
   let chain=f.points.map(local)
   for(let j=1;j<chain.length;j++){
     const [x,z]=chain[j-1],[x2,z2]=chain[j]
     if(Math.hypot(x,z)>1500)continue
     const a=Math.atan2(z-z2,x2-x),w=Math.hypot(x2-x,z2-z),d=['residential','service'].includes(t.highway)?5.4:10
     box((x+x2)*.5,-.048,(z+z2)*.5,w+1,.025,d,0xd7d2c8,a,false)
     if(d>8)box((x+x2)*.5,-.035,(z+z2)*.5,w,.012,.24,ivory,a,false)
   }
 }
 const cityPalette=[0xf4eee2,0xfff7ea,0xf6f2ec,0xf7e6d1,0xf3efde,0xfcf3e4]
 const windowPatterns=[3,5,7,9].map((rows,i)=>{
   const map=texture(256,256,c=>{
    c.fillStyle='#ffffff';c.fillRect(0,0,256,256)
    for(let y=0;y<rows;y++){
     c.fillStyle='#eae4db';c.fillRect(0,256*y/rows,256,3)
     for(let j=0;j<8;j++){
      c.fillStyle=i%2?'#d8d5ca':'#d1d2c9'
      c.fillRect(32*j+6,256*(y+.26)/rows,20,256*.53/rows)
      c.fillStyle='#fbfaf2';c.fillRect(32*j+15,256*(y+.26)/rows,2,256*.56/rows)
     }
    }
   })
   return new T.MeshLambertMaterial({map})
 })
 // Triangulate roofs and facades directly into a few material batches.
 const solids=new Map()
 const colors=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const roofTile=marble('#fffdfa',1);roofTile.vertexColors=true;roofTile.side=T.DoubleSide
 const cityWindow=new T.MeshLambertMaterial({map:windowPatterns[1].map,side:T.DoubleSide,vertexColors:true})
 function triangle(material,col,a,b,c,uv,cast){
   const key=material.id+'-'+cast
   if(!solids.has(key))solids.set(key,{material,cast,p:[],uv:[],c:[]})
   const group=solids.get(key)
   group.p.push(...a,...b,...c)
   group.uv.push(...uv)
   const rgb=tone(col)
   for(let i=0;i<3;i++)group.c.push(rgb.r,rgb.g,rgb.b)
 }
 function solid(poly,holes,b,h,color,top,city=false){
   if(poly.length<3)return
   const vec=p=>p.map(([x,z])=>new T.Vector2(x,-z))
   const tris=T.ShapeUtils.triangulateShape(vec(poly),holes.map(vec))
   const points=[poly,...holes].flat()
   for(const tri of tris){
     const verts=tri.map(i=>[points[i][0],h,points[i][1]])
     triangle(city||top===0x2a2825?colors:roofTile,top,...verts,tri.flatMap(i=>points[i].map(n=>n*.025)),!city)
   }
   for(const loop of [poly,...holes]){
    for(let i=0;i<loop.length;i++){
     const [x,z]=loop[i],[x2,z2]=loop[(i+1)%loop.length]
     const p=[x,b,z],q=[x2,b,z2],r=[x2,h,z2],s=[x,h,z]
     const u=Math.max(.4,Math.hypot(x2-x,z2-z)/24),v=(h-b)/16
     const mat=city?cityWindow:colors
     triangle(mat,color,p,q,r,[0,0,u,0,u,v],!city)
     triangle(mat,color,p,r,s,[0,0,u,v,0,v],!city)
    }
   }
 }
 for(const f of features){
   const t=f.tags
   if(!t.building||f.id==='r1472531'||f.id==='w103914569'||t['building:part'])continue
   const poly=ring(f.points),bounds=extent(poly)
   if(Math.hypot(bounds.x,bounds.z)>1200||poly.length<3)continue
   const h=parseFloat(t.height)||parseInt(t['building:levels'])*3.2||(t.building==='hotel'?38:t.building==='roof'?5:8+17*random())
   // Compress skyscrapers so they do not occlude the site during rotation.
   const height=h>65?65+Math.log2(h/65)*9:h
   const paint=cityPalette[Math.floor(random()*cityPalette.length)]
   solid(poly,(f.holes||[]).map(ring),0,height,paint,0xf8f3ea,true)
   shade(bounds.x+4,bounds.z-4,bounds.w*1.6+14,bounds.d*1.6+14,.01)
   if(Math.hypot(bounds.x,bounds.z)>600||bounds.w<12||bounds.d<12)continue
   if(inside(bounds.x,bounds.z,poly)){
     box(bounds.x,height+1,bounds.z,bounds.w*.31,2,bounds.d*.35,paint,0,false)
     box(bounds.x,height+2.5,bounds.z,bounds.w*.13,1,bounds.d*.19,0xece7df,0,false)
   }
   edges(poly,(x,z,w,a)=>{if(w>5)box(x,height+.4,z,w,.9,.63,0xe3dacb,a,false)})
 }
 // Repeating limestone arch bays with recessed galleries
 const arch=texture(256,256,c=>{
   c.fillStyle='#f0dfc5';c.fillRect(0,0,256,256)
   for(let i=0;i<256;i+=20){c.fillStyle='#bfa88266';c.fillRect(0,i,256,1)}
   let g=c.createLinearGradient(0,20,0,256);g.addColorStop(0,'#2e251e');g.addColorStop(.7,'#70614f');g.addColorStop(1,'#ab9473')
   c.beginPath();c.moveTo(24,256);c.lineTo(24,135);c.quadraticCurveTo(24,60,128,24);c.quadraticCurveTo(232,60,232,135);c.lineTo(232,256)
   c.strokeStyle='#bda788';c.lineWidth=30;c.stroke();c.strokeStyle='#fff9eb';c.lineWidth=20;c.stroke();c.setLineDash([14,16]);c.strokeStyle='#9c8465';c.lineWidth=17;c.stroke();c.fillStyle=g;c.fill()
   for(let x of [0,235]){c.fillStyle='#fff6da';c.fillRect(x,131,21,125);c.fillStyle='#bd9052';c.fillRect(x,134,21,8);c.fillRect(x,231,21,5)}
   c.fillStyle='#463220';c.fillRect(126,26,3,84)
   c.fillStyle='#d19f53';c.fillRect(119,100,18,27)
   c.fillStyle='#ffe4a4';c.fillRect(122,103,12,21)
   c.fillStyle='#b9986e';c.fillRect(18,131,221,4)
   c.fillStyle='#746858';c.fillRect(18,198,221,6)
   for(let j=0;j<6;j++){c.fillStyle='#837561';c.fillRect(j*37+25,145,3,49)}
 })
 const archMaterials=new Map()
 function facade(x,y,z,a,w,h,n){
   if(!archMaterials.has(n)){
    const map=arch.clone();map.repeat.x=n;map.needsUpdate=true
    archMaterials.set(n,new T.MeshLambertMaterial({map}))
   }
   instance(plane,x,y,z,w,h,1,0xffffff,a,false,archMaterials.get(n))
 }
 function dome(x,y,z,r){
   cyl(x,y+.23,z,r,.48,edge);cyl(x,y+.56,z,r*.97,.29,ivory)
   cyl(x,y+.7,z,r*.94,r*.73,0xfaf4e7,domeG)
   cyl(x,y+.9+r*.73,z,r*.089,.6,gold,coneG)
   shade(x,z,r*3.4,r*3.4,y+.04)
 }
 // The old Ottoman colonnade, main two-floor arcade, Masaa and extensions.
 function arcade(poly,b,h,levels,inner=false){
   const orientation=T.ShapeUtils.isClockWise(poly.map(([x,z])=>new T.Vector2(x,z)))
   edges(poly,(x,z,w,heading)=>{
    const a=heading+(orientation!==inner?0:pi),s=sin(a),c=cos(a)
    const lheight=(h-b)/levels
    const n=Math.max(1,Math.round(w/(lheight*.79)))
    for(let floor=0;floor<levels;floor++){
      const low=b+floor*lheight
      if(w>3.3)facade(x+s*.06,low+lheight*.48,z+c*.06,a,w,lheight*.96,n)
      box(x,low+lheight-.58,z,w,.63,1.32,edge,a)
      box(x,low+lheight-.15,z,w,.42,1.44,ivory,a)
      if(w>6&&Math.hypot(x,z)<250)for(let j=0;j<n;j++){
        const l=(j/n-.5)*w
        box(x+l*c,low+lheight*.5,z-l*s,.71,lheight,.93,ivory,a)
        box(x+l*c,low+lheight*.48,z-l*s,.97,.6,1.23,edge,a)
      }
    }
    box(x,h+.5,z,w,1,.58,stone,a)
    if(Math.hypot(x,z)<220)for(let j=0;j<Math.floor(w/1.65);j++){
      const l=(j+.5)*1.65-w/2
      box(x+l*c,h+1.17,z-l*s,.67,.44,.7,ivory,a)
    }
   })
 }
 for(const f of areas){
  const {outline,voids,h,tags:t,id}=f
  const low=Number(t.min_height)||0
  const {x,z,w,d}=extent(outline)
  if(t['roof:shape']==='dome'){
    solid(outline,voids,low,h-Number(t['roof:height']),stone,ivory)
    dome(x,h-Number(t['roof:height']),z,Math.min(w,d)*.47)
    continue
  }
  solid(outline,voids,low,h,stone,0xf5ebd9)
  const levels=Math.max(1,Math.round((h-low)/11))
  arcade(outline,low,h,levels)
  for(const hole of voids)arcade(hole,low,h,levels,true)
 }
 const colonnade=areas.find(f=>f.id==='w925367096')
 const gallery=areas.find(f=>f.id==='r12795517')
 const massaa=areas.find(f=>f.id==='r12790673')
 // Dome rows run along the real inner colonnade boundary.
 edges(colonnade.outline,(x,z,w,a,i)=>{
  if(i>13)return
  const c=cos(a),s=sin(a),m=Math.sign(s*x+c*z)
  const n=Math.max(1,Math.round(w/8.4))
  for(let j=0;j<n;j++){
    const l=((j+.5)/n-.5)*w
    for(let r of [4.45,13.1]){
     const dx=x+l*c+r*m*s,dz=z-l*s+r*m*c
     if(inside(dx,dz,colonnade.outline))dome(dx,9.5,dz,Math.min(3.8,w/n*.45))
    }
  }
 })
 // Long marble inlays on the roof, cut to the footprint.
 edges(gallery.voids[0],(x,z,w,a)=>{
   const c=cos(a),s=sin(a),m=Math.sign(s*x+c*z)
   for(let l=-w*.5+4.2;l<w*.5;l+=8.4){
    for(let r of [4.5,12.8,21.2,29.6,38]){
     const dx=x+l*c+r*m*s,dz=z-l*s+r*m*c
     if(inside(dx,dz,gallery.outline)&&!inside(dx,dz,gallery.voids[0])){
       box(dx,21.08,dz,8.16,.12,.36,edge,a,false)
       if(r===21.2){
        box(dx,21.4,dz,6.5,.71,2.9,ivory,a)
        box(dx,21.84,dz,5.7,.22,2.4,0x77a7a0,a)
        box(dx,22.02,dz,.3,.23,2.4,ivory,a)
       }
     }
    }
   }
 })
 // Cornice lighting rims the upper walking deck.
 edges(gallery.voids[0],(x,z,w,a)=>{
   const m=Math.sign(sin(a)*x+cos(a)*z)
   for(let j=0;j<Math.floor(w/7);j++){
    const l=(j+.5)*7-w/2
    const dx=x+l*cos(a)+m*sin(a)*.5,dz=z-l*sin(a)+m*cos(a)*.5
    cyl(dx,23.5,dz,.14,4.5,edge)
    cyl(dx,25.53,dz,.53,.31,ivory)
    cyl(dx,25.87,dz,.28,.4,gold)
   }
 })
 // Glazed skylights follow the gallery's longitudinal axis.
 const axis=.114
 for(let i=-19;i<=16;i++){
   const z=i*9.3-99,x=125.8+z*.114
   for(let l of [-13,0,13]){
    const dx=x+l*cos(axis),dz=z-l*sin(axis)
    if(!inside(dx,dz,massaa.outline))continue
    box(dx,30.52,dz,l?8:11,1.05,9.1,ivory,axis)
    box(dx,31.17,dz,l?6.8:9.8,.33,8.5,l?0x93b9ad:0x619a94,axis)
    box(dx,31.44,dz,.38,.36,8.5,ivory,axis)
   }
 }
 // Thirteen surveyed minaret locations with lanterns and crescent finials.
 const crescent=new T.TorusGeometry(.94,.18,7,22,pi*1.55)
 crescent.rotateZ(.73*pi)
 function tower(x,z,H){
  const tall=H>100,k=tall?1.27:1,w=tall?5.2:4.2
  const up=h=>h*H/90
  const sections=[
    [0,36,w,stone],[36,38,w*1.12,edge],[38,41,w*1.24,ivory],[41,43,w*.92,ivory],
    [43,48,w*.85,dark],[48,49,w*1.25,stone],[49,50,w*1.38,ivory],[50,51.3,w*1.37,green],
    [51.3,71,w*.77,ivory],[71,72,w*.91,stone],[72,73,w*1.07,ivory],
    [73,76.8,w*.64,dark],[76.8,77.8,w,stone],[77.8,78.8,w*1.08,green],[78.8,82,w*.56,ivory],
    [84.1,88,w*.042,gold]
  ]
  for(const [lo,hi,r,col] of sections)cyl(x,up((hi+lo)*.5),z,r,up(hi-lo),col)
  cyl(x,up(82),z,w*.62,up(2.8),ivory,domeG)
  for(let i=0;i<10;i++){
    const a=i*tau/10
    for(let [lo,hi,r,width,col] of [[41,48,1,.48,ivory],[50,71,.765,.19,stone],[72,76.8,.83,.41,ivory],[48,49.4,1.2,.35,gold],[77,78,.97,.29,gold]]){
      box(x+w*r*sin(a),up((hi+lo)*.5),z+w*r*cos(a),width*k,up(hi-lo),.48*k,col,a)
    }
  }
  for(const y of [85,86])cyl(x,up(y),z,.63*k,.84*k,gold,domeG)
  instance(crescent,x,up(88.9),z,k,k,k,gold,.49)
 }
 for(const f of features){
  if(f.tags['tower:type']!=='minaret')continue
  const {x,z}=extent(ring(f.points))
  tower(x,z,Math.max(Number(f.tags.height),Number(f.tags.min_height)))
 }
 // Gate pavilions at the main entrances.
 for(const [x,z,a] of [[-35.49,163.13,-.207],[34.38,-165.75,pi-.203],[-167.23,-35.4,-pi/2-.21],[-221.49,142.4,-.992],[-212.59,-318.13,pi+.59]]){
   const s=sin(a),c=cos(a),h=z<-250?42:26
   box(x,h*.5,z,29,h,9,stone,a)
   facade(x+s*4.6,h*.435,z+c*4.6,a,26,h*.87,3)
   box(x+s*4.5,h*.89,z+c*4.5,28,.61,1.55,edge,a)
   box(x,h,z,30,1.3,10,ivory,a)
   for(let j=-8;j<=8;j++)box(x+1.66*j*c+4*s,h+1.3,z-1.66*j*s+4*c,.92,1.33,1,ivory,a)
   for(let j=0;j<5;j++)box(x+s*(5+j),.59-j*.14,z+c*(5+j),27,.32,2,ivory,a)
 }
 // Escalator lanes occupy the mapped center lines. Height is diagrammatic.
 const used=new Set()
 for(const f of features){
  if(!f.tags.conveying||f.tags.conveying==='no')continue
  const [x,z]=local(f.points[0]),[u,v]=local(f.points.at(-1))
  const key=[Math.round(x),Math.round(z)].join(',')
  if(used.has(key))continue
  used.add(key)
  const length=Math.hypot(u-x,v-z),a=Math.atan2(u-x,v-z),c=cos(a),s=sin(a)
  const b=roofElevation((x+u)/2,(z+v)/2),n=Math.min(24,Math.ceil(length/.6))
  for(let i=0;i<n;i++){
   const k=(i+.5)/n
   box(x+(u-x)*k,b+.48+.96*k,z+(v-z)*k,2.3,.63,length/n*.93,0x797e77,a)
  }
  for(let l of [-1.24,1.24]){
   instance(boxG,(x+u)*.5+l*c,b+1.38,(z+v)*.5-l*s,.31,1.14,length,ivory,a,true,base,-Math.atan2(.96,length))
   instance(boxG,(x+u)*.5+l*c,b+2,(z+v)*.5-l*s,.19,.22,length,green,a,true,base,-Math.atan2(.96,length))
  }
 }
 // Bent, tapered palm fronds keep a readable silhouette at street level.
 const frond=new T.BufferGeometry()
 const verts=[]
 for(let j=0;j<=5;j++){
  const u=j/5,w=sin(u*pi)*.75,y=sin(u*pi)*1.18-u*u*.8
  verts.push(-w,y,u*4,0,y+.27,u*4,w,y,u*4)
 }
 const ix=[]
 for(let i=0;i<5;i++)for(let j=0;j<2;j++){let k=i*3+j;ix.push(k,k+3,k+1,k+1,k+3,k+4)}
 frond.setAttribute('position',new T.Float32BufferAttribute(verts,3));frond.setIndex(ix);frond.computeVertexNormals()
 const leaves=new T.MeshLambertMaterial({side:T.DoubleSide})
 for(const [x,z] of [[-152,220],[-120,225],[-90,210],[-63,198],[-30,200],[0,200],[33,188],[69,177],[107,155],[142,134],[181,92],[185,56],[190,20],[181,-27],[176,-58],[168,-95],[168,-130],[-267,108],[-279,71],[-275,30],[-268,-15]]){
   shade(x,z,20,20);cyl(x,.2,z,3.5,.5,ivory);cyl(x,.52,z,3.3,.24,0x99a66b);cyl(x,4,z,.42,8,0x967451)
   for(let k=0;k<12;k++){
     const b=k*tau/12+random()*.22
     instance(frond,x,8,z,1.4,1.3,k%2?1:1.6,k%2?0x859858:0x577947,b,true,leaves,k%2?-.44:0)
   }
 }
 // Kaaba and embroidered belt
 const K=0x161519
 shade(0,0,28,27)
 const kaba=ring(features.find(f=>f.id==='w950018451').points)
 solid(kaba,[],0,14.75,K,0x2a2825)
 // Jacquard and raised gilt embroidery. Interlaced geometric motifs avoid
 // presenting invented or distorted script as the sacred inscriptions.
 const cloth=texture(512,512,c=>{
   c.fillStyle='#141317';c.fillRect(0,0,512,512)
   for(let x=0;x<512;x+=4){
    c.fillStyle='rgba(255,247,207,'+random()*.035+')';c.fillRect(x,0,2,512)
   }
   for(let x=-64;x<512;x+=64)for(let y=0;y<544;y+=32){
    c.strokeStyle='#242328';c.lineWidth=2.2
    c.beginPath();c.moveTo(x,y);c.lineTo(x+32,y-15);c.lineTo(x+64,y);c.stroke()
   }
 })
 cloth.repeat.set(2,3)
 const clothMat=new T.MeshLambertMaterial({map:cloth})
 const beltMap=texture(1024,128,c=>{
   c.fillStyle='#151313';c.fillRect(0,0,1024,128)
   for(let y of [3,11,18,105,112,121]){c.fillStyle='#ffda82';c.fillRect(0,y,1024,y===11||y===112?6:3)}
   c.strokeStyle='#edb959';c.lineWidth=4
   for(let j=0;j<4;j++){
     c.beginPath();c.roundRect(256*j+6,27,244,69,32);c.stroke()
     for(let i=0;i<7;i++){
       const x=256*j+36+i*31
       for(let a of [-.61,.61]){
         c.beginPath();c.ellipse(x,61,11,25,a,0,tau);c.stroke()
       }
       c.fillStyle='#ffdf86';c.fillRect(x-3,54,7,14)
     }
   }
 })
 beltMap.repeat.x=1.5
 const belt=new T.MeshBasicMaterial({map:beltMap})
 const medallionMap=texture(256,256,c=>{
   c.fillStyle='#100f14';c.fillRect(0,0,256,256);c.translate(128,128)
   c.strokeStyle='#e8b357';c.lineWidth=7
   for(let j=0;j<2;j++){
    c.strokeRect(-77,-77,154,154)
    c.rotate(pi/4)
   }
   for(let j=0;j<8;j++){
    c.beginPath();c.ellipse(0,34,20,25,0,0,tau);c.stroke();c.rotate(pi/4)
   }
   c.beginPath();c.arc(0,0,64,0,tau);c.stroke()
 })
 const medallion=new T.MeshBasicMaterial({map:medallionMap})
 const doorMap=texture(384,640,c=>{
   const g=c.createLinearGradient(0,0,384,0)
   for(let [t,color] of [[0,'#a76b26'],[.25,'#f6c658'],[.53,'#d39633'],[.76,'#f4cc74'],[1,'#8d5a1d']])g.addColorStop(t,color)
   c.fillStyle=g;c.fillRect(0,0,384,640)
   for(let x of [0,192]){
     c.strokeStyle='#885721';c.lineWidth=6
     for(let k of [4,15,23])c.strokeRect(x+k,k,192-2*k,640-2*k)
     for(let y of [96,274,465,568]){
       c.save();c.translate(x+96,y);c.strokeStyle='#9e6922';c.lineWidth=4
       if(y===96||y===568){
        for(let a=0;a<5;a++){c.strokeRect(-56,-39+a*15,112,12)}
       }else{
        c.strokeRect(-66,-85,132,170);c.strokeRect(-60,-80,120,160)
        c.beginPath();c.ellipse(0,0,49,61,0,0,tau);c.stroke()
        for(let k=0;k<10;k++){
         c.rotate(pi/5)
         c.beginPath();c.ellipse(0,22,11,20,0,0,tau);c.stroke()
        }
       }
       c.restore()
     }
   }
 })
 const door=new T.MeshBasicMaterial({map:doorMap})
 edges(kaba,(x,z,w,heading)=>{
  const a=heading+pi,s=sin(a),c=cos(a)
  function trim(l,y,width,h,col,dist=.055){box(x+s*dist+c*l,y,z+c*dist-s*l,width,h,.09,col,a,false)}
  function panel(l,y,width,h,mat,dist=.12){instance(plane,x+s*dist+c*l,y,z+c*dist-s*l,width,h,1,0xffffff,a,false,mat)}
  panel(0,7.55,w,14.56,clothMat,.014)
  trim(0,14.8,w+.19,.44,K)
  trim(0,15.02,w+.2,.045,0x625744)
  trim(0,14.56,w+.25,.11,0x302a22)
  trim(0,.19,w+.56,.37,stone)
  for(let i=-3;i<=3;i++){
    trim(i*w/7,.55,.084,.33,gold)
    trim(i*w/7,5.68,.018,9.51,0x1b191a,.043)
  }
  trim(0,11.53,w+.1,1.35,0xf2ba4c)
  panel(0,11.53,w,1.13,belt)
  for(let j=0;j<7;j++){
   const l=(j-3)*w/7
   if(j%2)panel(l,10.02,.87,.91,medallion)
   else panel(l,10.03,1.22,.47,belt)
  }
  if(x>4&&z<0){
   const offset=-w*.256
   trim(offset,5.89,3.12,8.84,gold,.16)
   trim(offset,5.89,2.98,8.51,K,.25)
   trim(offset,4.16,2.23,4.64,gold,.32)
   panel(offset,4.16,2.18,4.6,door,.38)
   trim(offset,4.16,.042,4.6,dark,.41)
   for(let j of [-1,1]){
    for(let y of [2.49,3.96,5.43])panel(offset+j*1.31,y,.3,.83,medallion,.39)
    trim(offset+j*1.15,4.25,.06,4.77,gold,.41)
   }
   for(let y of [6.94,7.67,9.62])panel(offset,y,2.75,.63,belt,.36)
   for(let j=-1;j<=1;j++)panel(offset+j*.88,8.68,.81,.88,medallion,.36)
  }
  if(z<-4){
    box(x+s*1.04,14.58,z+c*1.04,.55,.36,2.5,gold,a)
    trim(0,14.42,.35,.41,gold,2.18)
  }
 })
 // Silver-setting surround at the Black Stone corner.
 instance(headSphere(),7.45,1.54,2.15,.32,.5,.34,0xd1c9bc,.5,false)
 instance(headSphere(),7.68,1.54,2.21,.16,.29,.16,K,.5,false)
 function headSphere(){return new T.SphereGeometry(1,12,8)}
 for(const f of features){
   if(f.tags['roof:shape']==='saltbox')solid(ring(f.points),[],0,1.23,ivory,ivory)
 }
 const mx=12.7,mz=-6.73
 for(const [y,r,h,col] of [[.25,1.08,.5,ivory],[.63,.88,.33,gold],[1.57,.68,1.55,0x9e703e],[2.49,.81,.4,gold]])cyl(mx,y,mz,r,h,col)
 cyl(mx,2.69,mz,.77,.91,gold,domeG);shade(mx,mz,5,5)
 for(let i=0;i<8;i++)cyl(mx+sin(i*pi/4)*.71,1.52,mz+cos(i*pi/4)*.71,.07,1.59,gold)
 for(let i=0;i<41;i++){
   const a=i*tau/41,x=60*sin(a),z=60*cos(a)
   cyl(x,3,z,.18,6,gold);cyl(x,6,z,.52,.9,green);cyl(x,6.6,z,.57,.6,gold,coneG)
 }
 const robe=new T.LatheGeometry([[.93,0],[.81,.33],[.69,.63],[.94,.89],[.74,.96],[.42,1]].map(p=>new T.Vector2(p[0],p[1]-.5)),7)
 const head=new T.SphereGeometry(1,7,5)
 for(let i=0;i<1070;i++){
   const a=random()*tau,r=29+random()*31,x=r*sin(a),z=r*cos(a)
   if(z<-5&&z>-16&&Math.abs(x)<12)continue
   const col=random()>.25?0xe7e2d8:0x685e59,h=1.22+random()*.28
   instance(robe,x,h*.5,z,.31,h,.23,col,a)
   instance(head,x,h+.12,z,.18,.22,.18,0xb49273,a,false)
 }
 for(const {material,p,c,uv,cast} of solids.values()){
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
   geometry.setAttribute('color',new T.Float32BufferAttribute(c,3))
   geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geometry.computeVertexNormals()
   const obj=new T.Mesh(geometry,material)
   obj.castShadow=cast;obj.receiveShadow=cast
   scene.add(obj)
 }
 for(const {geo,shadow,material,items} of batches.values()){
  const group=new T.InstancedMesh(geo,material,items.length)
  items.forEach(([matrix,color],i)=>{group.setMatrixAt(i,matrix);group.setColorAt(i,color)})
  group.castShadow=shadow;group.receiveShadow=material!==shadowMat;scene.add(group)
 }
 // Concentric streams have different angular speeds but similar walking speeds.
 // Each stream is one Object3D, so rotating it requires no per-person matrix writes.
 const movingRings=[]
 if(!staticFrame){
   for(let i=0;i<6;i++){
     const r=16.65+i*2.07
     const n=Math.round(r*2.41)
     const group=new T.Group(),bodies=new T.InstancedMesh(robe,base,n),heads=new T.InstancedMesh(head,base,n),shadows=new T.InstancedMesh(plane,shadowMat,n)
     for(let j=0;j<n;j++){
       const a=(j+random()*.4)*tau/n,radius=r+random()*.8
       const x=sin(a)*radius,z=cos(a)*radius,h=1.23+random()*.25
       dummy.rotation.set(0,a,0)
       dummy.position.set(x,h*.5,z);dummy.scale.set(.32,h,.24);dummy.updateMatrix()
       bodies.setMatrixAt(j,dummy.matrix);bodies.setColorAt(j,tone(random()>.22?0xe6e1d8:0x615751))
       dummy.position.y=h+.12;dummy.scale.set(.18,.22,.18);dummy.updateMatrix()
       heads.setMatrixAt(j,dummy.matrix);heads.setColorAt(j,tone(0xb49273))
       dummy.position.set(x+.31,.045,z-.21);dummy.rotation.set(-pi/2,.53,0,'YXZ');dummy.scale.set(1.65,.66,1);dummy.updateMatrix()
       shadows.setMatrixAt(j,dummy.matrix)
     }
     group.add(bodies,heads,shadows);scene.add(group)
     movingRings.push({group,rate:(.83+random()*.22)/r})
   }
 }
 const vector=new T.Vector3()
 let width,height
 function resize(w,h){
  width=w||canvas.clientWidth;height=h||canvas.clientHeight
  const cap=mobile?1900000:3650000
  renderer.setPixelRatio(w?1:Math.min(window.devicePixelRatio,1.85,Math.sqrt(cap/(width*height))))
  renderer.setSize(width,height,false)
 }
 let animation=0,prev=0
 const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
 function animate(now){
   animation=0
   if(canvas.style.opacity==="0"||!canvas.isConnected||canvas.getClientRects().length===0||reduced?.matches)return
   if(now-prev>60){
    prev=now
    for(const {group,rate} of movingRings)group.rotation.y=(now*.001)*rate
    renderer.render(scene,camera)
   }
   animation=requestAnimationFrame(animate)
 }
 function draw({x,z,angle,tilt,scale,cx,cy}){
  if(movingRings.length){
   cancelAnimationFrame(animation)
   if(!reduced?.matches&&Math.hypot(x,z)<100&&scale>1.2)animation=requestAnimationFrame(animate)
  }
  const unit=1/scale
  Object.assign(camera,{left:-cx*unit,right:(width-cx)*unit,top:cy*unit,bottom:-(height-cy)*unit})
  camera.position.set(x+2200*sin(angle)*cos(tilt),2200*sin(tilt),z+2200*cos(angle)*cos(tilt))
  camera.lookAt(x,0,z);camera.updateProjectionMatrix()
  renderer.render(scene,camera)
 }
 function project(x,z,y=0){
   vector.set(x,y,z).project(camera)
   return [(vector.x+1)*width/2,(1-vector.y)*height/2]
 }
 return {resize,draw,project}
}
