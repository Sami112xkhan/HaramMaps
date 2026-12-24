import { installGestures } from '../gestures.js'
import assert from 'node:assert/strict'
import test from 'node:test'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, `${a} ~= ${b}`)
const fixture=(options={})=>{
  const camera={x:4,z:-10,angle:.7,tilt:.78,zoom:1}
  const dimensions=()=>({cx:190,cy:310,scale:3*camera.zoom})
  const canvas=Object.assign(new EventTarget(),{
    closest(){return null},
    getBoundingClientRect(){return {left:10,top:62}},
    setPointerCapture(){}
  })
  const events=[]
  const dispose=installGestures({canvas,view:camera,target:camera,dimensions,
    move:(patch,duration)=>{Object.assign(camera,patch);events.push(['move',duration])},
    zoom:(factor,p)=>{events.push(['zoom',factor,p.clientX,p.clientY])},
    onTap:(x,y)=>events.push(['tap',x,y]),
    onTilt:angle=>events.push(['tilt',angle]),reduced:{matches:true},...options})
  function emit(type,id,x,y,extra={}){
    canvas.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{
      pointerId:id,clientX:x,clientY:y,pointerType:'touch',button:0,...extra
    }))
  }
  function worldPoint(x,y) {
    const {cx,cy,scale}=dimensions()
    const u=(x-10-cx)/scale, v=(y-62-cy)/(scale*Math.sin(camera.tilt))
    const c=Math.cos(camera.angle),s=Math.sin(camera.angle)
    return [camera.x+u*c+v*s,camera.z+v*c-u*s]
  }
  const pointMatch=(coords,x,y)=>worldPoint(x,y).forEach((n,i)=>close(n,coords[i]))
  return {camera,events,dispose,worldPoint,pointMatch,
    down:emit.bind(null,'pointerdown'),drag:emit.bind(null,'pointermove'),up:emit.bind(null,'pointerup'),emit}
}
test('Pan is anchored under a single finger',()=>{
 const f=fixture(), start=f.worldPoint(160,300)
 f.down(1,160,300);f.drag(1,243,310);f.up(1,243,310)
 f.pointMatch(start,243,310);f.dispose()
})
test('Moving pinch + twist stays anchored. A remaining finger pans without jumping',()=>{
 const f=fixture(), start=f.worldPoint(190,330)
 f.down(1,150,330);f.down(2,230,330)
 f.drag(1,120,335);f.drag(2,280,375)
 close(f.camera.zoom,Math.hypot(160,40)/80)
 assert.ok(f.camera.angle>.8)
 f.pointMatch(start,200,355)
 f.up(2,280,375)
 const left=f.worldPoint(120,335)
 f.drag(1,160,300);f.up(1,160,300)
 f.pointMatch(left,160,300);f.dispose()
})
test('Parallel vertical swipes tilt and keep the camera centered',()=>{
 const f=fixture()
 f.down(1,130,330);f.down(2,250,330)
 for (let y=330;y>220;y-=5) {
  f.drag(1,130,y);f.drag(2,250,y)
 }
 close(f.camera.tilt,.43)
 close(f.camera.x,4);close(f.camera.z,-10);close(f.camera.angle,.7)
 close(f.camera.zoom,1);f.dispose()
})
test('Double tap, two finger tap, and wheel apply anchored zoom',()=>{
 const f=fixture()
 f.down(1,110,300);f.up(1,110,300);f.down(2,110,300);f.up(2,110,300)
 f.down(1,110,300);f.down(2,210,300);f.up(1,110,300);f.up(2,210,300)
 f.emit('wheel',0,80,290,{deltaY:-120})
 assert.deepEqual(f.events.filter(e=>e[0]==='zoom'),[['zoom',2,110,300],['zoom',.5,160,300],['zoom',Math.exp(.264),80,290]])
 f.dispose()
})
test('Only a stationary single tap triggers a hit test',async()=>{
 const f=fixture()
 f.down(1,110,300);f.emit('pointercancel',1,110,300)
 f.down(2,120,310);f.up(2,120,310)
 await new Promise(resolve=>setTimeout(resolve,330))
 assert.deepEqual(f.events.filter(e=>e[0]==='tap'),[['tap',110,248]])
 f.dispose()
})
test('A large, simultaneous two-finger swipe snaps cached rendering overhead',()=>{
 const f=fixture({cached:true})
 f.down(1,120,250);f.down(2,200,250)
 f.drag(1,120,305);f.drag(2,200,305)
 close(f.camera.tilt,Math.PI/2-.0001)
 close(f.camera.angle,.7);close(f.camera.zoom,1);f.dispose()
})
test('Tap followed immediately by dragging still only pans',()=>{
 const f=fixture({zoomRange:[.21,7]}),start=f.worldPoint(280,130)
 f.down(1,280,130);f.up(1,280,130)
 f.down(2,280,130);f.drag(2,280,285)
 close(f.camera.zoom,1);f.pointMatch(start,280,285)
 f.drag(2,280,680);f.up(2,280,680)
 close(f.camera.zoom,1);f.pointMatch(start,280,680)
 assert.equal(f.events.some(e=>e[0]==='zoom'),false)
 f.dispose()
})
test('A missed pointermove at release never counts as a second tap',()=>{
 const f=fixture()
 f.down(1,110,300);f.up(1,110,300)
 f.down(2,110,300);f.up(2,150,350)
 assert.equal(f.events.some(e=>e[0]==='zoom'),false)
 close(f.camera.zoom,1);f.dispose()
})
test('A vertical spread pinches without tilting',()=>{
 const f=fixture()
 f.down(1,150,300);f.down(2,150,400)
 f.drag(1,150,250);f.drag(2,150,450)
 close(f.camera.zoom,2);close(f.camera.tilt,.78)
 assert.equal(f.events.some(e=>e[0]==='tilt'),false)
 f.dispose()
})
test('Holding one finger after the second lifts does not zoom out',async()=>{
 const f=fixture()
 f.down(1,110,300);f.down(2,210,300);f.up(1,110,300)
 await new Promise(resolve=>setTimeout(resolve,265))
 f.up(2,210,300)
 assert.equal(f.events.some(e=>e[0]==='zoom'),false)
 f.dispose()
})
test('A flick coasts with bounded momentum when motion is enabled',async()=>{
 const f=fixture({reduced:{matches:false}})
 f.down(1,160,300)
 await new Promise(resolve=>setTimeout(resolve,20))
 f.drag(1,240,300)
 const dragged=f.camera.x
 f.up(1,240,300)
 assert.ok(f.camera.x<dragged && dragged-f.camera.x<=60)
 assert.ok(f.events.at(-1)[1]<=420)
 f.dispose()
})
test('A held two finger swipe waits for the matching pointer event',async()=>{
 const f=fixture()
 f.down(1,130,330);f.down(2,250,330)
 await new Promise(resolve=>setTimeout(resolve,50))
 f.drag(1,130,280)
 close(f.camera.zoom,1);close(f.camera.tilt,.78)
 f.drag(2,250,280)
 close(f.camera.zoom,1)
 close(f.camera.tilt,.78-50*.0056)
 f.up(1,130,280);f.up(2,250,280);f.dispose()
})
test('Moving one of two held fingers still allows a pinch',async()=>{
 const f=fixture()
 f.down(1,130,330);f.down(2,250,330)
 f.drag(2,310,330)
 await new Promise(resolve=>setTimeout(resolve,35))
 close(f.camera.zoom,1.5)
 f.up(2,310,330);f.up(1,130,330);f.dispose()
})
