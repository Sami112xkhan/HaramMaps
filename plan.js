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
const day = {districts:{
  r1472531:'#cbded2', r12795517:'#d6e5d9',r18852997:'#c6dfd4',
  r13020659:'#c6dfd4',r12790673:'#b2d6cd'
},
  ground:'#f3f0e9', green:'#d9e6cd', land:'#ebe5da', plaza:'#fffcf2',
  plazaEdge:'#d6cebc', plazaStripe:'#f4ead6', plazaLine:'#d7c8a9', tunnelEdge:'#e7e1d4',
  roadEdge:'#d7d0c3', tunnel:'#f8f5ec', artery:'#fff5d8', street:'#ffffff',
  tunnelLine:'#cfc6b6', shadow:'#d4cbbb', mosqueShadow:'#9eb8ae', parking:'#d5e0e6',
  water:'#c9dce1', bridge:'#eee2c3', prayer:'#cddfd3', hotel:'#dfd6cf',
  building:'#e6e0d6', buildingEdge:'#cec5b8', glass:'#ccd7d9', roof:'#ebe6dc',
  roofLine:'#cdc4b7', galleryLine:'#91b1a4', galleryTiles:'#ffffff44', galleryTrim:'#fffdf0',
  galleryEdge:'#a0b8a5', inset:'#82a294', dome:'#f6f4df', skylight:'#e6efdf',
  skillion:'#bdd4c4', section:'#ecf3e8', domeLine:'#bba96e', sectionLine:'#98b5a9',
  domeTip:'#b09957', tower:'#84a69b', towerTrim:'#fffdec', towerTip:'#b6a372',
  tree:'#acc59a', canopy:'#c1d5b1', mataf:'#fffef8', matafEdge:'#e9e0c9',
  matafRim:'#c5b58b', rings:'#e4ddc9', marble:'#e2dcca80', room:'#eef4ea',
  roomEdge:'#97b1a5', wall:'#8e9f92', crossingEdge:'#cdbf9f', pathEdge:'#93aa9f',
  crossing:'#fff7db', path:'#fcfffb', crossingDot:'#bba472', pathDot:'#669f90',
  conveyor:'#408e80', stair:'#9ba7a0', step:'#fffdf4', roadHalo:'#fffdf2',
  buildingHalo:'#f5f1eb', roadLabel:'#776749', buildingLabel:'#756d65'
}
const night = {districts:{
  r1472531:'#274f4c',r12795517:'#365952',r18852997:'#2b554e',
  r13020659:'#315e57',r12790673:'#2e665f'
},
  ground:'#14242d', green:'#263e3a', land:'#202d35', plaza:'#37474c',
  plazaEdge:'#637175', plazaStripe:'#716550', plazaLine:'#928262', tunnelEdge:'#172029',
  roadEdge:'#101e25', tunnel:'#293945', artery:'#827055', street:'#526570',
  tunnelLine:'#7b8888', shadow:'#0b151f', mosqueShadow:'#0b191f', parking:'#334e64',
  water:'#3c627a', bridge:'#675d47', prayer:'#365951', hotel:'#364552',
  building:'#2d414b', buildingEdge:'#476172', glass:'#395260', roof:'#3a5059',
  roofLine:'#536773', galleryLine:'#608f82', galleryTiles:'#80b3a538', galleryTrim:'#8baa9c',
  galleryEdge:'#598175', inset:'#69958a', dome:'#917f5e', skylight:'#3c625f',
  skillion:'#42766f', section:'#406b68', domeLine:'#d3b87e', sectionLine:'#729e92',
  domeTip:'#e2c07e', tower:'#709182', towerTrim:'#ccc496', towerTip:'#e3c18c',
  tree:'#497661', canopy:'#619076', mataf:'#495753', matafEdge:'#867451',
  matafRim:'#c8ab73', rings:'#656e62', marble:'#7a806477', room:'#477064',
  roomEdge:'#65897e', wall:'#99b6aa', crossingEdge:'#534b3f', pathEdge:'#193437',
  crossing:'#b19a6c', path:'#799c94', crossingDot:'#4c4035', pathDot:'#234943',
  conveyor:'#2e9988', stair:'#849690', step:'#33434a', roadHalo:'#182128',
  buildingHalo:'#182128', roadLabel:'#f5e4c3', buildingLabel:'#d2dde2'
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

function compile(data) {
  const layers = {land:[],plazas:[],streets:[],blocks:[],roofs:[],sections:[],
    parts:[],indoor:[],walls:[],walks:[],steps:[],central:[],names:[],minarets:[]}
  for (const source of data) {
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
      if ((!t.amenity || t.building==='mosque') && t.name && Math.hypot(cx,cy)>285) layers.names.push(f)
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
  const layers=compile(features)
  const foliage=trees.map(local)
  let width,height,dpr,view,c,s,k,theme=day,loading=false
  // Keep the wider city network off the critical path. Its geometry is
  // built in short batches to avoid monopolising the main thread on iOS.
  async function loadCity() {
    loading=true
    try {
      const data=(await import('./geo/roads.json')).default
      for(let i=0; i<data.length; i+=350) {
        const batch=compile(data.slice(i,i+350))
        for(const key of Object.keys(batch)) layers[key].push(...batch[key])
        await new Promise(resolve=>setTimeout(resolve,0))
      }
      layers.names.sort((a,b)=>(b.width||0)-(a.width||0)||b.distance-a.distance)
      layers.streets.sort((a,b)=>(+a.t.layer||0)-(+b.t.layer||0))
      cache=null
      if(view && canvas.style.visibility!=='hidden') draw(view)
    } catch (err) {
      console.warn('City map could not load. Using the mosque area.',err)
      setTimeout(()=>{loading=false},30000)
    }
  }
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
    theme=view.night ? night : day
    if(!loading) loadCity()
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
    if (k<2.7) {
      const unit=cache && k>cache.unit*.75 && k<cache.unit*1.18 ? cache.unit : k
      if (!cache || cache.theme!==theme || cache.level!==view.level || cache.unit!==unit ||
          Math.abs(midX-cache.x)+halfX>cache.rw ||
          Math.abs(midY-cache.y)+halfY>cache.rh) {
        const rw=halfX+116*px, rh=halfY+116*px
        cache={theme,x:midX,y:midY,rw,rh,unit,level:view.level}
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
    ctx.fillStyle=theme.ground;ctx.fillRect(x-w-1,y-h-1,2*w+2,2*h+2)
    ctx.lineCap=ctx.lineJoin='round'

    for (const {path,t} of layers.land.filter(visible)) {
      fill(path,['greenfield','grass','cemetery'].includes(t.landuse)?theme.green:theme.land)
    }
    for (const {path} of layers.plazas.filter(visible)) {
      fill(path,theme.plaza);stroke(path,theme.plazaEdge,line)
      if (k>1.1) {
        stroke(path,theme.plazaStripe,2.6)
        stroke(path,theme.plazaLine,line*.8)
      }
    }

    const roads=layers.streets.filter(f=>visible(f) && (k>.25 || f.width>=5) && (k>.15 || f.width>=7))
    for (const tunneled of [true,false]) {
      const items=roads.filter(f=>!!f.t.tunnel===tunneled)
      for(const f of items) stroke(f.path,tunneled?theme.tunnelEdge:theme.roadEdge,f.width+line*2)
      for(const f of items) {
        stroke(f.path,tunneled?theme.tunnel:f.width>=8?theme.artery:theme.street,f.width)
        if (tunneled || f.t.highway==='construction') {
          ctx.setLineDash([5,5]);stroke(f.path,theme.tunnelLine,line);ctx.setLineDash([])
        }
      }
    }

    const blocks=layers.blocks.filter(f=>visible(f)&&f.size*k>3), sections=layers.sections.filter(visible)
    const shade=Math.min(2,px*3)
    // Offset footprints rather than blurred shadows for quick redraws on phones.
    ctx.save()
    ctx.translate(shade*.48,shade)
    for(const f of blocks) fill(f.path,theme.shadow)
    for(const f of sections) fill(f.path,theme.mosqueShadow)
    ctx.restore()
    for (const {path,t} of blocks) {
      const colour=t.amenity==='parking'?theme.parking:
        t.amenity==='water_point'||t.amenity==='toilets'?theme.water:
        t.building==='bridge'?theme.bridge:
        t.amenity==='place_of_worship'||t.building==='mosque'?theme.prayer:
        t.building==='hotel'?theme.hotel:theme.building
      fill(path,colour);stroke(path,theme.buildingEdge,line*.86)
    }
    for (const f of layers.roofs) if (k>.38&&visible(f)&&f.size*k>4) {
      fill(f.path,f.t['building:material']==='glass'?theme.glass:theme.roof)
      stroke(f.path,theme.roofLine,line)
    }

    for (const f of sections) {
      fill(f.path,theme.districts[f.id])
      stroke(f.path,theme.galleryLine,Math.max(.55,px))
      if (k>.7) {
        ctx.save()
        ctx.clip(f.path,'evenodd')
        if (k>2.4) {
          ctx.save()
          ctx.translate(f.cx,f.cy)
          ctx.rotate(f.id==='r12790673' ? .103 : -.564)
          stroke(grid,theme.galleryTiles,Math.max(.052,px*.7))
          ctx.restore()
        }
        stroke(f.path,theme.galleryTrim,4.2)
        stroke(f.path,theme.galleryEdge,1.3)
        ctx.restore()
      }
    }
    for (const f of layers.parts) {
      if (!visible(f)||f.size*k<2.4) continue
      const {path,t,cx,cy,size}=f
      const dome=t['roof:shape']==='dome'
      if (!dome && view.level && f.height>28) continue
      if (size>100) {
        stroke(path,theme.inset,line)
        continue
      }
      const colour=dome?theme.dome:t['roof:shape']==='skillion'?theme.skylight:
        t['building:colour']==='#897e62'?theme.skillion:theme.section
      fill(path,colour)
      stroke(path,dome?theme.domeLine:theme.sectionLine,line*.72)
      if (dome && size*k>11) circle(cx,cy,Math.max(.4,size*.075),theme.domeTip)
    }
    for (const f of layers.minarets) if (visible(f)) {
      circle(f.cx,f.cy,3.4,theme.tower);circle(f.cx,f.cy,2.9,theme.towerTrim)
      circle(f.cx,f.cy,1.6,theme.towerTip)
    }
    for (const [x,z] of foliage) {
      circle(x,z,2.2,theme.tree);circle(x-.4,z-.4,1.6,theme.canopy)
    }

    const plaza=layers.mataf
    if (plaza && visible(plaza)) {
      fill(plaza.path,theme.mataf)
      ctx.save()
      ctx.clip(plaza.path,'evenodd')
      stroke(plaza.path,theme.matafEdge,3.6)
      stroke(plaza.path,theme.matafRim,.75)
      stroke(borders,theme.rings,Math.max(.09,.8*px))
      if (k>3.5) {
        ctx.rotate(-.564)
        stroke(grid,theme.marble,.04)
      }
      ctx.restore()
    }
    if (k>.65) {
      for(const f of layers.indoor.filter(selected)) {
        fill(f.path,theme.room);stroke(f.path,theme.roomEdge,line)
      }
      for(const f of layers.walls.filter(selected)) {
        stroke(f.path,theme.wall,Math.max(.5,px))
      }
    }

    const walks=k>.22 ? layers.walks.filter(selected) : []
    for (const f of walks) {
      const bridge=f.t.bridge || f.t.highway==='pedestrian'
      const w=Math.max(1.4*px,bridge?3.8:1.9)
      stroke(f.path,bridge?theme.crossingEdge:theme.pathEdge,w+line)
    }
    for (const f of walks) {
      const bridge=f.t.bridge || f.t.highway==='pedestrian'
      const w=Math.max(1.4*px,bridge?3.8:1.9)
      stroke(f.path,bridge?theme.crossing:theme.path,w)
      if (k>1) {
        ctx.setLineDash([.55,.95])
        stroke(f.path,bridge?theme.crossingDot:theme.pathDot,Math.max(.23,px*.85))
        ctx.setLineDash([])
      }
    }
    if (k>.75) for (const f of layers.steps.filter(selected)) {
      const w=Math.max(2.2,3*px)
      ctx.lineCap='butt'
      stroke(f.path,f.t.conveying?theme.conveyor:theme.stair,w)
      ctx.setLineDash([Math.max(.24,px*.8),Math.max(.33,px*1.45)])
      stroke(f.path,theme.step,w*.8)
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
      if (road && f.distance*k < 50) continue
      if ((road && f.width*k<Math.min(2.7,k*10)) || (!road && (k<.7 || f.size*k<93))) continue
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
      ctx.strokeStyle=road?theme.roadHalo:theme.buildingHalo;ctx.lineWidth=3
      ctx.fillStyle=road?theme.roadLabel:theme.buildingLabel
      ctx.strokeText(label,0,0);ctx.fillText(label,0,0)
      ctx.restore()
    }
  }
  return {resize,draw,project}
}
