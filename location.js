// Location stays in memory. A saved parking pin is a separate explicit action.
export const FIX_MAX_AGE=30000
export function freshFix(fix,now=Date.now()){
  return Boolean(fix && Number.isFinite(fix.time) && now>=fix.time && now-fix.time<=FIX_MAX_AGE)
}
export function createLocation(onChange){
  let handle=null,generation=0,staleTimer
  const api={fix:null,status:'idle',start,stop}
  function stop(status='idle'){
    ++generation
    if(handle!==null) navigator.geolocation.clearWatch(handle)
    handle=null
    clearTimeout(staleTimer)
    api.fix=null
    api.status=status
    onChange()
  }
  function start(){
    if(handle!==null)stop()
    if(!isSecureContext||!navigator.geolocation)return stop('unavailable')
    const current=++generation
    api.status='searching'
    onChange()
    function stale(){
      if(current!==generation)return
      api.status=api.fix?'stale':'timeout'
      onChange()
    }
    staleTimer=setTimeout(stale,21000)
    try{
      const watch=navigator.geolocation.watchPosition(({coords,timestamp})=>{
        if(current!==generation)return
        const {latitude:lat,longitude:lon,accuracy}=coords
        if(![lat,lon,accuracy,timestamp].every(Number.isFinite)||accuracy<0||Math.abs(lat)>90||Math.abs(lon)>180||!freshFix({time:timestamp}))return
        clearTimeout(staleTimer)
        staleTimer=setTimeout(stale,Math.max(1,FIX_MAX_AGE-(Date.now()-timestamp)+1))
        api.status='active'
        api.fix={id:'gps',lat,lon,accuracy,time:timestamp,kind:'gps',en:'My location',ar:'موقعي',levels:[]}
        onChange()
      },err=>{
        if(current!==generation)return
        if(err.code===1)return stop('denied')
        // Browsers can report timeouts while a stationary watch is still valid.
        if(!api.fix){api.status=err.code===3?'timeout':'unavailable';onChange()}
      },{enableHighAccuracy:true,maximumAge:5000,timeout:18000})
      if(current===generation)handle=watch
      else navigator.geolocation.clearWatch(watch)
    }catch{stop('unavailable')}
  }
  window.addEventListener('pagehide',()=>{if(handle!==null)stop()})
  return api
}
