"""Generate supplementary region.json, roads.json and source metadata.

Run in geo/ with Python 3 and the XML input files listed in region-source.json.
Fetch only when refreshing the local snapshot. Check changed POIs, translations,
dates, references, and geometry before distributing a new extract.
"""
from datetime import datetime, timezone
from pathlib import Path
import hashlib
from xml.etree import ElementTree as ET
from collections import Counter
from math import hypot
import json,re
nodes={}
ways={}
rels={}
requests=[]
for file in ['tanim','north','west','ajyad','east']:
 root=ET.parse(file+'.raw').getroot()
 bounds=root.find('bounds').attrib
 bbox=','.join(str(float(bounds[k])) for k in ['minlon','minlat','maxlon','maxlat'])
 requests.append({'file':file+'.raw','source':'https://api.openstreetmap.org/api/0.6/map?bbox='+bbox,'sha256':hashlib.sha256(Path(file+'.raw').read_bytes()).hexdigest()})
 for el in root:
  if el.tag not in ('node','way','relation'):continue
  id=el.tag[0]+el.get('id')
  tags={t.get('k'):t.get('v') for t in el.findall('tag')}
  if el.tag=='node':nodes[id]=([float(el.get('lon')),float(el.get('lat'))],tags)
  elif el.tag=='way':ways[id]=([nodes['n'+m.get('ref')][0] for m in el.findall('nd')],tags)
  else:rels[id]=([('w'+m.get('ref'),m.get('role')) for m in el.findall('member') if m.get('type')=='way'],tags)
all_data={**nodes,**ways,**rels}
def coords(c):
 if c[0]==c[-1]:
  y=(max(p[1] for p in c)+min(p[1] for p in c))/2
  xs=sorted(ax+(y-ay)*(bx-ax)/(by-ay) for (ax,ay),(bx,by) in zip(c,c[1:]) if (ay>y)!=(by>y))
  if xs:
   _,x=max((b-a,(a+b)/2) for a,b in zip(xs[::2],xs[1::2]))
   return [round(x,7),round(y,7)]
 return c[len(c)//2]
def xy(id):
 c=all_data[id][0]
 return c if id[0]=='n' else coords(c)
def compact(file,data):
 import pathlib
 path=pathlib.Path(file+'.json')
 new=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
 if not path.exists() or path.read_text()!=new:
  tmp=path.with_suffix('.tmp')
  tmp.write_text(new)
  tmp.replace(path)
def inside(x,y):return 39.79<=x<=39.84 and 21.40<=y<=21.48
poi=[]
def add(id,kind,en,ar):
 x,y=xy(id)
 if not inside(x,y):return
 poi.append(dict(id=id,lon=x,lat=y,en=en,ar=ar,kind=kind))
add('w640888427','hotel','Al Shohada Hotel · Ajyad','فندق الشهداء · أجياد')
add('w958867174','landmark','Makkah Royal Clock Tower','برج ساعة مكة الملكي')
add('w431611519','prayer','Masjid Aisha · Tan’im','مسجد عائشة · التنعيم')
add('n6337780361','landmark','Ajyad','أجياد')
add('n7843245097','landmark','Clock Tower Museum','متحف برج الساعة')
for id in ('w566436951','w566436952','w566438931'):
 add(id,'parking','Masjid Aisha parking','مواقف مسجد عائشة')
existing={p['id'] for p in json.load(open('pois.json'))} | {p['id'] for p in poi}
ar_hotels={
'n2655309590':'دار الإيمان رويال','n5077417300':'بولمان زمزم مكة','n6159278110':'رافلز قصر مكة','n6159278111':'المروة ريحان روتانا',
'w187620383':'الماسة','w187620395':'برج الجوار','w187627306':'إيلاف المشاعر',
'w187627308':'ريانة أجياد','w187627310':'جوهرة البيت','w374569582':'ميرا أجياد',
'w375395474':'الرحاب أجياد','w640897668':'الراية أجياد','w640903840':'مرقد أجياد','w640929702':'سنود أجياد',
'w640933532':'أجواد أجياد','w640934175':'دلة أجياد','w678640592':'أجياد الأصيل','w729341369':'نسمات أجياد',
'w1228739828':'بست ويسترن أجياد','w539477577':'مكة ميلينيوم',
'w642291478':'سماء أجياد','w640919999':'ريتاج الصفوة','w640921423':'السرايا','w640921920':'أنوار الضيافة','w640922513':'دانة التاج',
'w678873945':'الثريا جراند','w678876860':'البطل','w678882104':'كنانة التقوى',
'w640868138':'جوهرة الحسين','w640870383':'ملاك منازل الكرام','w187627177':'درة الوسام الذهبي',
'w521052268':'حياة ريجنسي جبل عمر مكة','w521052271':'كونراد جبل عمر مكة'
}
en_hotels={'n13629951601':'Diwan Ajyad Hotel','w729355203':'Mawasim Ajyad Hotel','n6640154287':'Riffaf Al Mashaer Hotel','n13235955401':'Maather Al Louloaa Hotel'}
for id,(c,t) in all_data.items():
 if id in existing or id[0]=='r' or t.get('construction') or t.get('access')=='private':continue
 hotel=t.get('tourism')=='hotel'
 if not hotel and t.get('amenity')!='place_of_worship':continue
 if not hotel and t.get('religion','muslim')!='muslim':continue
 x,y=xy(id)
 if not inside(x,y):continue
 en=t.get('name:en') or en_hotels.get(id) or t.get('name','')
 ar=t.get('name:ar') or ('فندق '+ar_hotels[id] if id in ar_hotels else t.get('name',''))
 m=re.search('[ا-ي]',ar)
 if not m or not re.search('[a-zA-Z]',en):continue
 ar=ar[m.start():].strip()
 en=re.split('[ا-ي]',en)[0].strip()
 en=re.sub(r' Hote$',' Hotel',en)
 en=en.replace('Hotel Hotel','Hotel').replace(' ajyad',' Ajyad')
 ar={'w187620553':'فندق مكة جراند','w457537790':'مسجد حمدة آل ثاني'}.get(id,ar)
 if len(en)<3 or len(ar)<3: continue
 if any(p['en'].lower().strip()==en.strip().lower() and hypot((p['lon']-x)*103650,(p['lat']-y)*110720)<30 for p in poi):continue
 add(id,'hotel' if hotel else 'prayer',en,ar)
print('poi',Counter(p['kind'] for p in poi),poi[:4])
compact('region',poi)
existingWays={f['id'] for f in json.load(open('features.json'))}
labels={p['id']:p for p in poi}
roads=[]
def simplify(points,tol):
 if len(points)<3:return points
 ax,ay=points[0];bx,by=points[-1]
 dx=(bx-ax)*103650;dy=(by-ay)*110720
 u=max(dx*dx+dy*dy,.0001)
 def distance(p):
  vx=(p[0]-ax)*103650;vy=(p[1]-ay)*110720
  f=max(0,min(1,(vx*dx+vy*dy)/u))
  return hypot(vx-dx*f,vy-dy*f)
 dist,i=max((distance(p),i) for i,p in enumerate(points))
 if dist<=tol:return [points[0],points[-1]]
 return simplify(points[:i+1],tol)[:-1]+simplify(points[i:],tol)
for id,(c,t) in ways.items():
 if id in existingWays or len(c)<2:continue
 road=t.get('highway')
 bld=t.get('building')
 if not (bld or road or id in labels):continue
 if not any(inside(*p) for p in c):continue
 dx,dy=coords(c)
 important=39.819<dx<39.834 and 21.406<dy<21.432 or 39.797<dx<39.806 and 21.465<dy<21.471
 if not bld and road:
  if road in ['construction','path','track','road']:continue
  if not important and road in ['footway','pedestrian','service','steps','living_street']:continue
 elif c[0]!=c[-1]:continue
 keys='name name:en name:ar building amenity highway bridge tunnel layer height'.split()
 tags={k:t[k] for k in keys if k in t}
 if id in labels:
  tags['name']=tags['name:ar']=labels[id]['ar']
  tags['name:en']=labels[id]['en']
 elif bld:tags={k:v for k,v in tags.items() if not k.startswith('name')}
 tol=.25 if important else (1.25 if bld else 1.5)
 pts=[[round(x,6),round(y,6)] for x,y in simplify(c,tol)]
 if len(pts)<(4 if bld else 2):continue
 roads.append(dict(id=id,points=pts,tags=tags))
compact('roads',roads)
print('roads',len(roads),Counter(t['tags'].get('highway') for t in roads))

assert not existingWays.intersection(f['id'] for f in roads)
assert len(set(p['id'] for p in poi))==len(poi)
assert all(re.search('[A-Za-z]',p['en']) and re.search('[ا-ي]',p['ar']) for p in poi)
assert not set(p['id'] for p in json.load(open('pois.json'))).intersection(p['id'] for p in poi)
meta={
 'attribution':'© OpenStreetMap contributors',
 'copyright':'https://www.openstreetmap.org/copyright',
 'license':'ODbL 1.0',
 'licenseUrl':'https://opendatacommons.org/licenses/odbl/1-0/',
 'retrievedUtc':datetime.now(timezone.utc).date().isoformat(),
 'extracts':requests,
 'bbox':[39.79,21.4,39.84,21.48],
 'crs':'WGS84, longitude and latitude',
 'pois':len(poi),
 'counts':Counter(p['kind'] for p in poi),
 'ways':len(roads),
 'methods':[
  'Selected OSM tourism, worship and landmark records. Display names are normalized or translated. Hotel records are community reports and can be outdated.',
  'Point features use mapped coordinates. Polygon labels use an interior point on the middle horizontal scanline. Labels do not identify an entrance.',
  'Street and building data supplement features.json. Existing way IDs are excluded. Douglas-Peucker simplification tolerances range from 0.25 to 1.5 metres.',
  'The regional roads provide map context only. The pedestrian routing graph does not include this extension.'
 ]
}
Path('region-source.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
