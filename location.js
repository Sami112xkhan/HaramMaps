// Location stays in memory. A saved parking pin is a separate explicit action.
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
      if(current===generation)stop('timeout')
    }
    staleTimer=setTimeout(stale,21000)
    try{
      handle=navigator.geolocation.watchPosition(({coords,timestamp})=>{
        if(current!==generation)return
        const {latitude:lat, longitude:lon, accuracy}=coords
        if(![lat,lon,accuracy].every(Number.isFinite)||accuracy<0||Date.now()-timestamp>30000)return
        clearTimeout(staleTimer)
        staleTimer=setTimeout(stale,45000)
        api.status='active'
        api.fix={id:'gps',lat,lon,accuracy,time:timestamp,kind:'gps',en:'My location',ar:'موقعي',levels:[]}
        onChange()
      },err=>{
        if(current!==generation)return
        if(api.fix&&err.code!==1)return
        stop(err.code===1?'denied':err.code===3?'timeout':'unavailable')
      },{enableHighAccuracy:true,maximumAge:5000,timeout:18000})
    }catch{stop('unavailable')}
  }
  window.addEventListener('pagehide',()=>{if(handle!==null)stop()})
  return api
}
