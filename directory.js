import places from './geo/pois.json' with {type:'json'}
import region from './geo/region.json' with {type:'json'}
export const categories = {
  hotel:['Hotels','الفنادق','Hotel','#906b50','hotel hotels accommodation فندق فنادق'],
  gate:['Gates','الأبواب','Gate','#087560','gates entrance entrances bab أبواب مداخل مدخل بوابة'],
  escalator:['Escalators','السلالم المتحركة','Escalator','#296caa','escalators moving stairway electric stairs سلالم متحركة السلالم الكهربائية'],
  wheelchair:['Wheelchairs','الكراسي المتحركة','Accessibility','#157583','accessible wheelchair access disabled handicap step free ramps mobility disability wheel chair ذوي الإعاقة كراسي متحركة العربات ذوي الاحتياجات الخاصة'],
  elevator:['Elevators','المصاعد','Elevator','#77609b','lift lifts elevators مصاعد'],
  parking:['Parking','المواقف','SquareParking','#465da0','car park garage vehicle سيارات المواقف موقف سيارة'],
  restroom:['Restrooms','دورات المياه','People','#805aaa','restroom toilet toilets bathroom wc washroom حمام حمامات دورة مياه'],
  water:['Water','المياه','Drop','#107cb9','water water points مياه ماء شرب'],
  prayer:['Prayer areas','المصليات','Mosque','#997023','prayer musalla mosque مسجد مصلى صلاة'],
  ablution:['Ablution','الوضوء','Droplets','#207b9b','wudu wudhu wash وضوء مواضئ'],
  landmark:['Landmarks','المعالم','Landmark','#996c20','landmark'],
  stairs:['Stairs','الدرج','StairsArrowUpRight','#69785d','steps stairways stairs درج الدرج'],
  information:['Information','الاستعلامات','Info','#237766','help guide translation information desk مساعدة الترجمة إرشاد'],
  medical:['Medical care','الخدمات الصحية','Cross','#b74a50','hospital first aid health medical pharmacy إسعاف صيدلية مستشفى'],
  bus:['Buses','الحافلات','BusFront','#467d61','bus transit station باص حافلة'],
  taxi:['Taxis','سيارات الأجرة','CarFront','#996c20','taxi cab تاكسي أجرة'],
}
export const types=Object.keys(categories)
export const quick=['gate','escalator','wheelchair','elevator','parking','restroom','water','prayer','more']
export const levels=['-1','0','0.5','1','1.5','2','roof']
export function levelName(l,t){
 if(!l)return t('All levels','كل الأدوار')
 if(l==='-1')return t('Basement','القبو')
 if(l==='roof')return t('Rooftop','السطح')
 if(l==='0')return t('Ground','الأرضي')
 return t('Level '+l,'الدور '+l)
}
export const origin=[39.826183,21.4225181]
export function project(lon,lat){
 return [(lon-origin[0])*103650,(origin[1]-lat)*110720]
}
export function unproject(x,z){
 return {lon:origin[0]+x/103650,lat:origin[1]-z/110720}
}
export const inside=p=>!!p&&p.lon>=39.79&&p.lon<=39.84&&p.lat>=21.40&&p.lat<=21.48
export function distance(a,b){
 const r=Math.PI/180
 const d=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2
 return 12742000*Math.asin(Math.sqrt(Math.min(1,d)))
}
export function format(d,t){
 return d<1000?Math.round(d)+t(' m',' م'):(d/1000).toFixed(d<10000?1:0)+t(' km',' كم')
}
const clean=s=>s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\u064b-\u065f\u0670ـ’'&.]/g,'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[هة]/g,'ه').replace(/ى/g,'ي').replace(/[-/]/g,' ').trim()
const extras={
 w640888427:'Al Shuhada Shohada Ajyad الشهداء أجياد',
 w431611519:"Masjid Ayesha Aishah Taneem Tanaim Tan'im مسجد عائشة التنعيم",
 w103914569:'Kabah Kaaba Kaabah al kaba qibla بيت الله الكعبة',
 w315911894:'Hijr Ismail Hateem Hatim حجر إسماعيل',
 w473301379:'makam e ibrahim maqam e ibrahim مقام ابراهيم',
 r12790673:'saee saiy sai masa masaa mouse area mas a masa safa marwa marwah safa and marwah السعي المسعى الصفا المروة',
 w948830340:'mataf wheelchair tawaf طواف المطاف',
 n6274474323:'zam zam زمزم زم زم',
 n4755914231:'king abdul aziz gate عبدالعزيز',
}
export const K='w103914569', M='w473301379', S='r12790673', A='n4755914231'
export const popular=[K,M,S,A]
export const hero=[K,A,S,'n4318154228','n4318154227','n5869436785','w949057298','n8791387364','w949057272','w949057289','w948830351','n5875608247','n8783559583','n3210622327','n5868939385','n4589923995','n4589923996']
export const notes={
 [K]:['The Kaaba is the direction of prayer for Muslims around the world. Pilgrims perform tawaf around it.','الكعبة المشرفة قبلة المسلمين حول العالم ويطوف حولها الحجاج والمعتمرون.'],
 [M]:['A gilded enclosure beside the Kaaba houses the stone associated with Prophet Ibrahim.','يضم المقام قرب الكعبة الحجر الذي قام عليه النبي إبراهيم عليه السلام.'],
 [S]:['The Mas’a is the gallery between Safa and Marwah where pilgrims perform Sa’i.','المسعى هو الممر بين الصفا والمروة حيث يؤدي الحجاج والمعتمرون السعي.'],
}
export function locate(p){
 const [x,z]=project(p.lon,p.lat)
 return {...p,x,z}
}
// The Saudi Press Agency's 2025 gate list supersedes these older display refs.
const mainGateNumbers={n4318154228:'62',n4318154227:'45'}
export const records=[...places,...region].map(source=>{
 const official=mainGateNumbers[source.id]
 const p=official?{...source,ref:official,
  en:source.en.replace(/\d+$/,official),ar:source.ar.replace(/\d+$/,official)}:source
 const levels=(p.level||'').split(/[;,]/).filter(Boolean).sort((a,b)=>Number(a)-Number(b))
 const group=categories[p.kind]
 const key=clean([p.en,p.ar,p.ref,group[0],group[1],group[4],extras[p.id],p.wheelchair==='yes'?categories.wheelchair[4]:''].join(' '))
 return {...locate(p),levels,key,shortKey:key.replaceAll(' ','')}
})
export const index=Object.fromEntries(records.map(p=>[p.id,p]))
export function matches(p,kind,level,q,access){
 if(kind==='wheelchair'?p.kind!=='wheelchair'&&p.wheelchair!=='yes':kind&&p.kind!==kind)return false
 if(level&&!p.levels.includes(level)||access&&p.wheelchair!=='yes')return false
 if(!q)return true
 const term=clean(q)
 return term.split(/\s+/).every(word=>/^\d+$/.test(word)?p.ref===word||p.key.split(/\D+/).includes(word):p.key.includes(word)||p.shortKey.includes(word))
}
export function bearing(a,b,t){
 const ang=Math.atan2(b.x-a.x,a.z-b.z)
 const n=(Math.round(ang*4/Math.PI)+8)%8
 return t(['N','NE','E','SE','S','SW','W','NW'][n],['شمال','شمال شرق','شرق','جنوب شرق','جنوب','جنوب غرب','غرب','شمال غرب'][n])
}
