// Regional context from the licensed OSM snapshot. Unknown heights remain flat.
import * as T from 'three'
import roads from './geo/roads.json'
const local=([lon,lat])=>[(lon-39.826183)*103650,(21.4225181-lat)*110720]
export function addRegion(scene){
 const positions=[],colors=[],palette=new Map()
 const color=hex=>{if(!palette.has(hex))palette.set(hex,new T.Color(hex));return palette.get(hex)}
 function tri(a,b,c,hex){
  positions.push(...a,...b,...c)
  const v=color(hex);for(let i=0;i<3;i++)colors.push(v.r,v.g,v.b)
 }
 for(const f of roads){
  const t=f.tags,pts=f.points.map(local)
  if(t.building&&pts.length>=4){
   if(Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.1)pts.pop()
   if(pts.length<3)continue
   const height=parseFloat(t.height)
   const h=Number.isFinite(height)&&height>0?height:0
   const v=pts.map(([x,z])=>new T.Vector2(x,-z))
   const faces=T.ShapeUtils.triangulateShape(v,[])
   for(const face of faces){
    const p=face.map(i=>[pts[i][0],h+.015,pts[i][1]])
    tri(...p,t.building==='hotel'?0xded1bd:0xe4dcd0)
   }
   if(h)for(let i=0;i<pts.length;i++){
    const [x,z]=pts[i],[u,v]=pts[(i+1)%pts.length]
    tri([x,0,z],[u,0,v],[u,h,v],0xd2c3ad)
    tri([x,0,z],[u,h,v],[x,h,z],0xd2c3ad)
   }
  }else if(t.highway){
   const width=({motorway:6,trunk:5,primary:4,secondary:3.5,tertiary:3,residential:2.4,footway:.7,pedestrian:1.1})[t.highway]??1.8
   for(let i=1;i<pts.length;i++){
    const [x,z]=pts[i-1],[u,v]=pts[i],len=Math.hypot(u-x,v-z)
    if(!len)continue
    const dx=(v-z)/len*width,dz=(x-u)/len*width,y=-.025
    tri([x+dx,y,z+dz],[u+dx,y,v+dz],[u-dx,y,v-dz],0xf7ead3)
    tri([x+dx,y,z+dz],[u-dx,y,v-dz],[x-dx,y,z-dz],0xf7ead3)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 scene.add(mesh)
}
