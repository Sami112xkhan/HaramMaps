// Local pedestrian previews. OSM node IDs define junctions, including indoors.
// Coincident coordinates, line crossings and POI proximity never join two ways.
import features from './features.json' with {type:'json'}
import topology from './topology.json' with {type:'json'}
import region from './region-routing.json' with {type:'json'}

const east = 103650, north = 110720
const metres = (a,b) => Math.hypot((a[0]-b[0])*east, (a[1]-b[1])*north)
const splitLevels = value => value == null ? [] : String(value).split(/[;,]/).map(x=>x.trim()).filter(Boolean)
const blocked = new Set(topology.blocked)
const maxGap = 12
const nodes = new Map(), segments = [], graph = new Map()

function edge(from,to,distance,stairs) {
  if (!graph.has(from.ref)) graph.set(from.ref,[])
  graph.get(from.ref).push({from,to,distance,stairs})
}
const regionalLevels=Object.assign({},...region.map(f=>f.levels))
for(const f of region)for(const id of f.blocked)blocked.add(id)
const ways=[
  ...features.map(f=>({...f,refs:topology.links[f.id]})),
  ...region
]
for (const {id,points,tags,refs:ids} of ways) {
  if (!ids || tags.conveying || tags.construction || tags.area==='yes') continue
  const levels = splitLevels(tags.level)
  const stairs = tags.highway==='steps'
  const transition = stairs || tags.incline || (tags.bridge && levels.length!==1)
  const vertices = points.map((pt,i)=>{
    const ref = ids[i]
    const local = splitLevels(topology.levels[ref]??regionalLevels[ref])
    const level = local.length===1 ? local[0] : levels.length===1 ? levels[0] : null
    if (blocked.has(ref) || (level!==null && levels.length && !levels.includes(level))) return null
    return {pt,ref,level}
  })
  for (let i=1;i<vertices.length;i++) {
    const a=vertices[i-1], b=vertices[i]
    if (!a || !b || (a.level!==null && b.level!==null && a.level!==b.level && !transition)) continue
    const length=metres(a.pt,b.pt)
    if (!length) continue
    nodes.set(a.ref,a.pt)
    nodes.set(b.ref,b.pt)
    const forward=tags.oneway!=='-1', backward=tags.oneway!=='yes'
    if (forward) edge(a,b,length,stairs)
    if (backward) edge(b,a,length,stairs)
    segments.push({id,a,b,length,forward,backward,stairs})
  }
}

function closest(pt,{a,b,length}) {
  const dx=(b.pt[0]-a.pt[0])*east, dy=(b.pt[1]-a.pt[1])*north
  const f=Math.max(0,Math.min(1,((pt[0]-a.pt[0])*east*dx+(pt[1]-a.pt[1])*north*dy)/(length*length)))
  const xy=[a.pt[0]+(b.pt[0]-a.pt[0])*f,a.pt[1]+(b.pt[1]-a.pt[1])*f]
  return {xy,f,gap:metres(pt,xy)}
}

function snaps(place,stepFree) {
  if (!Number.isFinite(place?.lon) || !Number.isFinite(place.lat)) return []
  if (stepFree && place.wheelchair==='no') return []
  const pt=[place.lon,place.lat], levels=splitLevels(place.level)
  const candidates=[]
  let best=maxGap
  // For stairs and escalators approach an actual landing, not a nearby
  // unrelated corridor across a wall or on a different floor.
  const landing=['stairs','escalator'].includes(place.kind) && topology.links[place.id]
  for (const seg of segments) {
    const {a,b,stairs}=seg
    if (stepFree && stairs) continue
    let snap
    if (landing) {
      const f=landing.includes(a.ref) ? 0 : landing.includes(b.ref) ? 1 : -1
      if (f===-1) continue
      const xy=f===0?a.pt:b.pt
      snap={xy,f,gap:metres(pt,xy)}
    } else snap=closest(pt,seg)
    if (snap.gap>best+0.01 || snap.gap>maxGap) continue
    const level=snap.f===0 ? a.level : snap.f===1 ? b.level : a.level??b.level
    if (levels.length && level!==null && !levels.includes(level)) continue
    if (levels.length && level===null && snap.gap>0.05 && !landing) continue
    best=Math.min(best,snap.gap)
    candidates.push({...snap,seg,level:level??(levels.length===1?levels[0]:null)})
  }
  return candidates.filter(c=>c.gap<=best+0.01)
}

function attachments(snap,start) {
  const {seg,f}=snap, {a,b,forward,backward,length}=seg
  const options=[]
  if (!f || (start ? backward : forward)) options.push({v:a,d:length*f})
  if (f===1 || (start ? forward : backward)) options.push({v:b,d:length*(1-f)})
  return options
}

const compatible=(a,b)=>a===null || b===null || a===b

/** Returns only mapped walking segments, in [lon,lat] order. No gap connectors.
 *  Length is horizontal distance in metres. stepFree excludes steps and
 *  escalators. Neither mode certifies access or current crowd-control rules.
 */
export function walk(start,end,{stepFree=false}={}) {
  const starts=snaps(start,stepFree), ends=snaps(end,stepFree)
  if (!starts.length || !ends.length) return null
  const queue=[], costs=new Map()
  let result=null
  function finish(route,dest,via,distance,stairs) {
    if (result && result.length<=distance) return
    const points=[dest.xy]
    for (let link=via;link;link=link.prev) points.push(nodes.get(link.ref))
    points.push(route.xy)
    points.reverse()
    result={points:points.filter((p,i)=>i===0 || metres(p,points[i-1])>0.001),
      length:distance,gaps:[route.gap,dest.gap],stairs}
  }
  function push(ref,level,cost,stairs,source,prev) {
    const key=ref+':'+level
    if ((costs.get(key)??Infinity)<=cost || result && cost>=result.length) return
    costs.set(key,cost)
    queue.push({ref,key,level,cost,stairs,source,prev})
  }
  for (const s of starts) {
    for (const t of ends) {
      if (s.seg!==t.seg || !compatible(s.level,t.level)) continue
      if (s.f<t.f ? s.seg.forward : s.seg.backward)
        finish(s,t,null,Math.abs(s.f-t.f)*s.seg.length,s.seg.stairs)
    }
    for (const {v,d} of attachments(s,true)) push(v.ref,v.level??s.level,d,d>0&&s.seg.stairs,s,null)
  }
  const targets=ends.flatMap(t=>attachments(t,false).map(edge=>({...edge,t})))
  // The local network is small. Use Dijkstra with a separate state for each
  // floor, carrying known levels through edges with no explicit floor.
  while (queue.length) {
    queue.sort((a,b)=>b.cost-a.cost)
    const link=queue.pop()
    if (link.cost>costs.get(link.key)) continue
    if (result && result.length<=link.cost) break
    for (const {v,d,t} of targets) {
      if (link.ref===v.ref && compatible(link.level,v.level??t.level))
        finish(link.source,t,link,link.cost+d,link.stairs || d>0&&t.seg.stairs)
    }
    for (const e of graph.get(link.ref)??[]) {
      if (stepFree && e.stairs || !compatible(link.level,e.from.level)) continue
      // Changing floors requires explicit mapped transition endpoints.
      if (e.from.level===null && !compatible(link.level,e.to.level)) continue
      push(e.to.ref,e.to.level??link.level,link.cost+e.distance,link.stairs||e.stairs,link.source,link)
    }
  }
  if (!result || result.points.length<2 || result.length<1) return null
  return result
}
