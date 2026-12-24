import '@fontsource-variable/manrope'
import '@fontsource-variable/noto-sans-arabic'
import './style.css'
import './mobile.css'
import {createLabels} from './labels.js'
import {clockLabel} from './clock.js'
import {makeScene,roofElevation,floorElevation} from './scene.js'
import {makePlan} from './plan.js'
import {installGestures} from './gestures.js'
import {walk} from './geo/walking.js'
import {ic} from './icons.js'
import {createLocation,freshFix} from './location.js'
import {routeProgress,createDeviation,nextBend} from './geo/progress.js'
import {categories as C,types,quick,levels,levelName,project,unproject,inside,distance,format,locate,index,records,hero,popular,notes,matches,bearing,K,A,M,S} from './directory.js'

const $=s=>document.querySelector(s),aside=$('aside'),dialog=$('dialog'),map=$('#map')
let canvas=$('#scene')
const mobile=()=>innerWidth<=760&&innerHeight>490
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const params=new URLSearchParams(location.search)
function get(key,def){try{return JSON.parse(localStorage.getItem('hm-'+key))??def}catch{return def}}
function set(key,v){try{localStorage.setItem('hm-'+key,JSON.stringify(v));return true}catch{return false}}
let ar=(params.get('lang')||get('language','en'))==='ar'
let night=get('night',false),simulation=get('simulation',true)
let mode='home',selected=null,cat='',query='',expanded=false,layer='',is3=true,level='',access=false
let starting=null,path=null,avoid=false,returnTo='home',prior='home',selectionMode=''
let progress=null
const deviation=createDeviation()
const saved=new Set(get('saved',[])),enabled=new Set(types)
let parking=get('parking',null),fix=null,follow=false,waitForStart=false
if(parking)parking=locate({...parking,id:'car',en:'My parking spot',ar:'مكان سيارتي',kind:'parking',levels:[]})
const t=(en,arabic)=>ar?arabic:en
const title=()=>t('Haramain Maps','خرائط الحرمين')
const label=p=>ar?p.ar:p.en
const group=kind=>t(...C[kind])
const measure=n=>format(n,t)
const levelTitle=()=>levelName(level,t)
const coord=p=>p.lat.toFixed(6)+', '+p.lon.toFixed(6)
const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const poiName=p=>esc(label(p))
const places=id=>id==='car'?parking:id==='gps'?fix:index[id]
const gps=createLocation(onLocation)
let timer
function toast(msg,duration=3500){
 clearTimeout(timer);$('#status').textContent=msg
 timer=setTimeout(()=>$('#status').textContent='',duration)
}
function btn(action,html,hint='',cls=''){
 return `<button type="button" data-act="${action}" class="${cls}" ${hint?'aria-label="'+esc(hint)+'" title="'+esc(hint)+'"':''}>${html}</button>`
}
function tool(action,icon,en,arabic,cls='',size=21){return btn(action,ic(icon,size),t(en,arabic),cls)}
const back=()=>tool('back','ArrowLeft','Back','رجوع','back')
const close=()=>tool('reset','X','Close','إغلاق','close',19)
function header(){
 document.documentElement.dir=ar?'rtl':'ltr'
 document.documentElement.lang=ar?'ar':'en'
 document.title=title()+' · '+t('Masjid al-Haram','المسجد الحرام')
 $('header').innerHTML=`${btn('reset','<img src="/mark.svg?v=3" alt="">'+title(),'','brand')}
 <div class="where">${ic('MapPin',19)}${t('Masjid al-Haram','المسجد الحرام')}<span>${t('Makkah','مكة المكرمة')}</span></div>
 <div class="right">
 ${btn('locate',ic('LocateFixed',19)+t('My location','موقعي'),'','getGPS')}
 <div class="language">${ic('Globe',18)}${btn('en','English','',ar?'':'active')}${btn('ar','العربية','',ar?'active':'')}</div>
 ${tool('saved','Bookmark','Saved places','الأماكن المحفوظة','round')}
 ${tool('help','CircleHelp','Map help','مساعدة','round')}
 ${document.fullscreenEnabled?tool('full',document.fullscreenElement?'Minimize':'Maximize','Fullscreen','ملء الشاشة','round full',19):''}</div>`
 $('#credits a').textContent=t('© OpenStreetMap contributors','© مساهمو OpenStreetMap')
}
function iconFor(p){
 return ({[S]:'Footprints',gps:'LocateFixed',drop:'MapPin',car:'CarFront',n4589923995:'Footprints',n4589923996:'Footprints'})[p.id]||C[p.kind]?.[2]||'MapPin'
}
function picture(p){
 const i=popular.indexOf(p.id)
 return i>=0?`<div class="photo p${i}"></div>`:`<div class="photo symbol" style="--tone:${C[p.kind]?.[3]||'#176951'}">${ic(iconFor(p),23)}</div>`
}
const levelsOf=p=>(p.levels||[]).map(x=>levelName(x,t)).join(' ↔ ')
const subtitles={
 [K]:['Mataf courtyard','صحن المطاف'],[M]:['Mataf courtyard','صحن المطاف'],
 [S]:['Sa’i gallery','المسعى'],[A]:['Southern plaza','الساحة الجنوبية'],
}
function subtitle(p){
 if(subtitles[p.id])return t(...subtitles[p.id])
 if(p.id==='car'||p.id==='drop')return '<bdi>'+coord(p)+'</bdi>'
 const arr=[]
 const ref=fix&&inside(fix)?fix:index[K]
 if(p.category!=='gps')arr.push(measure(distance(p,ref))+' '+bearing(ref,p,t)+t(ref===fix?' of you':' of Kaaba',ref===fix?' موقعك':' الكعبة'))
 if(p.levels?.length)arr.push(levelsOf(p))
 return arr.join(' · ')
}
function rows(items){
 return items.map(p=>btn('pick:'+p.id,picture(p)+'<div class="text"><b>'+poiName(p)+'</b><small>'+subtitle(p)+'</small></div>'+(p.wheelchair==='yes'?ic('Accessibility',16):'')+ic('ChevronRight',17),'','row')).join('')||'<p class="empty">'+(mode==='saved'?t('Bookmark a place or save your parking spot to find it here.','احفظ مكاناً أو موقف سيارتك لتجده هنا.'):t('No mapped places match. Try clearing the filters.','لا توجد أماكن مطابقة على الخريطة. جرّب مسح عوامل التصفية.'))+'</p>'
}
function results(){
 if(mode==='saved')return [parking,...[...saved].map(places)].filter(Boolean)
 const ref=fix&&inside(fix)?fix:index[K]
 const list=records.filter(p=>matches(p,cat,level,query,access))
 const rank=p=>cat==='wheelchair'&&p.kind==='wheelchair'?-3:cat==='gate'&&p.entrance==='main'&&!fix?-1:0
 return list.sort((a,b)=>rank(a)-rank(b)||distance(ref,a)-distance(ref,b))
}
const grip=()=>btn('expand','<i></i>',t('Toggle panel','توسيع أو تصغير'),'handle')
const search=()=>`<div class="searchline"><label>${ic('Search',21)}<input type="text" enterkeyhint="search" id="search" autocomplete="off" placeholder="${t('Search places or gates','ابحث عن باب أو مكان أو خدمة')}" aria-label="${t('Search places and services','ابحث عن الأماكن والخدمات')}" value="${esc(query)}">${mode!=='home'?tool('clear','X','Clear','مسح','clear',17):''}</label>${btn('directions',ic('Directions',24),t('Directions','الاتجاهات'),'go')}</div>`
function tile(kind){
 const [en,arabic,icon,color]=C[kind]||['More','المزيد','LayoutGrid','#087560']
 return btn(kind==='more'?'more':'category:'+kind,`<i style="color:${color}">${ic(icon,25)}</i>${t(en,arabic)}`,'','tile')
}
function filters(){
 return '<div class="filters">'+btn('floors',ic('Layers3',16)+levelTitle()+ic('ChevronDown',13),'',level?'chosen':'')+
 btn('access',ic('Accessibility',17)+t('Marked accessible','مُهيّأ للكراسي'),'',access?'chosen':'')+'</div>'
}
function resultsHTML(){
 const list=results()
 const note=cat==='gate'?t('Mapped entrances only. Check the number on the sign at the mosque.','تظهر المداخل المسجلة على الخريطة. تحقّق من رقم الباب على اللوحة في المسجد.'):cat==='parking'?t('Wheelchair spaces are not confirmed at these sites.','توفر مواقف لذوي الإعاقة غير مؤكد في هذه المواقع.'):cat==='wheelchair'?t('Wheelchair services and places marked accessible. Confirm current access on site.','خدمات الكراسي والأماكن المهيأة حسب الخريطة. تأكد من إمكانية الدخول في الموقع.'):''
 return (note?'<p class="inline-note">'+note+'</p>':'')+(cat==='gate'?'<a class="official-map" href="https://www.nusuk.sa/en/service/nusuk-maps/" target="_blank" rel="noopener noreferrer">'+t('Official Nusuk maps','خرائط نسك الرسمية')+'</a>':'')+rows(list)
}
function clockDetails(){
 const date=new Date()
 const language=ar?'ar':'en'
 return `<dl class="tower-time">
  <div><dt>${t('Makkah time','توقيت مكة')}</dt><dd><bdi id="makkahTime">${clockLabel(date,language,true)}</bdi></dd></div>
  <div><dt>${t('Your local time','توقيتك المحلي')}</dt><dd><bdi id="localTime">${clockLabel(date,language,false)}</bdi></dd></div>
 </dl>`
}
let clockTimer
function synchronizeClocks(){
 clearTimeout(clockTimer)
 if(document.hidden)return
 const date=new Date(),language=ar?'ar':'en'
 const makkah=$('#makkahTime'),local=$('#localTime')
 if(makkah)makkah.textContent=clockLabel(date,language,true)
 if(local)local.textContent=clockLabel(date,language,false)
 requestDraw()
 clockTimer=setTimeout(synchronizeClocks,60000-date.getTime()%60000+40)
}
function panel(){
 const previousMode=aside.dataset.mode
 aside.className=expanded?'open':''
 aside.dataset.mode=mode
 const heading=(msg,extra='')=>`<h2 class="heading">${back()}${msg}${extra}</h2>`
 let body=''
 if(mode==='home'){
 body=search()+`<div class="body">
 <h2>${t('Explore services','استكشف الخدمات')}${btn('more',t('View all','عرض الكل')+ic('ChevronRight',15))}</h2>
 <div class="grid">${quick.map(tile).join('')}</div>
 <h2>${t('Popular places','الأماكن الشائعة')}${btn('saved',ic('Bookmark',15)+t('Saved','المحفوظة'))}</h2>
 <div class="rows">${rows(popular.map(places))}</div></div>`
 }else if(mode==='more'){
 body=heading(t('All services','كل الخدمات'))+'<div class="scroll body"><div class="grid">'+types.map(tile).join('')+'</div>'+btn('all',t('Browse all places','عرض جميع الأماكن')+ic('ChevronRight',16),'','secondary')+'</div>'
 }else if(mode==='saved'){
 body=heading(t('Saved places','الأماكن المحفوظة'))+'<div class="scroll rows">'+rows(results())+'</div>'+btn('dropCar',ic('CarFront',19)+t('Mark parking on map','تحديد موقع السيارة على الخريطة'),'','secondary')
 }else if(['list','destination','start'].includes(mode)){
 const headingText=mode==='start'?t('Starting point','نقطة الانطلاق'):mode==='destination'?t('Choose destination','اختر وجهتك'):cat?group(cat):t('All places','جميع الأماكن')
 const startButtons=mode==='start'?'<div class="startActions">'+btn('startGps',ic('LocateFixed',18)+t('My location','موقعي'))+btn('dropStart',ic('MapPin',18)+t('Pick on map','حدد على الخريطة'))+'</div>':''
 const count=mode==='list'?'<span class="count">'+results().length+'</span>':''
 const car=parking&&mode!=='list'&&!query?rows([parking]):''
 body=search()+heading(headingText,count)+startButtons+filters()+'<div class="rows scroll results">'+car+resultsHTML()+'</div>'
 }else if(mode==='detail'){
 const p=selected,book=saved.has(p.id)
 const canSave=p.id!=='car'&&p.id!=='drop'
 const actions=canSave?tool('bookmark',book?'BookmarkCheck':'Bookmark',book?'Remove from saved':'Save place',book?'إزالة من المحفوظة':'حفظ المكان',book?'book active':'book',20):''
 const note=notes[p.id]?t(...notes[p.id]):p.kind==='parking'?t('Check availability and accessible spaces on site.','تحقق من توفر المواقف والأماكن المهيأة في الموقع.'):''
 const sub=[p.levels?.length?levelsOf(p):'',p.wheelchair==='yes'?ic('Accessibility',17)+t('Marked accessible','مهيأ للكراسي المتحركة'):''].filter(Boolean)
 body=heading(t('Place details','تفاصيل المكان'),actions+close())+`<div class="scroll details">
 <div class="destination">${picture(p)}<div><h2>${poiName(p)}</h2><small>${subtitle(p)}</small></div></div>
 ${sub.length?'<div class="meta">'+sub.map(s=>'<span>'+s+'</span>').join('')+'</div>':''}
 ${note?'<p>'+note+'</p>':''}
 ${p.id==='w958867174'?clockDetails():''}
 ${btn('route',ic('CornerUpRight',19)+t('Directions','الاتجاهات'),'','primary')}
 <div class="startActions">${btn('focus',ic('LocateFixed',18)+t('Center map','توسيط'))}
 ${p.id==='car'?btn('removeCar',ic('Trash2',18)+t('Remove','حذف')):btn('share',ic('Share2',17)+t('Share place','مشاركة'))}</div></div>`
 }else if(mode==='route'){
 body=routeHTML()
 }else if(mode==='drop'){
 body=heading(selectionMode==='park'?t('Mark your parking spot','حدّد موقف سيارتك'):t('Pick a starting point','اختر نقطة الانطلاق'))+'<p class="inline-note">'+t('Move the map under the pin.','حرّك الخريطة أسفل الدبوس.')+'</p>'+btn('confirmDrop',ic('MapPin',18)+t('Use this point','استخدم هذه النقطة'),'','primary')
 }else if(mode==='gps'){
 body=heading(t('My location','موقعي'),close())+'<div class="scroll details" id="gpsInfo">'+gpsHTML()+'</div>'
 }
 aside.innerHTML=grip()+body
 if(previousMode&&previousMode!==mode&&!reduced.matches){
  const content=aside.querySelector('.heading,.searchline')
  content?.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],
   {duration:220,easing:'cubic-bezier(.18,.75,.38,1)'})
 }
 shell()
}
function shell(){
 document.body.dataset.view=mode
 document.body.classList.toggle('expanded',expanded)
 document.documentElement.style.setProperty('--sheet',aside.offsetHeight+'px')
 measureBlocked()
}
function routeHTML(){
 const line=(act,p,icon)=>btn(act,ic(icon,17)+'<span>'+poiName(p)+'</span>'+ic('ChevronDown',16),'','routePoint')
 const gaps=path?.gaps||[]
 const gapInfo=Math.max(...gaps)>1?t(' Unmapped gaps at the ends total ',' مجموع الفجوات عند الطرفين ')+measure(gaps[0]+gaps[1])+'.':''
 const routeInfo=path?'<strong>'+measure(path.length)+'</strong> '+(path.stairs?t('· Includes stairs','· يشمل درجاً'):t('· Mapped paths','· ممرات مرسومة')):'<strong>'+measure(distance(starting,selected))+'</strong> '+t('· Straight-line distance','· مسافة مباشرة')
 const bend=path&&progress&&freshFix(fix)&&fix.accuracy<=35?nextBend(path.points,progress):null
 const instruction=bend?'<p class="inline-note">'+(bend.direction==='left'?t('Path bends left in ','ينحني المسار يساراً بعد '):t('Path bends right in ','ينحني المسار يميناً بعد '))+measure(bend.distance)+'</p>':''
 const safety=path?t('Preview only. Check access and closures with staff.','للمعاينة فقط. تحقق مع الموظفين من المداخل والإغلاقات.')+gapInfo:t('No connected path found. Follow official signs or ask staff.','لا يوجد مسار متصل على الخريطة. اتبع اللوحات أو اسأل الموظفين.')
 return `<h2 class="heading">${back()}${t('Route preview','معاينة المسار')}${close()}</h2><div class="scroll details">
 <div class="endpoints"><div>${line('changeStart',starting,'CircleDot')}${line('changeEnd',selected,'MapPin')}</div>${tool('swap','ArrowUpDown','Swap places','تبديل الأماكن','','19')}</div>
 <div class="routeInfo">${routeInfo}</div>
 ${instruction}
 ${starting?.id==='gps'?'<p class="inline-note">'+(progress&&freshFix(fix)&&fix.accuracy<=35?t('Mapped distance remaining ','المسافة المتبقية على المسار ')+measure(progress.remaining):t('Waiting for a recent accurate position.','بانتظار موقع حديث ودقيق.'))+'</p>':''}
 ${btn('avoid','<i>'+(avoid?ic('Check',15):'')+'</i>'+t('Avoid stairs','تجنّب الدرج'),'',avoid?'avoid checked':'avoid')}
 <p class="warning">${ic('Info',18)}${safety}</p>
 ${path&&starting?.id==='gps'?btn('followRoute',ic('LocateFixed',18)+t('Follow route','تتبّع المسار'),'','secondary'):''}
 ${path?btn('fly',ic('Navigation',18)+t('Preview path','استعراض المسار'),'','primary'):`<a class="secondary" target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&amp;route=%3B${encodeURIComponent(selected.lat+','+selected.lon)}">${t('Open external walking directions','فتح اتجاهات المشي الخارجية')}</a>`+btn('changeStart',t('Change starting point','تغيير نقطة الانطلاق'),'','secondary')}
 </div>`
}
function gpsHTML(){
 const status={
  searching:t('Finding your position… Allow location in your browser.','جارٍ تحديد موقعك… اسمح باستخدام الموقع في المتصفح.'),
  denied:t('Location is blocked. Allow it in your browser’s site settings or choose a point on the map.','الوصول للموقع محظور. اسمح به في إعدادات الموقع في المتصفح أو حدّد نقطة على الخريطة.'),
  unavailable:t('Location is unavailable. Enable device location and use a secure browser connection.','تعذر تحديد الموقع. فعّل خدمات الموقع واستخدم اتصالاً آمناً.'),
  timeout:t('No recent position. Move to an open area if safe and try again.','لا يوجد موقع حديث. حاول مرة أخرى في مكان مفتوح إن أمكن.'),
  stale:t('Position is no longer recent. Waiting for a new fix.','لم يعد الموقع حديثاً. بانتظار تحديد جديد.'),
  idle:t('Use your phone’s location to see your position on the map.','استخدم موقع هاتفك لرؤية مكانك على الخريطة.')
 }
 if(!fix)return '<p>'+status[gps.status]+'</p>'+btn(gps.status==='searching'?'stopGps':'locate',gps.status==='searching'?t('Cancel','إلغاء'):t('Try again','حاول مجدداً'),'','primary')+btn('dropStart',t('Pick a starting point','حدّد نقطة الانطلاق'),'','secondary')
 const covered=inside(fix)
 return `<div class="gpsRead"><bdi>${coord(fix)}</bdi> <strong>±${measure(fix.accuracy)}</strong></div>
 <div class="startActions">${btn('stopGps',ic('LocateOff',18)+t('Stop location','إيقاف التتبع'))}</div><p>${covered?t('GPS can drift indoors and cannot identify your floor.','قد يخطئ تحديد الموقع داخل المبنى ولا يمكن تحديد الدور.'):t('Outside this map. The Kaaba is ','خارج نطاق الخريطة. المسافة إلى الكعبة ')+measure(distance(fix,index[K]))+t(' away in a straight line.',' بخط مستقيم.')}</p>
 ${covered?btn('centerGps',ic('LocateFixed',18)+t('Follow my position','تتبّع موقعي'),'','primary'):''}
 ${covered?'<div class="startActions">'+btn('park',ic('CarFront',18)+t('Save parking','حفظ الموقف'))+'</div>':''}`
}
function onLocation(){
 fix=freshFix(gps.fix)?locate(gps.fix):null
 if(mode==='route'&&starting?.id==='gps'){
  if(fix&&inside(fix)&&fix.accuracy<=35&&!path){
   starting=fix
   path=walk(starting,selected,{stepFree:avoid})
   progress=path?routeProgress(path.points,fix):null
  }else if(fix&&inside(fix)&&fix.accuracy<=35&&path){
   progress=routeProgress(path.points,fix)
   if(deviation.update(progress,fix)){
    starting=fix
    path=walk(starting,selected,{stepFree:avoid})
    progress=path?routeProgress(path.points,fix):null
    toast(path?t('Route updated.','تم تحديث المسار.'):t('No connected mapped path from your position.','لا يوجد مسار مرسوم متصل من موقعك.'))
    panel()
   }
  }else{progress=null;deviation.reset()}
  panel()
 }
 if(!fix||!inside(fix)){
  follow=false
  if(starting?.id==='gps'&&mode!=='route'){starting=null;path=null}
  if(mode==='gps'){panel();tools()}
  else if(gps.status!=='idle')toast(t('Location unavailable on this map.','الموقع غير متاح على الخريطة.'))
  tools();pins();draw();return
 }
 if(mode==='gps'&&waitForStart&&fix.accuracy>35){waitForStart=false;toast(t('Low GPS accuracy. Choose a known gate instead.','دقة الموقع منخفضة. اختر باباً معروفاً.'));panel();tools();return}
 if(mode==='gps'&&waitForStart){
  waitForStart=false;starting=fix;route();return
 }
 if(mode==='gps'&&$('#gpsInfo'))$('#gpsInfo').innerHTML=gpsHTML()
 if(follow||mode==="gps"&&!document.querySelector(".gpsBadge"))centerGps()
 else {pins();draw()}
}
function centerGps(){
 if(!fix||!inside(fix))return
 const first=!follow
 follow=true
 if(mode==='gps'){mode='home';expanded=false;panel()}
 tools();pins()
 move({x:fix.x,z:fix.z,zoom:first?Math.min(2.1,Math.max(.45,80/Math.max(1,fix.accuracy))):view.zoom},first?360:180)
}
function whereAmI(origin=false){
 waitForStart=origin
 mode='gps';expanded=false;layer='';follow=false;panel();tools()
 if(fix&&freshFix(fix)){
   if(origin&&inside(fix)&&fix.accuracy>35){waitForStart=false;toast(t("Low GPS accuracy. Choose a known gate instead.","دقة الموقع منخفضة. اختر باباً معروفاً."));chooseStart()}else if(origin&&inside(fix)){starting=fix;route()}
   else if(inside(fix))centerGps()
   return
 }
 gps.start()
}
function saveCar(p){
 const data={lon:p.lon,lat:p.lat,time:Date.now()}
 if(!set('parking',data))return toast(t('Storage unavailable','التخزين غير متاح'))
 parking=locate({...data,id:'car',en:'My parking spot',ar:'مكان سيارتي',kind:'parking',levels:[]})
 returnTo='saved';pick(parking)
}
function tools(){
 document.body.dataset.night=String(night)
 const tracking=Boolean(fix&&inside(fix))
 $('#tools').innerHTML=`<div class="compass">${btn('north','<b>N</b><i></i>',t('Face north','اتجاه الشمال'))}</div>
 <div class="group rot">${tool('left','RotateCcw','Rotate left','تدوير لليسار')}${tool('right','RotateCw','Rotate right','تدوير لليمين')}</div>
 <div class="group zoom">${tool('in','Plus','Zoom in','تكبير')}${tool('out','Minus','Zoom out','تصغير')}</div>
 ${tool('locate','LocateFixed','My location','موقعي',tracking?'locate-button live':'locate-button')}`
 const bottom=$('#bottom')
 if(!bottom.firstElementChild){
  bottom.innerHTML=`<div class="switch" dir="ltr">${btn('2d',ic('Map',17)+'2D')}${btn('3d',ic('Box',17)+'3D')}</div><div class="layers"></div>`
 }
 for(const button of bottom.querySelectorAll('.switch button')){
  const active=button.dataset.act===(is3?'3d':'2d')
  button.classList.toggle('on',active)
  button.setAttribute('aria-pressed',String(active))
 }
 bottom.querySelector('.layers').innerHTML=`${btn('floors',ic('Layers3',18)+levelTitle()+ic('ChevronDown',15))}
 ${tool('night',night?'Sun':'Moon',night?'Day mode':'Night mode',night?'الوضع النهاري':'الوضع الليلي')}
 ${tool('layers','ListFilter','Map layers','طبقات الخريطة')}`
 $('#notice').innerHTML=tracking?btn('gpsInfo','<i></i>'+t('Location','موقعي')+' ±'+measure(fix.accuracy),'','gpsBadge'):''
 if(simulation&&world)$('#notice').insertAdjacentHTML('beforeend','<span id="simNotice" hidden>'+t('Tawaf simulation','محاكاة الطواف')+'</span>')
 measureBlocked()
}
function chooser(type){
 layer=type
 const floors=type==='floors'
 dialog.innerHTML=`<h2>${floors?t('Filter by level','تصفية حسب الدور'):t('Map layers','طبقات الخريطة')}${tool('dismiss','X','Close','إغلاق','close')}</h2><div class="options">${floors?['',...levels].map(v=>btn('floor:'+v,levelName(v,t)+'<i>'+(v===level?ic('Check',16):'')+'</i>','',v===level?'checked':'')).join(''):
 types.map(k=>btn('toggle:'+k,ic(C[k][2],20)+group(k)+'<i>'+(enabled.has(k)?ic('Check',16):'')+'</i>','',enabled.has(k)?'checked':'')).join('')}</div>${floors?'<p>'+t('Cutaways are schematic. Only places with mapped levels appear.','المقاطع توضيحية. تظهر الأماكن المسجلة لهذا الدور فقط.')+'</p>':(world?btn('simulation',ic('Footprints',18)+t(simulation?'Hide tawaf simulation':'Show tawaf simulation',simulation?'إخفاء محاكاة الطواف':'عرض محاكاة الطواف'),'','secondary'):'')+btn('showLayers',t('Show all','عرض الكل'),'','secondary')}`
 if(!dialog.open)dialog.showModal()
}
function toggleSimulation(){
 simulation=!simulation
 set('simulation',simulation)
 tools();dialog.close();requestDraw()
}
function help(){
 dialog.innerHTML=`<h2>${t('Map guide','دليل الخريطة')}${tool('dismiss','X','Close','إغلاق','close')}</h2>
 <p>${ic('Move')}${t('Drag to pan. Pinch, scroll or double-tap to zoom. Twist with two fingers to rotate, or slide them up or down to tilt.','اسحب للتحريك. استخدم إصبعين أو عجلة الفأرة أو اضغط مرتين للتكبير. دوّر بإصبعين أو حرّكهما لأعلى أو أسفل لإمالة العرض.')}</p>
 <p>${ic('LocateFixed')}${t('My location uses your device on request. The blue circle shows estimated accuracy, not a floor. Tap the accuracy badge to stop. Only saved parking and bookmarks are stored locally along with language.','فعّل موقعي عند الحاجة. تبيّن الدائرة الزرقاء دقة الموقع التقريبية ولا تحدد الدور. اضغط على الدقة لإيقاف التتبع. لا نحفظ إلا المواقف والأماكن التي تحفظها واللغة على هذا الجهاز.')}</p>
 <p>${ic('MapPin')}${t('Find a service or gate, select Directions and choose where to start. Tap the logo to return to the Kaaba.','اختر خدمة أو باباً ثم الاتجاهات وحدّد نقطة الانطلاق. اضغط على الشعار للعودة للكعبة.')}</p>
 <p class="warning">${ic('Info')}${t('Independent map based on OpenStreetMap. The 3D view is illustrative. Paths and amenities may be incomplete. Avoiding stairs does not guarantee wheelchair access. Follow posted signs and staff directions.','خريطة مستقلة تستند إلى OpenStreetMap. العرض ثلاثي الأبعاد توضيحي. قد لا تكتمل المسارات والخدمات. تجنب الدرج لا يضمن ملاءمة الطريق للكراسي. اتبع اللوحات وإرشادات الموظفين.')}</p>
 <a href="/map-data.zip" download>${t('Download map data (ODbL)','تنزيل بيانات الخريطة (ODbL)')}</a>`
 dialog.showModal()
}
const pinLayer=$('#markers')
let pinItems=[],blocked=[]
const labels=createLabels(pinLayer,()=>requestDraw())
function pins(){
 let items=[]
 if(mode==='detail')items=[selected]
 else if(mode==='route')items=[selected,starting]
 else if(mode==='drop')items=[]
 else if(['list','start','destination','saved'].includes(mode))items=results()
 else {
  const homeIds=hero.map(places).filter(Boolean)
  const rest=records.filter(p=>!hero.includes(p.id))
  items=[...homeIds,...rest].filter(p=>enabled.has(p.kind)&&(!level||p.levels.includes(level)))
  if(parking)items.unshift(parking)
 }
 if(fix&&inside(fix)&&!items.some(p=>p.id==='gps'))items.unshift(fix)
 const keep=new Set()
 pinItems=items.filter(p=>p&&!keep.has(p.id)&&keep.add(p.id)).map(p=>({
  p,icon:iconFor(p),text:label(p),
  y:p.id==='w958867174'&&p.id===selected?.id?293:p.id===K?15:p.id==='gps'?0:p.id===M?3:level?floorElevation(p.x,p.z,level):(p.roof??=roofElevation(p.x,p.z)),
  priority:hero.includes(p.id)||saved.has(p.id)||p.id==='car'
 }))
 if(mode==='drop'&&!$('.dropping'))pinLayer.insertAdjacentHTML('beforeend','<div class="dropping">'+ic('MapPin',42)+'</div>')
 if(mode!=='drop')$('.dropping')?.remove()
}
function measureBlocked(){
 const origin=map.getBoundingClientRect()
 blocked=['header','aside','#tools','#bottom','#notice','#credits'].flatMap(sel=>{
  const el=$(sel)
  if(!el||!el.getClientRects().length)return []
  const r=el.getBoundingClientRect()
  return [{x:r.left-origin.left,y:r.top-origin.top,w:r.width,h:r.height}]
 })
}
function mapEngine(){
 try{
  const gpu=document.createElement('canvas')
  if(!gpu.getContext('webgl2',{antialias:true}))return null
  const model=makeScene(gpu)
  gpu.id='scene';canvas.replaceWith(gpu);canvas=gpu
  return model
 }catch(error){
  console.warn('WebGL unavailable. Opening the vector map.',error)
  return null
 }
}
const world=mapEngine(),flatCanvas=$('#plan'),plan=makePlan(flatCanvas)
if(!world)is3=false
const topTilt=Math.PI/2-.0001,heading=1.31
const base=()=>({x:0,z:0,zoom:1,angle:is3?heading:0,tilt:is3?.77:topTilt})
const view=base(),target={...view}
let frame=0,flight=0,render=world
function dimensions(){
 const w=innerWidth,h=canvas.clientHeight,side=mobile()?0:aside.offsetWidth+24
 const area=w-side,visible=mobile()?Math.max(100,h-aside.offsetHeight):h
 return {cx:w/2+(ar?-1:1)*side*.46,cy:visible*.52,scale:Math.min(area/(mobile()?212:344),visible/255)*view.zoom,area,visible}
}
let queued=0,qualityTimer,crowdTimer
function requestDraw(){
 if(!queued)queued=requestAnimationFrame(()=>{queued=0;draw()})
}
function drawAnimatedScene(){
 if(!world||document.hidden||reduced.matches||view.tilt>=1.57||performance.now()<interactiveUntil)return
 const now=performance.now()
 const effects=world.draw({...view,...dimensions(),night,level,
  showClock:selected?.id==='w958867174',simulation:simulation&&mode!=='route',time:now})
 if(effects.animated)crowdTimer=setTimeout(drawAnimatedScene,Math.max(32,50-(performance.now()-now)))
}
function draw(){
 const d=dimensions(),flat=!world||view.tilt>=1.57
 render=flat?plan:world
 flatCanvas.style.visibility=flat?'visible':'hidden'
 canvas.style.opacity=flat?'0':'1'
 if(flat)plan.draw({...view,...d,ar,level,night})
 const now=performance.now()
 const effects=!flat&&world.draw({...view,...d,night,level,
  showClock:selected?.id==='w958867174',simulation:simulation&&mode!=='route',
  time:reduced.matches?0:now,interactive:now<interactiveUntil})
 const crowdVisible=Boolean(effects?.crowdVisible)
 const badge=$('#simNotice')
 if(badge&&badge.hidden===crowdVisible){badge.hidden=!crowdVisible;measureBlocked()}
 clearTimeout(crowdTimer)
 if(effects?.animated&&!reduced.matches&&!document.hidden)
  crowdTimer=setTimeout(drawAnimatedScene,Math.max(50,now<interactiveUntil?100:50))
 $('.compass button').style.transform='rotate('+view.angle+'rad)'
 labels.paint(pinItems,render,{scale:d.scale,visible:d.visible,night,ar,small:mobile(),mode,flat,blocked,level})
 if(mode==='drop'){
  $('.dropping').style.left=d.cx+'px';$('.dropping').style.top=d.cy+'px'
 }
 const circle=$('#accuracy')
 circle.hidden=!(fix&&inside(fix))
 if(!circle.hidden){
  const [x,y]=render.project(fix.x,fix.z)
  const diameter=Math.min(5000,fix.accuracy*d.scale*2)
  circle.style.cssText='left:'+x+'px;top:'+y+'px;width:'+diameter+'px;height:'+diameter*(flat?1:Math.sin(view.tilt))+'px;aspect-ratio:auto'
 }
 const line=$('#route')
 if(mode==='route'&&path){
   if(!line.firstChild)line.innerHTML='<polyline stroke="white" stroke-width="9"/><polyline stroke="#067961" stroke-width="6"/><polyline class="dashes" stroke="white" stroke-width="2.5"/>'
   const pts=path.points.map(pt=>render.project(...project(...pt)).map(n=>n.toFixed(1))).join(' ')
   for(const part of line.children)part.setAttribute('points',pts)
 }else if(line.firstChild)line.replaceChildren()
 const n=[1,2,5,10,20,50,100,200,500,1000,2000].find(m=>m*d.scale>42)||2000
 $('#scale').style.width=Math.round(n*d.scale)+'px'
 $('#scale').textContent=measure(n)
}
canvas.addEventListener('projection',requestDraw)
let interactiveUntil=0
function move(change={},duration=480){
 cancelAnimationFrame(frame);clearTimeout(flight)
 const start={...view},time=performance.now()
 Object.assign(target,change)
 target.zoom=Math.min(7,Math.max(.21,target.zoom))
 target.x=Math.min(1450,Math.max(-3750,target.x));target.z=Math.min(2500,Math.max(-6400,target.z))
 interactiveUntil=time+Math.max(duration,140)
 clearTimeout(qualityTimer)
 qualityTimer=setTimeout(requestDraw,Math.max(duration,140)+25)
 if(!duration||reduced.matches){
  Object.assign(view,target);requestDraw();return
 }
 function tick(now){
   const u=Math.min(1,Math.max(0,(now-time)/duration))
   const f=1-Math.pow(1-u,3)
   for(const k in view)view[k]=f===1?target[k]:start[k]+(target[k]-start[k])*f
   cancelAnimationFrame(queued);queued=0
   draw()
   if(f<1)frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
}
function zoom(factor,point){
 follow=false
 const zoom=Math.min(7,Math.max(.21,target.zoom*factor))
 if(!point)return move({zoom},260)
 const {cx,cy,scale}=dimensions()
 const delta=(1-view.zoom/zoom)/scale
 const dx=point.clientX-cx
 const dz=(point.clientY-canvas.getBoundingClientRect().top-cy)/Math.sin(view.tilt)
 const a=view.angle
 move({zoom,x:view.x+delta*(dx*Math.cos(a)+dz*Math.sin(a)),
   z:view.z+delta*(-dx*Math.sin(a)+dz*Math.cos(a))},200)
}
function refresh(){panel();pins();tools();draw()}
function home(){
 mode='home';query=cat=level=selectionMode='';access=expanded=follow=waitForStart=false
 selected=starting=path=null;returnTo=prior='home'
}
function reset(){
 home();is3=Boolean(world)
 refresh();move(base())
}
function focus(){
 follow=false
 const p=selected
 if(p.id==='w958867174'&&world){
  const angle=2.55,tilt=.76
  const offset=145/Math.tan(tilt)
  is3=true;tools()
  return move({x:p.x-offset*Math.sin(angle),z:p.z-offset*Math.cos(angle),zoom:.79,tilt,angle},610)
 }
 const close=p.id===K||p.id===M||p.id==='n1199442721'
 const zoom=close?(mobile()?3.35:3.5):p.id===S?.92:1.74
 const zOffset=close&&is3?-4:0
 move({x:p.x+zOffset*Math.sin(target.angle),z:p.z+zOffset*Math.cos(target.angle),zoom,tilt:is3?.77:topTilt,angle:is3?target.angle:0},610)
}
function fit(items){
 is3=false;tools()
 if(!items.length)return move(base())
 const xs=items.map(p=>p.x),zs=items.map(p=>p.z)
 const x1=Math.min(...xs),x2=Math.max(...xs),z1=Math.min(...zs),z2=Math.max(...zs)
 const {area,visible,scale}=dimensions()
 const zoom=Math.min(2.35,(area-100)/(x2-x1+26)*view.zoom/scale,Math.max(90,visible-99)/(z2-z1+25)*view.zoom/scale)
 move({x:(x1+x2)/2,z:(z1+z2)/2,angle:0,tilt:topTilt,zoom})
}
function list(kind='',next='list'){
 follow=false;mode=next;cat=kind;query='';expanded=true;access=false
 if(kind){level=''}
 refresh()
 if(kind)fit(results())
}
function pick(p){
 if(!p)return
 follow=false;expanded=false
 if(mode==='start'){
   starting=p
   if(!selected)return list('','destination')
   return route()
 }
 if(mode==='destination'){
   selected=p
   if(!starting)return chooseStart()
   return route()
 }
 if(mode!=='detail'&&mode!=='route')returnTo=mode==='gps'||mode==='drop'?'home':mode
 selected=p;mode='detail';refresh();focus()
}
function chooseStart(){
 level='';prior=mode;list('','start')
}
function route(){
 if(!starting)return chooseStart()
 if(!selected)return list('','destination')
 if(starting.id==='gps'){
  if(!freshFix(fix)||fix.accuracy>35){
   toast(t('A recent accurate position is required.','يلزم موقع حديث ودقيق.'));return chooseStart()
  }
  starting=fix
 }
 if(starting.id===selected.id){toast(t('Choose two different places.','اختر مكانين مختلفين.'));return chooseStart()}
 path=walk(starting,selected,{stepFree:avoid})
 deviation.reset()
 progress=starting.id==='gps'&&freshFix(fix)&&path?routeProgress(path.points,fix):null
 mode='route';expanded=follow=is3=false
 refresh()
 fit([starting,selected,...(path?.points||[]).map(pt=>{const [x,z]=project(...pt);return {x,z}})])
}
function fly(){
 if(!path)return
 const pts=path.points.map(pt=>project(...pt))
 const total=pts.reduce((a,pt,i)=>[...a,i===0?0:a[i-1]+Math.hypot(pt[0]-pts[i-1][0],pt[1]-pts[i-1][1])],[])
 const duration=Math.min(13000,Math.max(4500,path.length*22))
 const start=performance.now()+500
 const frameAt=time=>{
   if(mode!=='route'||!path)return
   const u=Math.min(1,(time-start)/duration)
   const d=u*total.at(-1)
   let i=1
   while(i<pts.length-1&&total[i]<d)i++
   const ratio=(d-total[i-1])/(total[i]-total[i-1]||1)
   const [x,z]=pts[i-1].map((v,k)=>v+(pts[i][k]-v)*ratio)
   move({x,z},0)
   if(u<1)flight=setTimeout(()=>frameAt(performance.now()),32)
   else flight=setTimeout(route,700)
 }
 const [x,z]=pts[0]
 is3=false;tools()
 if(reduced.matches)return move({x:selected.x,z:selected.z,zoom:1.65,tilt:topTilt})
 move({x,z,zoom:1.85,tilt:topTilt},460)
 flight=setTimeout(()=>frameAt(performance.now()),510)
}
function restore(){
 if(mode==='route'&&selected){mode='detail';expanded=false;refresh();focus();return}
 if(mode==='detail'&&['list','saved'].includes(returnTo)){
  mode=returnTo;selected=null;expanded=true;refresh();if(cat)fit(results());return
 }
 if((mode==='start'||mode==='destination'||mode==='drop')&&selected){
   if(prior==='route'&&starting)return route()
   mode='detail';expanded=false;refresh();focus();return
 }
 if(mode==='list'&&cat&&prior==='more'){mode='more';expanded=true;cat=query='';refresh();return}
 reset()
}
function searchUpdate(){
 const list=results()
 $('.results').innerHTML=resultsHTML()
 if($('.count'))$('.count').textContent=list.length
 pins()
 if(list.length&&(cat||query||access||level)){
   tools();fit(list.slice(0,60))
 }else draw()
}
function bookmark(){
 if(saved.has(selected.id))saved.delete(selected.id)
 else saved.add(selected.id)
 set('saved',[...saved]);panel()
}
async function share(){
 const url=new URL(location.href)
 url.searchParams.set('place',selected.id);url.searchParams.set('lang',ar?'ar':'en')
 try{
  if(navigator.share)await navigator.share({title:label(selected),url:url.href})
  else{await navigator.clipboard.writeText(url.href);toast(t('Place link copied','تم نسخ رابط المكان'))}
 }catch(error){
  if(error.name!=='AbortError'){
   dialog.innerHTML='<h2>'+t('Share place','مشاركة المكان')+tool('dismiss','X','Close','إغلاق','close')+'</h2><input readonly dir="ltr" value="'+esc(url.href)+'">'
   dialog.showModal();dialog.querySelector('input').select()
  }
 }
}
function action(act){
 const [a,v]=act.split(':')
 switch(a){
 case 'reset':reset();break
 case 'back':restore();break
 case 'ar':case 'en':{
  ar=a==='ar';set('language',a)
  const url=new URL(location.href);url.searchParams.set('lang',a);history.replaceState({},'',url)
  header();refresh();break
 }
 case 'saved':case 'more':home();mode=a;expanded=true;refresh();break
 case 'category':prior=mode;list(v);break
 case 'all':list();break
 case 'access':access=!access;panel();searchUpdate();break
 case 'clear':if(!query)return reset();query='';panel();searchUpdate();$('#search').focus();break
 case 'pick':pick(places(v)||starting);break
 case 'bookmark':bookmark();break
 case 'share':share();break
 case 'focus':focus();break
 case 'directions':home();list('','destination');break
 case 'route':case 'changeStart':chooseStart();break
 case 'changeEnd':prior=mode;list('','destination');break
 case 'avoid':avoid=!avoid;route();break
 case 'swap': [starting,selected]=[selected,starting];route();break
 case 'followRoute':if(fix&&inside(fix)&&freshFix(fix)){follow=true;centerGps()}break
 case 'fly':fly();break
 case 'dropCar':case 'dropStart':
  selectionMode=a==='dropCar'?'park':'start';mode='drop';expanded=follow=is3=false;refresh();move({angle:0,tilt:topTilt});break
 case 'confirmDrop':{
  const p=locate({...unproject(view.x,view.z),id:'drop',kind:'point',levels:[],en:'Dropped pin',ar:'موقع محدد'})
  if(selectionMode==='park'){saveCar(p);returnTo='saved'}
  else{starting=p;route()}break
 }
 case 'locate':whereAmI();break
 case 'gpsInfo':follow=false;mode='gps';expanded=false;refresh();break
 case 'startGps':whereAmI(true);break
 case 'stopGps':gps.stop();reset();break
 case 'centerGps':centerGps();break
 case 'park':if(fix){follow=false;saveCar(fix)}break
 case 'removeCar':parking=null;set('parking',null);action('saved');break
 case 'help':help();break
 case 'dismiss':dialog.close();break
 case 'full':if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen();break
 case 'expand':expanded=!expanded;panel();draw();break
 case 'simulation':toggleSimulation();break
 case 'night':night=!night;set('night',night);tools();requestDraw();break
 case 'layers':case 'floors':chooser(a);break
 case 'floor':
  dialog.close();level=v
  if(!['list','start','destination'].includes(mode)){
   const chosen=level
   home();level=chosen;is3=Boolean(world);refresh()
   move({...base(),zoom:mobile()?1.35:1.5})
  }else{refresh();searchUpdate()}break
 case 'toggle':if(enabled.has(v))enabled.delete(v);else enabled.add(v)
  chooser('layers');pins();draw();break
 case 'showLayers':types.forEach(k=>enabled.add(k));pins();draw();dialog.close();break
 case 'in':zoom(1.28);break
 case 'out':zoom(.78);break
 case 'north':move({angle:0});break
 case 'left':case 'right':move({angle:target.angle+(a==='left'?1:-1)*Math.PI/6});break
 case '3d':case '2d':
  if(a==='3d'&&!world){toast(t('3D needs WebGL on this device.','العرض ثلاثي الأبعاد يتطلب WebGL.'));break}
  follow=false;is3=a==='3d';tools()
  move({tilt:is3?.77:topTilt,angle:is3?target.angle:0});break
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-act]')
 if(button)action(button.dataset.act)
 if(e.target===dialog)dialog.close()
})
document.addEventListener('focusin',e=>{
 if(e.target.id==='search'&&(mode==='home'||mobile()&&!expanded)){
   if(mode==='home')list()
   else{expanded=true;panel();draw()}
   $('#search').focus()
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='search'){query=e.target.value;searchUpdate()}
})
document.addEventListener('keydown',e=>{
 if(dialog.open)return
 if(e.key==='Escape')return restore()
 if(e.target.tagName==='INPUT'){if(e.key==='Enter')$('.row')?.click();return}
 if(e.key==='+')zoom(1.3)
 if(e.key==='-')zoom(.77)
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')action(e.key.slice(5).toLowerCase())
})
let swipeStart
aside.addEventListener('touchstart',e=>{if(e.target.closest('.handle'))swipeStart=e.touches[0].clientY})
aside.addEventListener('touchend',e=>{
 if(swipeStart==null)return
 const dy=e.changedTouches[0].clientY-swipeStart
 if(Math.abs(dy)>18){expanded=dy<0;panel();draw()}
 swipeStart=null
})
document.addEventListener('fullscreenchange',header)
installGestures({canvas,view,target,dimensions,move,zoom,reduced,cached:!world,zoomRange:[.21,7],
 onStart(){follow=false},
 onTilt(angle){if(!world)return;if(is3!==(angle<1.57)){is3=angle<1.57;tools()}},
 onTap(x,y){
  const p=labels.hit(x,y)
  if(p){if(p.id==='gps')action('gpsInfo');else pick(p)}
 }
})
function resize(){shell();world?.resize();plan.resize();labels.resize();measureBlocked();draw()}
flatCanvas.hidden=false
header();panel();tools();pins();resize()
window.onresize=resize
window.addEventListener('focus',synchronizeClocks)
document.addEventListener('visibilitychange',synchronizeClocks)
synchronizeClocks()
document.fonts.ready.then(resize)
if(index[params.get('place')])pick(index[params.get('place')])

// Reveal the application after its first scene and controls have been drawn.
requestAnimationFrame(()=>{
 const opening=$('#opening')
 document.body.removeAttribute('data-loading')
 opening.setAttribute('aria-hidden','true')
 if(reduced.matches){opening.remove();return}
 opening.addEventListener('transitionend',()=>opening.remove(),{once:true})
 setTimeout(()=>opening.remove(),360)
})

// Drag the view selector between its two positions.
let selectorDrag=null,selectorSuppress=false
document.addEventListener('pointerdown',e=>{
 const control=e.target.closest('#bottom .switch')
 if(!control)return
 selectorDrag={id:e.pointerId,x:e.clientX,control}
})
document.addEventListener('pointermove',e=>{
 if(!selectorDrag||e.pointerId!==selectorDrag.id)return
 const dx=e.clientX-selectorDrag.x
 if(Math.abs(dx)>5){
  selectorDrag.control.classList.add('dragging')
  selectorDrag.control.style.setProperty('--drag',Math.max(-8,Math.min(8,dx*.13))+'px')
 }
})
function endSelectorDrag(e){
 if(!selectorDrag||e.pointerId!==selectorDrag.id)return
 const {control,x}=selectorDrag,dx=e.clientX-x
 control.classList.remove('dragging');control.style.removeProperty('--drag')
 selectorDrag=null
 if(e.type==='pointerup'&&Math.abs(dx)>22){
  selectorSuppress=true
  action(dx>0?'3d':'2d')
  setTimeout(()=>selectorSuppress=false,100)
 }
}
document.addEventListener('pointerup',endSelectorDrag)
document.addEventListener('pointercancel',endSelectorDrag)
document.addEventListener('click',e=>{
 if(selectorSuppress&&e.target.closest('#bottom .switch')){
  e.preventDefault();e.stopImmediatePropagation();selectorSuppress=false
 }
},true)
