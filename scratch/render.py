"""Generate offline projections from the same OSM model used by WebGL."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 quick='test' in sys.argv
 page=b.new_page(viewport={'width':1260 if quick else 2200,'height':880 if quick else 2200},reduced_motion='reduce')
 page.on('pageerror',lambda e:print(e))
 page.on('console',lambda e:print(e.text[:200]))
 page.goto('http://localhost:3000/scratch/render.html')
 page.wait_for_function('!!window.render')
 def render(name,args):
  page.evaluate('args=>window.render(...args)',args)
  return page.screenshot(type='jpeg',quality=88 if name!='kaaba' else 91)
 if quick:
  for name,args in [('scene',[344]),('kaaba',[56]),('roof',[360,0,1.57])]:
   Path(f'scratch/{name}.jpg').write_bytes(render(name,args))
 else:
  output={}
  for name,args in [('model',[720]),('top',[720,0,1.57079]),('kaaba',[112]),('wide',[2200])]:
   output[name]=render(name,args)
  for name,image in output.items():Path(f'public/{name}.jpg').write_bytes(image)
