import test from 'node:test'
import assert from 'node:assert/strict'
import {createLocation} from './location.js'
test('watch survives timeout and resumes after a fresh position',()=>{
 const oldNav=Object.getOwnPropertyDescriptor(globalThis,'navigator')
 const oldSecure=Object.getOwnPropertyDescriptor(globalThis,'isSecureContext')
 const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window')
 let success,error,cleared=[]
 Object.defineProperty(globalThis,'isSecureContext',{value:true,configurable:true})
 Object.defineProperty(globalThis,'window',{value:{addEventListener(){}},configurable:true})
 Object.defineProperty(globalThis,'navigator',{value:{geolocation:{
  watchPosition(s,e){success=s;error=e;return 7},clearWatch(id){cleared.push(id)}
 }},configurable:true})
 try{
  const gps=createLocation(()=>{})
  gps.start()
  error({code:3})
  assert.equal(gps.status,'timeout')
  assert.deepEqual(cleared,[])
  success({coords:{latitude:21.4148493,longitude:39.8282077,accuracy:8},timestamp:Date.now()})
  assert.equal(gps.status,'active')
  assert.equal(gps.fix.accuracy,8)
  error({code:3})
  assert.equal(gps.status,'active')
  gps.stop()
  assert.deepEqual(cleared,[7])
  assert.equal(gps.fix,null)
  success({coords:{latitude:21,longitude:39,accuracy:8},timestamp:Date.now()})
  assert.equal(gps.fix,null)
 }finally{
  for(const [key,desc] of [['navigator',oldNav],['isSecureContext',oldSecure],['window',oldWindow]]){
   if(desc)Object.defineProperty(globalThis,key,desc)
   else delete globalThis[key]
  }
 }
})
