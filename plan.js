// Offline vector plan. Coordinates are local east/south metres relative to
// the Kaaba. Keep the projection in sync with the GPS adapter and pin layer.
import features from './geo/features.json'
import trees from './geo/trees.json'

const local = ([lon,lat]) => [(lon-39.826183)*103650,(21.4225181-lat)*110720]
const metric = ([x,y],[a,b]) => Math.hypot(x-a,y-b)
const tau = 2*Math.PI
const roadWidth = {motorway:12,trunk:11,primary:9,secondary:8,tertiary:7,
  unclassified:6,residential:5,living_street:4,service:3.6,construction:5}
const mosque = new Set(['r1472531','r12795517','r18852997','r13020659','r12790673'])
const adornment = new Set(['w315911894','w103914569','w473301379'])
const districts = {
  r1472531:'#cbded2', r12795517:'#d6e5d9',r18852997:'#c6dfd4',
  r13020659:'#c6dfd4',r12790673:'#b2d6cd'
}

function geometry(f) {
  const points = f.points.map(local)
  const path = new Path2D()
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  let distance=0
  const at = [0]
  for (let i=0;i<points.length;i++) {
    const [x,z] = points[i]
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,z);bottom=Math.max(bottom,z)
    if (i) {
      path.lineTo(x,z)
      distance += metric(points[i],points[i-1])
      at.push(distance)
    } else path.moveTo(x,z)
  }
  if (metric(points[0],points.at(-1))<.01) path.closePath()
  // The three central objects are rendered separately on top of the marble.
  for (const ring of f.id==='r12792656'?[]:f.holes || []) {
    path.moveTo(...local(ring[0]))
    for (let i=1;i<ring.length;i++) path.lineTo(...local(ring[i]))
    path.closePath()
  }
  const t=f.tags
  return { id:f.id,t,points,path,left,right,top,bottom,at,distance,
    cx:(left+right)/2,cy:(top+bottom)/2,size:Math.max(right-left,bottom-top),
    height:parseFloat(t.height)||0, levels:t.level?.split(/[,;]/) }
}

function compile() {
  const layers = {land:[],plazas:[],streets:[],blocks:[],roofs:[],sections:[],
    parts:[],indoor:[],walls:[],walks:[],steps:[],central:[],names:[],minarets:[]}
  for (const source of features) {
    const f=geometry(source)
    const {id,t,cx,cy}=f
    if (id==='r11321727') continue // Worship area duplicates the building.
    if (adornment.has(id)) layers.central.push(f)
    else if (id==='r12792656') layers.mataf=f
    else if (t.highway==='pedestrian' && t.type==='multipolygon') layers.plazas.push(f)
    else if (mosque.has(id)) layers.sections.push(f)
    else if (t.landuse) layers.land.push(f)
    else if (t.highway) {
      const key=t.highway.replace(/_link$/,'')
      if (roadWidth[key]) {
        f.width=roadWidth[key]*(key===t.highway?1:.61)
        layers.streets.push(f)
        if (t.name && !t.tunnel) layers.names.push(f)
      } else if (t.highway==='steps') layers.steps.push(f)
      else layers.walks.push(f)
    } else if (t.indoor==='wall'||t.barrier) layers.walls.push(f)
    else if (t.indoor) layers.indoor.push(f)
    else if (t['building:part'] || t['tower:type']) {
      if (t['tower:type']) layers.minarets.push(f)
      else if (cx>-410 && cx<172 && cy>-410 && cy<200) layers.parts.push(f)
      else layers.roofs.push(f)
    } else if (t.building || t.amenity) {
      layers.blocks.push(f)
      if (!t.amenity && t.name && Math.hypot(cx,cy)>285) layers.names.push(f)
    }
  }
  layers.streets.sort((a,b)=>(+a.t.layer||0)-(+b.t.layer||0))
  layers.parts.sort((a,b)=>a.height-b.height||b.size-a.size)
  layers.roofs.sort((a,b)=>a.height-b.height)
  layers.sections.sort((a,b)=>Number(b.id==='r1472531')-Number(a.id==='r1472531'))
  layers.names.sort((a,b)=>(b.width||0)-(a.width||0)||b.distance-a.distance)
  return layers
}

const borders = new Path2D()
for (let radius=16;radius<96;radius+=4.6) {
  borders.moveTo(radius,0)
  borders.arc(0,0,radius,0,tau)
}
const grid = new Path2D()
for (let i=-340;i<340;i+=2) {
  grid.moveTo(i,-340);grid.lineTo(i,340)
  grid.moveTo(-340,i);grid.lineTo(340,i)
}

export function makePlan(canvas) {
  const surface=canvas.getContext('2d',{alpha:false})
  const tile=document.createElement('canvas')
  const buffer=tile.getContext('2d',{alpha:false})
  let ctx=surface,cache
  const layers=compile()
  const foliage=trees.map(local)
  let width,height,dpr,view,c,s,k
  function resize() {
    dpr=Math.min(2,window.devicePixelRatio||1)
    cache=null
    // A hidden plan can be initialized while the 3D scene is visible.
    width=canvas.clientWidth||canvas.parentElement?.clientWidth
    height=canvas.clientHeight||canvas.parentElement?.clientHeight
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
  }
  function project(x,z) {
    const dx=x-view.x, dz=z-view.z
    return [view.cx+k*(dx*c-dz*s), view.cy+k*(dx*s+dz*c)]
  }
  function fill(path,colour) {
    ctx.fillStyle=colour
    ctx.fill(path,'evenodd')
  }
  function stroke(path,colour,size) {
    ctx.strokeStyle=colour
    ctx.lineWidth=size
    ctx.stroke(path)
  }
  function circle(x,y,r,colour) {
    ctx.fillStyle=colour
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }

  function draw(camera) {
    view=camera
    c=Math.cos(view.angle);s=Math.sin(view.angle);k=view.scale
    const px=1/k
    const offsetX=(width/2-view.cx)*px, offsetY=(height/2-view.cy)*px
    const midX=view.x+c*offsetX+s*offsetY, midY=view.z+c*offsetY-s*offsetX
    const halfX=(Math.abs(c)*width+Math.abs(s)*height)*px/2+12
    const halfY=(Math.abs(s)*width+Math.abs(c)*height)*px/2+12
    const visible=bounds(midX,midY,halfX,halfY)
    surface.setTransform(dpr,0,0,dpr,0,0)
    surface.save()
    surface.translate(view.cx,view.cy);surface.rotate(view.angle);surface.scale(k,k)
    surface.translate(-view.x,-view.z)
    // Reuse an oversized north-up tile at city scale. Street labels are
    // painted separately in screen space so they remain sharp when rotating.
    if (k<1.75) {
      const unit=2**(Math.ceil(4*Math.log2(k))/4)
      if (!cache || cache.level!==view.level || cache.unit!==unit ||
          Math.abs(midX-cache.x)+halfX>cache.rw ||
          Math.abs(midY-cache.y)+halfY>cache.rh) {
        const rw=halfX+116*px, rh=halfY+116*px
        cache={x:midX,y:midY,rw,rh,unit,level:view.level}
        const density=Math.min(unit*dpr,Math.sqrt(3800000/(4*rw*rh)))
        tile.width=Math.ceil(2*rw*density)
        tile.height=Math.ceil(2*rh*density)
        buffer.setTransform(tile.width/(2*rw),0,0,tile.height/(2*rh),0,0)
        buffer.translate(rw-midX,rh-midY)
        ctx=buffer
        terrain(unit,midX,midY,rw,rh)
      }
      const {x,y,rw,rh}=cache
      surface.drawImage(tile,x-rw,y-rh,2*rw,2*rh)
    } else {
      ctx=surface
      terrain(k,midX,midY,halfX,halfY)
    }
    surface.restore()
    ctx=surface
    labelRoads(layers.names,visible)
  }
  function bounds(x,y,w,h) {
    return f=>f.left<=x+w && f.right>=x-w && f.top<=y+h && f.bottom>=y-h
  }
  function terrain(k,x,y,w,h) {
    const px=1/k, visible=bounds(x,y,w,h)
    const selected=f=>visible(f)&&(!view.level || !f.levels || f.levels.includes(view.level))
    const line=Math.max(.12,px*.9)
    ctx.fillStyle='#f3f0e9';ctx.fillRect(x-w-1,y-h-1,2*w+2,2*h+2)
    ctx.lineCap=ctx.lineJoin='round'

    for (const {path,t} of layers.land.filter(visible)) {
      fill(path,['greenfield','grass','cemetery'].includes(t.landuse)?'#d9e6cd':'#ebe5da')
    }
    for (const {path} of layers.plazas.filter(visible)) {
      fill(path,'#fffcf2');stroke(path,'#d6cebc',line)
      if (k>1.1) {
        stroke(path,'#f4ead6',2.6)
        stroke(path,'#d7c8a9',line*.8)
      }
    }

    const roads=layers.streets.filter(visible)
    for (const tunneled of [true,false]) {
      const items=roads.filter(f=>!!f.t.tunnel===tunneled)
      for(const f of items) stroke(f.path,tunneled?'#e7e1d4':'#d7d0c3',f.width+line*2)
      for(const f of items) {
        stroke(f.path,tunneled?'#f8f5ec':f.width>=8?'#fff5d8':'#ffffff',f.width)
        if (tunneled || f.t.highway==='construction') {
          ctx.setLineDash([5,5]);stroke(f.path,'#cfc6b6',line);ctx.setLineDash([])
        }
      }
    }

    const blocks=layers.blocks.filter(visible), sections=layers.sections.filter(visible)
    const shade=Math.min(2,px*3)
    // Offset footprints rather than blurred shadows for quick redraws on phones.
    ctx.save()
    ctx.translate(shade*.48,shade)
    for(const f of blocks) fill(f.path,'#d4cbbb')
    for(const f of sections) fill(f.path,'#9eb8ae')
    ctx.restore()
    for (const {path,t} of blocks) {
      const colour=t.amenity==='parking'?'#d5e0e6':
        t.amenity==='water_point'||t.amenity==='toilets'?'#c9dce1':
        t.building==='bridge'?'#eee2c3':
        t.amenity==='place_of_worship'?'#cddfd3':
        t.building==='hotel'?'#dfd6cf':'#e6e0d6'
      fill(path,colour);stroke(path,'#cec5b8',line*.86)
    }
    for (const f of layers.roofs) if (visible(f)&&f.size*k>4) {
      fill(f.path,f.t['building:material']==='glass'?'#ccd7d9':'#ebe6dc')
      stroke(f.path,'#cdc4b7',line)
    }

    for (const f of sections) {
      fill(f.path,districts[f.id])
      stroke(f.path,'#91b1a4',Math.max(.55,px))
      if (k>.7) {
        ctx.save()
        ctx.clip(f.path,'evenodd')
        if (k>2.4) {
          ctx.save()
          ctx.translate(f.cx,f.cy)
          ctx.rotate(f.id==='r12790673' ? .103 : -.564)
          stroke(grid,'#ffffff44',Math.max(.052,px*.7))
          ctx.restore()
        }
        stroke(f.path,'#fffdf0',4.2)
        stroke(f.path,'#a0b8a5',1.3)
        ctx.restore()
      }
    }
    for (const f of layers.parts) {
      if (!visible(f)||f.size*k<2.4) continue
      const {path,t,cx,cy,size}=f
      const dome=t['roof:shape']==='dome'
      if (!dome && view.level && f.height>28) continue
      if (size>100) {
        stroke(path,'#82a294',line)
        continue
      }
      const colour=dome?'#f6f4df':t['roof:shape']==='skillion'?'#e6efdf':
        t['building:colour']==='#897e62'?'#bdd4c4':'#ecf3e8'
      fill(path,colour)
      stroke(path,dome?'#bba96e':'#98b5a9',line*.72)
      if (dome && size*k>11) circle(cx,cy,Math.max(.4,size*.075),'#b09957')
    }
    for (const f of layers.minarets) if (visible(f)) {
      circle(f.cx,f.cy,3.4,'#84a69b');circle(f.cx,f.cy,2.9,'#fffdec')
      circle(f.cx,f.cy,1.6,'#b6a372')
    }
    for (const [x,z] of foliage) {
      circle(x,z,2.2,'#acc59a');circle(x-.4,z-.4,1.6,'#c1d5b1')
    }

    const plaza=layers.mataf
    if (plaza && visible(plaza)) {
      fill(plaza.path,'#fffef8')
      ctx.save()
      ctx.clip(plaza.path,'evenodd')
      stroke(plaza.path,'#e9e0c9',3.6)
      stroke(plaza.path,'#c5b58b',.75)
      stroke(borders,'#e4ddc9',Math.max(.09,.8*px))
      if (k>3.5) {
        ctx.rotate(-.564)
        stroke(grid,'#e2dcca80',.04)
      }
      ctx.restore()
    }
    if (k>.65) {
      for(const f of layers.indoor.filter(selected)) {
        fill(f.path,'#eef4ea');stroke(f.path,'#97b1a5',line)
      }
      for(const f of layers.walls.filter(selected)) {
        stroke(f.path,'#8e9f92',Math.max(.5,px))
      }
    }

    const walks=layers.walks.filter(selected)
    for (const f of walks) {
      const bridge=f.t.bridge || f.t.highway==='pedestrian'
      const w=Math.max(1.4*px,bridge?3.8:1.9)
      stroke(f.path,bridge?'#cdbf9f':'#93aa9f',w+line)
    }
    for (const f of walks) {
      const bridge=f.t.bridge || f.t.highway==='pedestrian'
      const w=Math.max(1.4*px,bridge?3.8:1.9)
      stroke(f.path,bridge?'#fff7db':'#fcfffb',w)
      if (k>1) {
        ctx.setLineDash([.55,.95])
        stroke(f.path,bridge?'#bba472':'#669f90',Math.max(.23,px*.85))
        ctx.setLineDash([])
      }
    }
    if (k>.75) for (const f of layers.steps.filter(selected)) {
      const w=Math.max(2.2,3*px)
      ctx.lineCap='butt'
      stroke(f.path,f.t.conveying?'#408e80':'#9ba7a0',w)
      ctx.setLineDash([Math.max(.24,px*.8),Math.max(.33,px*1.45)])
      stroke(f.path,'#fffdf4',w*.8)
      ctx.setLineDash([])
      ctx.lineCap='round'
    }
    for (const {id,path,cx,cy} of layers.central.filter(visible)) {
      if (id==='w103914569') {
        ctx.save();ctx.translate(.68,.92)
        fill(path,'#cabda0');ctx.restore()
        stroke(path,'#cfb276',.66)
        fill(path,'#192623')
        ctx.save();ctx.clip(path)
        stroke(path,'#f6cd78',.95)
        stroke(path,'#202829',.55)
        if (k>4) {
          stroke(path,'#f3c55e',1.15)
          stroke(path,'#20272a',.62)
          ctx.lineCap="butt";ctx.setLineDash([.1,.34]);stroke(path,'#fff5bf',.96);ctx.setLineDash([])
        }
        ctx.restore()
      } else if (id==='w315911894') {
        fill(path,'#fbf0d6');stroke(path,'#ae9b68',Math.max(.15,px*.8))
      } else {
        circle(cx,cy,Math.max(.9,px*2),'#b79a51')
        circle(cx,cy,Math.max(.5,px),'#fff2c2')
      }
    }
  }

  function labelRoads(names,visible) {
    const used=[], seen=new Set()
    ctx.direction=view.ar?'rtl':'ltr'
    ctx.textAlign='center';ctx.textBaseline='middle'
    const font=view.ar?'"Noto Sans Arabic Variable"':'"Manrope Variable"'
    for (const f of names) {
      if (!visible(f)) continue
      const road=!!f.width
      const label=f.t[view.ar?'name:ar':'name:en'] ||
        (/[\u0600-\u06ff]/.test(f.t.name)===!!view.ar?f.t.name:null)
      if (!label || seen.has(label)) continue
      if ((road && f.width*k<2.7) || (!road && (k<.7 || f.size*k<93))) continue
      const size=view.ar?13:Math.max(10.5,Math.min(13,10+k*.95))
      ctx.font=(road?650:560)+' '+size+'px '+font+', sans-serif'
      const w=ctx.measureText(label).width+12
      if ((road?f.distance:f.size)*k<w) continue
      let x,y,angle=0
      if (road) {
        const p=f.points
        let best=-Infinity
        for(let i=0;i<p.length-1;i++) {
          let j=i+1
          while(j<p.length-1 && (f.at[j]-f.at[i])*k<w) j++
          const a=project(...p[i]), b=project(...p[j])
          const d=metric(a,b)
          if (d<w*.93 || d<(f.at[j]-f.at[i])*k*.95) continue
          const u=Math.min(1-w/(2*d),Math.max(w/(2*d),
            ((view.cx-a[0])*(b[0]-a[0])+(view.cy-a[1])*(b[1]-a[1]))/(d*d)))
          const mx=a[0]+(b[0]-a[0])*u,my=a[1]+(b[1]-a[1])*u
          const score=Math.min(mx,width-mx,my,height-my)+Math.min(d/w,1.5)*5
          if (score<=best) continue
          best=score;x=mx;y=my
          angle=Math.atan2(b[1]-a[1],b[0]-a[0])
          if (angle>Math.PI/2) angle-=Math.PI
          if (angle< -Math.PI/2) angle+=Math.PI
        }
        if (x===undefined) continue
      } else [x,y]=project(f.cx,f.cy)
      const rw=Math.abs(Math.cos(angle))*w*.5+10
      const rh=Math.abs(Math.sin(angle))*w*.5+11
      if (x<rw||x>width-rw||y<rh||y>height-rh ||
        used.some(b=>Math.abs(x-b.x)<rw+b.rw && Math.abs(y-b.y)<rh+b.rh)) continue
      used.push({x,y,rw,rh});seen.add(label)
      ctx.save();ctx.translate(x,y);ctx.rotate(angle)
      ctx.strokeStyle=road?'#fffdf2':'#f5f1eb';ctx.lineWidth=3
      ctx.fillStyle=road?'#776749':'#756d65'
      ctx.strokeText(label,0,0);ctx.fillText(label,0,0)
      ctx.restore()
    }
  }
  return {resize,draw,project}
}
