// Horizontal distance to a mapped route. GPS cannot establish a floor.
const east=103650,north=110720
const length=(a,b)=>Math.hypot((a[0]-b[0])*east,(a[1]-b[1])*north)
export function routeProgress(points,fix){
  if(!points?.length||!Number.isFinite(fix?.lon)||!Number.isFinite(fix?.lat))return null
  const p=[fix.lon,fix.lat]
  let best=null,travel=0
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=length(a,b)
    if(!d)continue
    const dx=(b[0]-a[0])*east,dy=(b[1]-a[1])*north
    const f=Math.max(0,Math.min(1,((p[0]-a[0])*east*dx+(p[1]-a[1])*north*dy)/(d*d)))
    const xy=[a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]
    const gap=length(p,xy)
    if(!best||gap<best.gap)best={gap,along:travel+f*d,segment:i-1,point:xy}
    travel+=d
  }
  return best?{...best,total:travel,remaining:Math.max(0,travel-best.along)}:null
}
// Require two accurate fixes outside the uncertainty envelope before rerouting.
export function createDeviation(){
  let count=0
  return {
    reset(){count=0},
    update(progress,fix){
      if(!progress||!Number.isFinite(fix?.accuracy)||fix.accuracy>35){count=0;return false}
      if(progress.gap>Math.max(15,fix.accuracy*1.5))count++
      else count=0
      if(count<2)return false
      count=0
      return true
    }
  }
}

// Describe a significant bend in the mapped line, without inventing street names.
export function nextBend(points,progress){
 if(!progress||!points?.length)return null
 const rad=Math.PI/180
 const vector=(a,b)=>[(b[0]-a[0])*east,(b[1]-a[1])*north]
 const span=(i,dir)=>{
  let j=i
  while(j+dir>=0&&j+dir<points.length){
   j+=dir
   if(length(points[i],points[j])>=5)break
  }
  return j
 }
 let along=0
 for(let i=1;i<points.length-1;i++){
  along+=length(points[i-1],points[i])
  if(along<=progress.along+2)continue
  const a=span(i,-1),b=span(i,1)
  if(a===i||b===i)continue
  const [ux,uy]=vector(points[a],points[i]),[vx,vy]=vector(points[i],points[b])
  const angle=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy)
  if(Math.abs(angle)>35*rad)return {distance:along-progress.along,direction:angle>0?'left':'right'}
 }
 return null
}
