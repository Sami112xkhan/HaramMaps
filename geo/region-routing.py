"""Export pedestrian topology from OSM API XML extracts in the supplied directory.
Usage: python geo/region-routing.py /path/to/extracts
Only explicit pedestrian ways are included; original node IDs join junctions.
"""
from pathlib import Path
from xml.etree import ElementTree as ET
import json, hashlib, sys
from datetime import datetime, timezone

directory=Path(sys.argv[1])
names=['tanim.raw','north.raw','west.raw','ajyad.raw','east.raw']
nodes,ways={},{}
hashes={}
for name in names:
 path=directory/name
 hashes[name]=hashlib.sha256(path.read_bytes()).hexdigest()
 root=ET.parse(path).getroot()
 for e in root:
  if e.tag not in ('node','way'):continue
  tags={t.get('k'):t.get('v') for t in e.findall('tag')}
  ref=int(e.get('id'))
  if e.tag=='node':nodes[ref]=([float(e.get('lon')),float(e.get('lat'))],tags)
  else:ways[ref]=([int(n.get('ref')) for n in e.findall('nd')],tags)
core=json.loads(Path('geo/topology.json').read_text())
existing=set(core['links'])
out=[]
for ref,(ids,t) in ways.items():
 if 'w'+str(ref) in existing:continue
 if t.get('highway') not in ('footway','path','pedestrian','steps'):continue
 if any(k in t for k in ('construction','conveying')) or t.get('area')=='yes':continue
 if t.get('foot') in ('no','private') or t.get('access') in ('no','private','customers','destination'):continue
 if len(ids)<2 or any(i not in nodes for i in ids):continue
 if not any(39.79<=nodes[i][0][0]<=39.84 and 21.40<=nodes[i][0][1]<=21.48 for i in ids):continue
 keep={k:v for k,v in t.items() if k in ('highway','level','incline','bridge','oneway','wheelchair')}
 levels={str(i):nodes[i][1]['level'] for i in ids if 'level' in nodes[i][1]}
 blocked=[i for i in ids if nodes[i][1].get('foot') in ('no','private') or nodes[i][1].get('access') in ('no','private','customers') or nodes[i][1].get('barrier') in ('wall','fence')]
 out.append(dict(id='w'+str(ref),refs=ids,points=[nodes[i][0] for i in ids],tags=keep,levels=levels,blocked=blocked))
dest=Path('geo/region-routing.json')
dest.write_text(json.dumps(out,separators=(',',':'))+'\n')
Path('geo/region-routing-source.json').write_text(json.dumps(dict(
 attribution='© OpenStreetMap contributors',license='ODbL 1.0',
 retrievedUtc=datetime.now(timezone.utc).date().isoformat(),
 source='See region-source.json for API bounds; refreshed extracts have the checksums below.',
 sha256=hashes,ways=len(out)),indent=2)+'\n')
print(len(out),'pedestrian ways')
