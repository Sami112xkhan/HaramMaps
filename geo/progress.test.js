import test from 'node:test'
import assert from 'node:assert/strict'
import {routeProgress,createDeviation} from './progress.js'
import {freshFix,FIX_MAX_AGE} from '../location.js'
test('progress measures along mapped segments and detects lateral distance',()=>{
 const p=routeProgress([[39,21],[39.001,21],[39.001,21.001]],{lon:39.0005,lat:21.0001})
 assert.ok(p.gap>11&&p.gap<12)
 assert.ok(p.along>51&&p.along<53)
 assert.ok(p.remaining>160)
})
test('rerouting requires two reliable off route fixes',()=>{
 const d=createDeviation(),p={gap:40}
 assert.equal(d.update(p,{accuracy:80}),false)
 assert.equal(d.update(p,{accuracy:5}),false)
 assert.equal(d.update(p,{accuracy:5}),true)
 assert.equal(d.update({gap:2},{accuracy:5}),false)
})
test('stale and future fixes cannot start a route',()=>{
 assert.equal(freshFix({time:1000},1000+FIX_MAX_AGE),true)
 assert.equal(freshFix({time:1000},1001+FIX_MAX_AGE),false)
 assert.equal(freshFix({time:1000},999),false)
})

import {nextBend} from './progress.js'
test('upcoming bends describe the mapped line after current progress',()=>{
 const points=[[39.82,21.42],[39.8202,21.42],[39.8202,21.4202]]
 const bend=nextBend(points,{along:5})
 assert.equal(bend.direction,'left')
 assert.ok(bend.distance>10&&bend.distance<20)
 assert.equal(nextBend(points,{along:50}),null)
})
