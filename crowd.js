import * as T from 'three'

// Architecture and pilgrims share a depth buffer, including during rotation.
export function makeCrowd(scene,{courtyard,firstFloor,terrace,prayer}){
 const group=new T.Group()
 group.visible=false
 scene.add(group)
 const limit=520
 const material=new T.MeshLambertMaterial()
 const body=new T.InstancedMesh(new T.CylinderGeometry(.22,.28,.87,7),material,limit)
 const head=new T.InstancedMesh(new T.SphereGeometry(.12,7,5),material,limit)
 const leg=new T.InstancedMesh(new T.CylinderGeometry(.07,.075,.47,5),material,limit*2)
 for(const batch of [body,head,leg]){
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.frustumCulled=false
  group.add(batch)
 }
 const dummy=new T.Object3D()
 const point=new T.Vector2()
 const fabric=[0xf8f6ee,0xece8df,0xfffdf8,0xdcd8d0,0x36383e,0x202c36]
 const skin=[0xd2a385,0xb17d5b,0x85543f]
 const color=new T.Color()
 for(let i=0;i<limit;i++){
  color.setHex(fabric[i%fabric.length]);body.setColorAt(i,color)
  leg.setColorAt(i*2,color);leg.setColorAt(i*2+1,color)
  head.setColorAt(i,color.setHex(skin[i%skin.length]))
 }
 function lanes(path){
  const points=path.map(([x,z])=>new T.Vector2(x,z))
  const lengths=[0]
  for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+points[i].distanceTo(points[i-1]))
  return {points,lengths,total:lengths.at(-1)}
 }
 const first=lanes(firstFloor),upper=lanes(terrace)
 function sample(track,d){
  let i=1
  while(i<track.lengths.length-1&&track.lengths[i]<d)i++
  const a=track.points[i-1],b=track.points[i]
  point.copy(a).lerp(b,(d-track.lengths[i-1])/(track.lengths[i]-track.lengths[i-1]||1))
  return Math.atan2(b.x-a.x,b.y-a.y)
 }
 function transform(batch,i,x,y,z,heading,pitch=0,scale=1){
  dummy.position.set(x,y,z)
  dummy.rotation.set(pitch,heading,0,'YXZ')
  dummy.scale.setScalar(scale)
  dummy.updateMatrix()
  batch.setMatrixAt(i,dummy.matrix)
 }
 let lastKey,lastFrame
 function update({level,scale,visible,time}){
  const supported=['','0','1','2','roof'].includes(level)
  group.visible=visible&&supported&&scale>.62
  if(!group.visible)return false
  const frame=Math.floor(time/50),count=scale>1.35?520:320
  const key=level+':'+count
  if(lastKey===key&&lastFrame===frame)return true
  lastKey=key;lastFrame=frame
  const track=level==='1'?first:upper
  const deck=level==='1'?9.5:level==='2'?20:level==='roof'?21.2:.04
  for(let i=0;i<count;i++){
   let x,z,heading,y=deck
   if(!level&&i>=count-55&&prayer.length){
    const person=prayer[(i-(count-55))%prayer.length]
    heading=Math.atan2(-person.x,-person.z)
    transform(body,i,person.x,.31,person.z,heading,-.79,.69)
    transform(head,i,person.x+.23*Math.sin(heading),.41,person.z+.23*Math.cos(heading),heading,0,.8)
    for(let side=0;side<2;side++)
     transform(leg,i*2+side,person.x,.08,person.z,heading,Math.PI/2,.66)
    continue
   }
   if(level==='0'||!level&&i<Math.min(count,courtyard.length)){
    const row=courtyard[i%courtyard.length]
    const angle=row.angle+time*.001*row.speed/row.radius
    x=Math.sin(angle)*row.radius;z=Math.cos(angle)*row.radius
    heading=Math.PI/2-angle
   }else{
    const lane=i%5-2
    const d=(i*.61803398875)%1*track.total
    heading=sample(track,(d+time*.00086)%track.total)
    x=point.x+Math.cos(heading)*lane*.51
    z=point.y-Math.sin(heading)*lane*.51
    if(!level||level==='0')y=21.2
   }
   const stride=Math.sin(time*.009+i*1.7)*.37
   transform(body,i,x,y+.86,z,heading,0,.91+i%7*.025)
   transform(head,i,x,y+1.43,z,heading)
   for(let side=0;side<2;side++){
    const offset=(side-.5)*.19
    transform(leg,i*2+side,x+Math.cos(heading)*offset,y+.26,z-Math.sin(heading)*offset,heading,side?stride:-stride)
   }
  }
  for(const batch of [body,head,leg]){
   batch.count=batch===leg?count*2:count
   batch.instanceMatrix.needsUpdate=true
  }
  return true
 }
 return {update}
}
