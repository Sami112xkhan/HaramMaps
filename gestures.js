// Ground plane inverse for the orthographic camera in scene.js. Coordinates are
// CSS pixels, so dragging behaves the same at any device pixel ratio.
const overhead = Math.PI / 2 - .0001
const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
const length = (a, b) => Math.hypot(a.x-b.x, a.y-b.y)
const center = (a, b) => ({x:(a.x+b.x)/2, y:(a.y+b.y)/2})
const bearing = (a, b) => Math.atan2(b.y-a.y, b.x-a.x)
const wrap = x => Math.atan2(Math.sin(x), Math.cos(x))

function offset(point, camera, viewport) {
  const u = (point.x - viewport.cx) / (viewport.unit * camera.zoom)
  const v = (point.y - viewport.cy) / (viewport.unit * camera.zoom * Math.sin(camera.tilt))
  const s = Math.sin(camera.angle), c = Math.cos(camera.angle)
  return {x:u*c + v*s, z:v*c - u*s}
}

export function installGestures({
  canvas, view, target, dimensions, move, zoom, reduced,
  onStart, onTilt, onTap, cached=false, zoomRange=[.56, 5]
}) {
  const surface = canvas.closest('#map') || canvas
  const listeners = new AbortController()
  const listen = (name, fn, options={}) =>
    surface.addEventListener(name, fn, { ...options, signal:listeners.signal })
  const pointers = new Map()
  const trail = []
  let viewport, anchor, start, first, second, previousAngle, rotation
  let mode, multi, moved, orbit, quick, started, marker, tap, tapTimer
  let suppressClick = false
  const local = e => ({ x:e.clientX - viewport.left, y:e.clientY - viewport.top })
  function cancelTap() {
    clearTimeout(tapTimer)
    tap = null
  }

  // Rebase on each change in finger count, including a pinch becoming a pan.
  function begin() {
    const {cx, cy, scale} = dimensions()
    const {left, top} = canvas.getBoundingClientRect()
    viewport = {cx, cy, left, top, unit:scale/view.zoom}
    start = {...target}
    ;[first, second] = pointers.values()
    const point = second ? center(first, second) : first
    const d = offset(point, start, viewport)
    anchor = { x:start.x + d.x, z:start.z + d.z }
    rotation = 0
    if (second) previousAngle = bearing(first, second)
    mode = ''
    trail.length = 0
    trail.push({ ...point, t:performance.now() })
  }

  // Solve for camera position after changing orientation and scale so the
  // point under the fingers stays under them as the midpoint moves.
  function place(point, camera) {
    const d = offset(point, camera, viewport)
    move({...camera, x:anchor.x-d.x, z:anchor.z-d.z}, 0)
  }

  function pitch(dy) {
    const tilt = cached
      ? (dy > 24 ? overhead : dy < -24 ? .77 : start.tilt)
      : clamp(start.tilt + dy*.0065, .43, overhead)
    if (target.tilt !== tilt) onTilt?.(tilt)
    return tilt
  }

  function transform(a,b) {
    const mid = center(a,b), initial = center(first,second)
    const dx = mid.x - initial.x, dy = mid.y - initial.y
    const separation = Math.max(12, length(first,second))
    const ratio = Math.max(12, length(a,b)) / separation
    const angle = bearing(a,b)
    rotation += wrap(angle - previousAngle)
    previousAngle = angle

    // Pointer updates arrive one at a time. Allow the second finger to catch
    // up before deciding whether two parallel swipes mean a tilt.
    if (!mode || mode === 'pending') {
      const ay = a.y - first.y, by = b.y - second.y
      const parallel = ay*by>0 && Math.abs(ay-by) < Math.abs(dy)*.95
      if (parallel && Math.abs(dy)>9 && Math.abs(dy)>Math.abs(dx)*1.6 &&
          Math.abs(rotation)<.16 && Math.abs(1-ratio)<.13) mode = 'tilt'
      else if (mode || Math.abs(dx)>7 || Math.abs(rotation)>.12 || Math.abs(1-ratio)>.055 ||
        Math.max(length(first,a),length(second,b))>19) {
        const oneStationary = Math.min(length(first,a),length(second,b))<3
        mode = oneStationary && Math.abs(dy)>Math.abs(dx) ? 'pending' : 'transform'
      }
      else return
    }
    if (mode === 'tilt') {
      move({ ...start, tilt:pitch(dy) }, 0)
      return
    }
    const twist = Math.sign(rotation)*Math.max(0,Math.abs(rotation)-.055)
    const zoom = clamp(start.zoom*ratio, ...zoomRange)
    place(mid, { ...start, zoom, angle:start.angle+twist })
  }

  function down(e) {
    if (pointers.size >= 2 || e.button > 2 || pointers.has(e.pointerId)) return
    const pin = e.target.closest('#markers button')
    if (e.target !== canvas && !pin) return
    if (!pointers.size) {
      marker = pin
      orbit = e.button!==0 || e.shiftKey
      started = performance.now()
      quick = !marker && !orbit && tap && started-tap.t<300 &&
        Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<32
      cancelTap()
      moved = multi = suppressClick = false
      // Interrupt any active camera animation at the displayed pose.
      move({...view},0)
      if (!marker) onStart?.()
    } else {
      quick = false
      multi = suppressClick = true
    }
    // Capturing on a pin keeps a stationary tap's native button click intact.
    ;(pin || canvas).setPointerCapture(e.pointerId)
    const rect = canvas.getBoundingClientRect()
    pointers.set(e.pointerId,{x:e.clientX-rect.left, y:e.clientY-rect.top})
    begin()
  }

  function drag(e) {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId,local(e))
    const [a,b] = pointers.values()
    if (!moved) {
      const slop = e.pointerType==='mouse' ? 3 : 6
      if (length(a,first)<slop && (!b || length(b,second)<slop)) return
      moved = suppressClick = true
      if (marker) onStart?.()
    }
    if (b) return transform(a,b)
    const dx = a.x-first.x, dy = a.y-first.y
    if (quick) {
      place(first,{...start, zoom:clamp(start.zoom * 2**(dy/155),...zoomRange)})
    } else if (orbit) {
      const tilt = Math.abs(dy)<6 ? start.tilt : pitch(dy)
      move({...start, angle:start.angle+dx*.007, tilt},0)
    } else {
      place(a,start)
      const now = performance.now()
      trail.push({ ...a, t:now })
      while (trail.length>1 && trail[0].t < now-95) trail.shift()
    }
  }

  function coast() {
    const a = trail[0], b = trail.at(-1)
    const now = performance.now()
    if (reduced?.matches || now-b.t > 65 || b.t-a.t < 10) return
    const speed = length(a,b)/(now-a.t)
    if (speed < .12) return
    const duration = Math.min(420, 170 + 135*speed)
    const travel = Math.min(180,speed*duration/3)/length(a,b)
    const p = {x:viewport.cx+(b.x-a.x)*travel, y:viewport.cy+(b.y-a.y)*travel}
    const delta = offset(p, target, viewport)
    move({x:target.x-delta.x, z:target.z-delta.z},duration)
  }

  function up(e) {
    if (!pointers.has(e.pointerId)) return
    const cancelled = e.type !== 'pointerup'
    if (cancelled) moved = suppressClick = true
    const paired = pointers.size===2
    if (paired && !moved && performance.now()-started<320) {
      const mid = center(first,second)
      zoom(.5,{clientX:mid.x+viewport.left, clientY:mid.y+viewport.top})
    }
    pointers.delete(e.pointerId)
    if (pointers.size) return begin()
    if (cancelled || multi || orbit) return
    if (moved) {
      if (!quick) coast()
    } else if (!marker && performance.now()-started<400) {
      if (quick) zoom(2,e)
      else {
        const p = local(e)
        tap = {t:performance.now(),clientX:e.clientX,clientY:e.clientY}
        tapTimer = setTimeout(()=>{tap=null;onTap?.(p.x,p.y)},300)
      }
    }
  }

  listen('pointerdown',down)
  listen('pointermove',drag)
  for (const event of ['pointerup','pointercancel','lostpointercapture']) listen(event,up)
  listen('contextmenu',e=>e.preventDefault())
  listen('click',e=>{
    if (suppressClick && e.detail) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },{capture:true})
  listen('wheel',e=>{
    e.preventDefault()
    if (pointers.size) return
    cancelTap()
    const unit = e.deltaMode===1 ? 32 : e.deltaMode===2 ? 240 : 1
    const amount = clamp(e.deltaY*unit*(e.ctrlKey ? .009 : .0022),-.5,.5)
    if (amount) zoom(Math.exp(-amount),e)
  },{passive:false})
  return () => {cancelTap();listeners.abort();pointers.clear()}
}
