import test from 'node:test'
import assert from 'node:assert/strict'
import {walk} from './walking.js'
import pois from './pois.json' with {type:'json'}
import features from './features.json' with {type:'json'}
import topology from './topology.json' with {type:'json'}

const poi = id=>pois.find(p=>p.id===id)
const gate = n=>pois.find(p=>p.kind==='gate'&&p.ref===String(n))
const kaaba = poi('w103914569')
const point = p=>[p.lon,p.lat]
const distance = (a,b)=>Math.hypot((a[0]-b[0])*103650,(a[1]-b[1])*110720)
const routable=features.filter(f=>topology.links[f.id] && !f.tags.conveying)
const stepFree={stepFree:true}

test('source export retains matching node geometry, Arabic labels, coordinates and identifiers',()=>{
  const byNode=new Map()
  for(const f of routable) {
    const refs=topology.links[f.id]
    assert.equal(f.points.length,refs.length)
    refs.forEach((id,i)=>{
      if(byNode.has(id))assert.deepEqual(byNode.get(id),f.points[i])
      byNode.set(id,f.points[i])
    })
  }
  assert.equal(new Set(pois.map(p=>p.id)).size,pois.length)
  for(const place of pois) {
    assert.match(place.en,/[a-zA-Z]/)
    assert.match(place.ar,/[ا-ي]/)
    assert.ok(place.lon>=39.815 && place.lon<=39.838)
    assert.ok(place.lat>=21.414 && place.lat<=21.432)
  }
})

test('Gate 1 to Kaaba stops at mapped path, never appends centroid',()=>{
  const route=walk(gate(1),kaaba)
  assert.ok(route.stairs)
  assert.deepEqual(route.points[0],point(gate(1)))
  assert.deepEqual(route.points.at(-1),point(poi('n1199442721')))
  assert.equal(route.gaps[0],0)
  assert.ok(route.gaps[1]>7 && route.gaps[1]<8)
  assert.equal(walk(gate(1),kaaba,stepFree),null)
})

test('Gate 1 to King Fahd Gate has exact endpoints and step-free paths',()=>{
  const route=walk(gate(1),gate(79),stepFree)
  assert.deepEqual(route.points[0],point(gate(1)))
  assert.deepEqual(route.points.at(-1),point(gate(79)))
  assert.deepEqual(route.gaps,[0,0])
  assert.equal(route.stairs,false)
  assert.ok(route.length>380 && route.length<390)
})

test('stairs change the routing result for Umrah Gate',()=>{
  const regular=walk(gate(1),gate(40))
  const avoid=walk(gate(1),gate(40),stepFree)
  assert.ok(regular.stairs && !avoid.stairs)
  assert.ok(regular.length<avoid.length)
})

test('a mapped escalator is approached at its landing, not traversed',()=>{
  const escalator=poi('w949057306')
  const route=walk(gate(1),escalator,stepFree)
  assert.ok(route.length>58&&route.length<62)
  assert.equal(route.stairs,false)
  const mapped=features.find(f=>f.id===escalator.id)
  assert.ok(mapped.points.some(p=>distance(p,route.points.at(-1))<0.001))
})

test('out-of-range, inaccessible, invalid and missing connections return null',()=>{
  for(const end of [undefined,{},gate(1),{lat:0,lon:0},{...gate(5),level:50},poi('n4589923996')]) {
    assert.equal(walk(gate(1),end),null)
  }
  assert.equal(walk(gate(1),{...gate(5),wheelchair:'no'},stepFree),null)
})

test('one-way Tawaf path respects direction',()=>{
  const [p,q]=features.find(f=>f.id==='w584197021').points
  const coord=([lon,lat])=>({lon,lat,level:'-1'})
  const along=walk(coord(p),coord(q))
  const reverse=walk(coord(q),coord(p))
  assert.ok(Math.abs(along.length-distance(p,q))<0.01)
  assert.ok(!reverse || reverse.length>along.length*5)
})

test('no step-free preview uses a forbidden segment',()=>{
  const valid=routable.filter(f=>f.tags.highway!=='steps')
  const pairKey=(a,b)=>a.join(',')+' '+b.join(',')
  const mapped=new Set()
  for(const f of valid){
    for(let i=1;i<f.points.length;i++){
      if(f.tags.oneway!=='-1')mapped.add(pairKey(f.points[i-1],f.points[i]))
      if(f.tags.oneway!=='yes')mapped.add(pairKey(f.points[i],f.points[i-1]))
    }
  }
  let count=0
  for(const destination of pois){
    const r=walk(gate(1),destination,stepFree)
    if(!r)continue
    assert.ok(!r.stairs && r.gaps.every(d=>d<=12))
    let length=0
    for(let i=1;i<r.points.length;i++){
      const p=r.points[i-1],q=r.points[i]
      length+=distance(p,q)
      if(!mapped.has(pairKey(p,q))){
        // Last segment may finish partway along an edge.
        assert.equal(i,r.points.length-1)
        assert.ok(valid.some(f=>f.points.some((pt,j)=>{
          if(!j)return false
          const from=f.points[j-1]
          const onLine=x=>Math.abs(distance(from,x)+distance(x,pt)-distance(from,pt))<0.001
          return onLine(p)&&onLine(q)
        })))
      }
    }
    assert.ok(Math.abs(length-r.length)<0.01)
    count++
  }
  assert.ok(count>50)
})
