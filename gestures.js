// The inverse of the orthographic ground plane in scene.js, in CSS pixels.
const overhead = Math.PI/2 - .0001
const clamp = (n,min,max) => Math.max(min,Math.min(n,max))
const length = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const center = (a,b) => ({x:(a.x+b.x)/2, y:(a.y+b.y)/2})
const bearing = (a,b) => Math.atan2(b.y-a.y,b.x-a.x)
const wrap = x => Math.atan2(Math.sin(x),Math.cos(x))

function offset(point, camera, viewport) {
  const u = (point.x - viewport.cx)/(viewport.unit*camera.zoom)
  const v = (point.y - viewport.cy)/(viewport.unit*camera.zoom*Math.sin(camera.tilt))
  const s = Math.sin(camera.angle), c = Math.cos(camera.angle)
  return {x:u*c+v*s,z:v*c-u*s}
}

export function installGestures({
  canvas, view, target, dimensions, move, zoom, reduced,
  onStart, onTilt, onTap, cached=false, zoomRange=[.56,5]
}) {
  const surface = canvas.closest('#map') || canvas
  const listeners = new AbortController()
  const listen = (name,fn,options={},node=surface) =>
    node.addEventListener(name,fn,{...options,signal:listeners.signal})
  const pointers = new Map(), trail = []
  let viewport, anchor, start, first, second, previousAngle, rotation
  let mode, multi, moved, orbit, doubleTap, started, marker, tap, tapTimer
  let pairedTap, pairStart, pairTimer, pinch, twist, cancelMomentum
  let suppressClick=false
  const local = e => ({x:e.clientX-viewport.left,y:e.clientY-viewport.top})
  function cancelTap() {
    clearTimeout(tapTimer)
    tap=null
  }

  // Rebase on every change in finger count. A remaining finger continues a
  // pinch as a plain pan from the precise camera pose reached by the pinch.
  function begin() {
    const {cx,cy,scale}=dimensions()
    const {left,top}=canvas.getBoundingClientRect()
    viewport={cx,cy,left,top,unit:scale/view.zoom}
    start={...target}
    ;[first,second]=pointers.values()
    const point=second ? center(first,second) : first
    const d=offset(point,start,viewport)
    anchor={x:start.x+d.x,z:start.z+d.z}
    rotation=0
    if(second) {
      previousAngle=bearing(first,second)
      pairStart=performance.now()
      pinch=twist=false
    }
    mode=''
    trail.length=0
    trail.push({...point,t:performance.now()})
  }

  function place(point,camera) {
    const d=offset(point,camera,viewport)
    move({...camera,x:anchor.x-d.x,z:anchor.z-d.z},0)
    // The main controller may switch from model to plan at the coverage edge.
    if(target.tilt!==camera.tilt) begin()
  }

  function pitch(dy) {
    const tilt=cached
      ? (dy>34 ? overhead : dy< -34 ? .77 : start.tilt)
      : clamp(start.tilt+dy*.0056,.43,overhead)
    if(target.tilt!==tilt) onTilt?.(tilt)
    return tilt
  }

  function transform(a,b,settled=false) {
    const mid=center(a,b), initial=center(first,second)
    const ax=a.x-first.x, ay=a.y-first.y, bx=b.x-second.x, by=b.y-second.y
    const dy=mid.y-initial.y
    const separation=Math.max(12,length(first,second))
    const spread=Math.max(12,length(a,b))-separation
    const angle=bearing(a,b)
    rotation+=wrap(angle-previousAngle)
    previousAngle=angle
    // Safari dispatches two distinct pointermoves for a simultaneous swipe.
    // Wait briefly for the matching finger to avoid a phantom scale change.
    if(!mode) {
      const oneStill=Math.min(length(first,a),length(second,b))<2
      if(oneStill && !settled) {
        clearTimeout(pairTimer)
        pairTimer=setTimeout(()=>{
          if(pointers.size===2) transform(...pointers.values(),true)
        },20)
        return
      }
      const parallel=ay*by>0 && Math.abs(ay-by)<Math.max(8,Math.abs(dy)*.85)
      const vertical=Math.abs(ay)>Math.abs(ax)*1.7 && Math.abs(by)>Math.abs(bx)*1.7
      if(parallel && vertical && Math.abs(rotation)<.11 && Math.abs(spread)<Math.max(6,separation*.06)) {
        if(Math.abs(dy)<14) return
        mode='tilt'
      } else if(Math.abs(spread)>4 || Math.abs(rotation)>.07 || length(mid,initial)>5) {
        mode='transform'
      } else return
      clearTimeout(pairTimer)
    }
    if(mode==='tilt') {
      move({...start,tilt:pitch(dy)},0)
      return
    }
    // Translation, pinch and twist can combine. Minor finger jitter should
    // not cause a change in zoom or bearing when panning.
    if(Math.abs(spread)>Math.max(4,separation*.027)) pinch=true
    if(Math.abs(rotation)>.078) twist=true
    const zoom=pinch ? clamp(start.zoom*(1+spread/separation),...zoomRange) : start.zoom
    const turn=twist ? Math.sign(rotation)*Math.max(0,Math.abs(rotation)-.06) : 0
    place(mid,{...start,zoom,angle:start.angle+turn})
  }

  function down(e) {
    if(pointers.size>=2 || e.button>2 || pointers.has(e.pointerId)) return
    const pin=e.target.closest('#markers button')
    if(e.target!==canvas && e.target.id!=='plan' && !pin && e.target!==surface) return
    if(!pointers.size) {
      marker=pin
      orbit=e.pointerType!=='touch' && (e.button!==0 || e.shiftKey)
      started=performance.now()
      doubleTap=!marker && !orbit && tap && started-tap.t<265 &&
        e.pointerType===tap.type && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<23
      cancelTap()
      pairedTap=null
      moved=multi=suppressClick=cancelMomentum=false
      move({...view},0)
      if(!marker) onStart?.()
    } else {
      doubleTap=false
      multi=suppressClick=true
    }
    // A native pin tap must keep its button target. If capture is unavailable
    // on iOS the browser still implicitly captures the touched element.
    try { (pin || canvas).setPointerCapture?.(e.pointerId) } catch {}
    const rect=canvas.getBoundingClientRect()
    pointers.set(e.pointerId,{x:e.clientX-rect.left,y:e.clientY-rect.top})
    begin()
  }

  function drag(e) {
    if(!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId,local(e))
    const [a,b]=pointers.values()
    if(!moved) {
      const slop=e.pointerType==='mouse' ? 2.5 : 4.5
      if(length(a,first)<slop && (!b || length(b,second)<slop)) return
      moved=suppressClick=true
      doubleTap=false
      pairedTap=null
      if(marker) onStart?.()
    }
    if(b) return transform(a,b)
    const dx=a.x-first.x,dy=a.y-first.y
    if(orbit) {
      const tilt=Math.abs(dy)<6 ? start.tilt : pitch(dy)
      move({...start,angle:start.angle+dx*.007,tilt},0)
    } else {
      // A drag always means pan, even immediately following a tap.
      place(a,start)
      const now=performance.now()
      trail.push({...a,t:now})
      while(trail.length>1 && trail[0].t<now-90) trail.shift()
    }
  }

  function coast() {
    const a=trail[0],b=trail[trail.length-1]
    const now=performance.now()
    if(reduced?.matches || cancelMomentum || now-b.t>54 || b.t-a.t<9) return
    const distance=length(a,b)
    const speed=distance/(now-a.t)
    if(speed<.14 || distance<7) return
    // The controller uses cubic ease-out. Dividing travel by three matches
    // its starting velocity to the finger, even at high refresh rates.
    const duration=Math.min(410,160+130*speed)
    const travel=Math.min(175,speed*duration/3)/distance
    const p={x:viewport.cx+(b.x-a.x)*travel,y:viewport.cy+(b.y-a.y)*travel}
    const delta=offset(p,target,viewport)
    move({x:target.x-delta.x,z:target.z-delta.z},duration)
  }

  function up(e) {
    if(!pointers.has(e.pointerId)) return
    clearTimeout(pairTimer)
    const cancelled=e.type!=='pointerup'
    if(cancelled) moved=suppressClick=cancelMomentum=true
    // An iOS release can contain the only position after pointerdown.
    if(!cancelled && length(local(e),pointers.get(e.pointerId))>=1) drag(e)
    clearTimeout(pairTimer)
    if(!cancelled && pointers.size===2 && moved && !mode) {
      transform(...pointers.values(),true)
    }
    const elapsed=performance.now()-started
    if(pointers.size===2 && !moved && elapsed<210 && pairStart-started<105) {
      const mid=center(first,second)
      pairedTap={clientX:mid.x+viewport.left,clientY:mid.y+viewport.top}
    }
    pointers.delete(e.pointerId)
    if(pointers.size) return begin()
    if(cancelled || orbit) return
    if(multi) {
      if(pairedTap && !moved && elapsed<245) zoom(.5,pairedTap)
      return
    }
    if(moved) coast()
    else if(!marker && elapsed<320) {
      if(doubleTap && elapsed<210) zoom(2,e)
      else {
        const p=local(e)
        tap={t:performance.now(),x:e.clientX,y:e.clientY,type:e.pointerType}
        tapTimer=setTimeout(()=>{tap=null;onTap?.(p.x,p.y)},265)
      }
    }
  }
  function reset() {
    suppressClick=Boolean(pointers.size)
    cancelTap();clearTimeout(pairTimer);pointers.clear()
  }

  listen('pointerdown',down)
  listen('pointermove',drag)
  for(const event of ['pointerup','pointercancel','lostpointercapture']) listen(event,up)
  if(canvas.ownerDocument) {
    listen('blur',reset,{},window)
    listen('visibilitychange',reset,{},canvas.ownerDocument)
  }
  for(const event of ['contextmenu','gesturestart','gesturechange']) {
    listen(event,e=>e.preventDefault(),{passive:false})
  }
  listen('click',e=>{
    if(suppressClick && e.detail) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },{capture:true})
  listen('wheel',e=>{
    e.preventDefault()
    if(pointers.size) return
    cancelTap()
    const unit=e.deltaMode===1 ? 32 : e.deltaMode===2 ? 240 : 1
    const amount=clamp(e.deltaY*unit*(e.ctrlKey ? .009 : .0022),-.5,.5)
    if(amount) zoom(Math.exp(-amount),e)
  },{passive:false})
  return ()=>{reset();listeners.abort()}
}
