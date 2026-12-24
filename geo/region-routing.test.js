import test from 'node:test'
import assert from 'node:assert/strict'
import region from './region-routing.json' with {type:'json'}
import {walk} from './walking.js'

test('regional route follows the mapped Tan’im pedestrian way',()=>{
 const way=region.find(w=>w.id==='w682509189')
 const [a,b]=[way.points[0],way.points.at(-1)]
 const point=([lon,lat])=>({lon,lat})
 const route=walk(point(a),point(b))
 assert.ok(route&&route.length>65&&route.length<75)
 assert.deepEqual(route.points[0],a)
 assert.deepEqual(route.points.at(-1),b)
 assert.ok(route.gaps.every(g=>g<.01))
})
