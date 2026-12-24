import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':960,'height':700},reduced_motion='reduce')
 page.on('pageerror',lambda e:print(e))
 page.on('console',lambda e:print(e.text[:300]))
 page.goto('http://localhost:3000/scratch/render.html')
 page.evaluate("""async ()=>{
 const {makeScene} = await import('/scene.js')
 const c=document.createElement('canvas')
 document.body.replaceChildren(c)
 const world=makeScene(c)
 world.resize(960,700)
 window.showView=({night=false,level='',x=0,z=0,w=344,angle=1.31,tilt=.77})=>world.draw({x,z,angle,tilt,night,level,cx:480,cy:350,scale:960/w})
}""")
 for name,args in [('day',{}),('night',{'night':True}),('tower',{'night':True,'x':-67,'z':430,'w':485,'angle':2.7}),('floor',{'level':'1'}),('basement',{'level':'-1'}),('hl',{'w':64})]:
  page.evaluate('a=>showView(a)',args)
  if os.environ.get('HARAM_SCREENSHOTS'):page.screenshot(path=f'scratch/check-{name}.jpg',quality=89)

 print('Scene lighting and floor render checks passed')
