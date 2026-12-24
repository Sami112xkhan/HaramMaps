"""Build local map data from the OSM API XML response. No contributor metadata retained."""
from xml.etree import ElementTree as ET
from collections import Counter
from math import hypot
root=ET.parse('haram.osm').getroot()
d={}
for e in root:
  if e.tag not in ('node','way','relation'):continue
  t={tag.attrib['k']:tag.attrib['v'] for tag in e.findall('tag')}
  id=e.tag[0]+e.attrib['id']
  if e.tag=='node':
   d[id]=([(float(e.attrib['lon']),float(e.attrib['lat']))],t)
  elif e.tag=='way':
   d[id]=([d['n'+nd.attrib['ref']][0][0] for nd in e.findall('nd')],t)
  else: d[id]=([('w'+m.attrib['ref'],m.attrib['role']) for m in e.findall('member') if m.attrib['type']=='way'],t)
def dist(coords):
  x,y=[sum(x)/len(coords) for x in zip(*coords)]
  return int(hypot((x-39.8262)*103600,(y-21.4225)*111000))

import json, re
def rings(parts):
 out=[]
 while parts:
  path=parts.pop()
  while path[-1]!=path[0]:
   for i,tail in enumerate(parts):
    if tail[0]==path[-1]: path=path+tail[1:]
    elif tail[-1]==path[-1]: path=path+tail[-2::-1]
    else:continue
    parts.pop(i)
    break
   else: return []
  out.append(path)
 return out
def inside(p,poly):
 x,y=p
 return sum(1 for (ax,ay),(bx,by) in zip(poly,poly[1:]) if (ay>y)!=(by>y) and x<ax+(y-ay)*(bx-ax)/(by-ay))%2
def dump(name,items):
 from pathlib import Path
 path=Path(name+'.json')
 raw=json.dumps(items,ensure_ascii=False,separators=(',',':'))
 if not path.exists() or path.read_text()!=raw:
  temp=path.with_suffix('.tmp')
  temp.write_text(raw)
  temp.replace(path)
features=[]
preserve=set('name name:en name:ar ref type level layer height min_height tower:type man_made building building:shape building:levels building:colour building:material building:part roof:shape roof:colour roof:height roof:material roof:direction highway area width indoor tunnel bridge amenity parking religion access wheelchair conveying incline surface handrail barrier entrance landuse oneway construction kerb'.split())
parts=set('building building:part highway man_made barrier amenity indoor landuse'.split())
for id,(c,t) in d.items():
 if id.startswith('n') or not t:continue
 if not parts.intersection(t) and not ('name' in t and id.startswith('r') and t.get('type')=='multipolygon'): continue
 tags={k:v for k,v in t.items() if k in preserve}
 if id.startswith('r'):
  if t.get('type')!='multipolygon' or any(mid not in d for mid,role in c):continue
  outlines=rings([d[mid][0] for mid,role in c if role in ('outer','')])
  interiors=rings([d[mid][0] for mid,role in c if role=='inner'])
  for i,points in enumerate(outlines):
   holes=[hole for hole in interiors if inside(hole[0],points)]
   f=dict(id=id,points=points,tags=tags)
   if holes:f['holes']=holes
   features.append(f)
 elif len(c)>1:
  features.append(dict(id=id,points=c,tags=tags))
dump('features',features)
print(len(features),Counter(k for f in features for k in f['tags']))
for f in features:
 if f['id'][0]=='r' and (f['tags'].get('name') or len(f['points'])>120):
  print(f['id'],f['tags'].get('name'),len(f['points']),len(f.get('holes',[])))
def centre(c):
 if len(c)==1:return c[0]
 if c[0]==c[-1]:
  # Locate the longest interior span on the middle scanline.
  y=(max(p[1] for p in c)+min(p[1] for p in c))/2
  xs=sorted(ax+(y-ay)*(bx-ax)/(by-ay) for (ax,ay),(bx,by) in zip(c,c[1:]) if (ay>y)!=(by>y))
  if xs:
   width,mx=max((b-a,(a+b)/2) for a,b in zip(xs[::2],xs[1::2]))
   return mx,y
 lengths=[hypot((a[0]-b[0])*103600,(a[1]-b[1])*111000) for a,b in zip(c,c[1:])]
 rem=sum(lengths)/2
 for a,b,length in zip(c,c[1:],lengths):
  if length and rem<=length:return tuple(x+(y-x)*rem/length for x,y in zip(a,b))
  rem-=length
 return c[0]
named={
'w103914569':('landmark','The Kaaba','الكعبة المشرفة'),
'w473301379':('landmark','Maqam Ibrahim','مقام إبراهيم'),
'r12790673':('landmark','Masaa · Safa & Marwah','المسعى بين الصفا والمروة'),
'n4589923995':('landmark','Safa','الصفا'),
'n4589923996':('landmark','Marwah','المروة'),
'n1199442721':('landmark','Black Stone','الحجر الأسود'),
'w315911894':('landmark','Al Hijr · Hateem','الحِجر'),
'n5868939385':('landmark','Tawaf start marker','علامة بداية الطواف'),
'n5077756747':('information','Grand Mosque Library','مكتبة المسجد الحرام'),
'n5862118085':('information','Translation office','مكتب الترجمة'),
'n8783559582':('information','Friday sermon sign language','ترجمة خطب الجمعة إلى لغة الإشارة'),
'n5862282587':('information','Religious guidance','مكتب التوجيه الديني'),
'n5869209573':('wheelchair','Wheelchair office','مكتب العربات'),
'n5869436785':('wheelchair','Wheelchair office','مكتب الكراسي المتحركة'),
'n6274474323':('water','Zamzam','زمزم'),
'n5126508173':('prayer','Abu Bakr Mosque · 3rd floor','مسجد أبي بكر الصديق · الدور الثالث'),
'n5923016911':('prayer','Abraj Al Bait prayer hall','مصلى أبراج البيت'),
'w678517328':('prayer','Al Kashmiri Mosque','مسجد الكشميري'),
'w948830340':('wheelchair','Tawaf · First floor','مطاف الدور الأول'),
'w431538342':('parking','Shib Amir station','محطة شعب عامر'),
'w566433898':('parking','Makarem Ajyad parking','مواقف مكارم أجياد'),
'n6314582900':('parking','Al Shohada · Customers only','مواقف الشهداء · للعملاء فقط'),
'n5435296635':('bus','Al Shubaikah 439','الشبيكة 439'),
'n5639565221':('bus','Buses to Taneem','حافلات إلى التنعيم'),
'n5800356854':('bus','Shib Amir terminal','محطة شعب عامر'),
'n6649070852':('bus','Bus drop-off','نزول ركاب الحافلات'),
}
gates={
'n1199442714':('Quraish','قريش'),
'n3210622327':('King Fahd','الملك فهد'),
'n4318154227':('Al Fath','الفتح'),
'n4318154228':('Umrah','العمرة'),
'n4562384977':('Al Salam','السلام'),
'n4562391840':('Marwah','المروة'),
'n8715775972':('Marwah','المروة'),
'n4755914231':('King Abdulaziz','الملك عبد العزيز'),
'n5858896077':('Ali','علي'),
'n5858929758':('Al Hudaybiyah','الحديبية'),
'n5858933516':('Ajyad','أجياد'),
'n5875587679':('King Abdullah','الملك عبد الله'),
'n5875608247':('Ajyad','أجياد'),
'n6284017920':('Bani Shaibah Bridge','جسر بني شيبة'),
'n6284838118':('Bani Shaibah','بني شيبة'),
'n6297046470':('Al Quds','القدس'),
'n7728594724':('Al Arqam Escalator','سلم الأرقم الكهربائي'),
'n8756153753':('Al Nabi','النبي'),
}
relations={f['id']:f['points'] for f in features if f['id'][0]=='r'}
def label(id,c,t):
 if id in named:return named[id]
 if id.startswith('r'): return
 a=t.get('amenity')
 h=t.get('highway')
 if 'entrance' in t and (id in gates or 'ref' in t):
  en,ar=gates.get(id,('',''))
  return 'gate',(en+' Gate').strip(),('باب '+ar).strip()
 if t.get('conveying') and h=='steps' or t.get('name:en')=='Escalator':
  return 'escalator','Escalator','سلم كهربائي'
 if h=='steps' and dist(c)<=500:return 'stairs','Stairs','درج'
 if h=='elevator':return 'elevator','Elevator','مصعد'
 if h in ['pedestrian','footway'] and t.get('wheelchair')=='yes' and t.get('name:en'):
  return 'wheelchair',t['name:en'],t['name']
 if a=='toilets':
  suffix=re.search(r'\d+$',t.get('name:en',t.get('name','')))
  if suffix and 'ref' not in t:t['ref']=suffix.group()
  if t.get('male')=='yes':return 'restroom','Men’s restroom','دورات مياه الرجال'
  if t.get('female')=='yes':return 'restroom','Women’s restroom','دورات مياه النساء'
  return 'restroom','Restroom','دورات مياه'
 if a=='water_point':
  if t.get('male')=='yes':return 'ablution','Men’s ablution','وضوء الرجال'
  if t.get('female')=='yes':return 'ablution','Women’s ablution','وضوء النساء'
  return 'water','Water point','نقطة مياه'
 if a=='drinking_water':return 'water','Drinking water','مياه الشرب'
 if a=='parking':
  if t.get('parking')=='underground':return 'parking','Underground parking','مواقف تحت الأرض'
  if t.get('parking')=='street_side':return 'parking','Street parking','مواقف على الشارع'
  return 'parking','Parking','مواقف سيارات'
 if a=='hospital':return 'medical',t['name:en'],t['name']
 if a=='pharmacy' and dist(c)<=490:
  return 'medical','Pharmacy','صيدلية'
 if a=='bus_station' or h=='bus_stop':
  return 'bus',t.get('name:en','Bus station'),t.get('name:ar','محطة حافلات')
 if a=='taxi':return 'taxi','Taxi stand','موقف سيارات الأجرة'
 if t.get('tourism')=='information':
  if t.get('information')=='office':return 'information','Religious guidance','مكتب الإفتاء الديني'
  if t.get('information')=='map':return 'information','Map board','لوحة خريطة الحرم'
  if t.get('information')=='guidepost':return
  return 'information','Information point','نقطة معلومات'
pois=[]
for id,(c,t) in d.items():
 if not t: continue
 result=label(id,c,t)
 if not result:continue
 kind,en,ar=result
 lon,lat=centre(relations.get(id,c))
 if not (39.815<=lon<=39.838 and 21.414<=lat<=21.432):continue
 if id=='n5875587679':t['ref']='100'
 if id=='n5875608247':t['ref']='5'
 if 'ref' in t:
  en+=' '+t['ref'];ar+=' '+t['ref']
 extras={k:v.replace(',',';') if k=='level' else v for k,v in t.items() if k in ('level','ref','male','female','wheelchair','access','entrance','conveying')}
 pois.append(dict(id=id,lon=round(lon,7),lat=round(lat,7),en=en,ar=ar,kind=kind,**extras))
pois.sort(key=lambda p:dist([(p['lon'],p['lat'])]))
dump('pois',pois)
print(len(pois),Counter(p['kind'] for p in pois))
print(*pois[:8],sep='\n')

# Preserve source topology so that coincident or crossing edges do not
# automatically become junctions between floors.
links={}
levels={}
blocked=[]
for e in root.findall('way'):
 i='w'+e.attrib['id']
 c,t=d[i]
 if t.get('highway') not in ('path','footway','pedestrian','steps'):continue
 if 'construction' in t or t.get('foot')=='no' or t.get('area')=='yes': continue
 if t.get('access') in ('private','no','customers'): continue
 refs=[int(node.attrib['ref']) for node in e.findall('nd')]
 links[i]=refs
 for ref in refs:
  tags=d['n'+str(ref)][1]
  if 'level' in tags:levels[ref]=tags['level']
  if tags.get('foot')=='no' or tags.get('access') in ('private','no') or tags.get('barrier') in ('wall','fence'):blocked.append(ref)
dump('topology',dict(links=links,levels=levels,blocked=sorted(set(blocked))))
dump('trees',[c[0] for i,(c,t) in d.items() if i.startswith('n') and t.get('natural')=='tree'])
