"""Run the gesture module in a local browser fixture with no external dependencies."""
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={"width":390, "height":840},is_mobile=True,has_touch=True)
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.set_content('''<meta name=viewport content="width=device-width,initial-scale=1">
       <style>body{margin:0}#map{touch-action:none;margin-top:62px}button{position:absolute;left:80px;top:140px;width:50px;height:50px}</style>
       <div id=map><canvas width=390 height=778></canvas><div id=markers><button>Pin</button></div></div>''')
    page.add_script_tag(type='module', content=Path('gestures.js').read_text()+'''
    const camera={x:0,z:0,angle:0,zoom:1,tilt:.77}
    window.camera=camera
    window.clicks=0
    window.zooms=[]
    window.taps=[]
    window.tilts=[]
    document.querySelector("button").onclick=()=>window.clicks++
    installGestures({canvas:document.querySelector("canvas"),view:camera,target:camera,
      dimensions:()=>({cx:195,cy:380,scale:2*camera.zoom}),
      move:(patch)=>Object.assign(camera,patch),
      zoom:(factor,point)=>window.zooms.push(factor), onTilt:a=>window.tilts.push(a),
      onTap:(x,y)=>window.taps.push([x,y]),reduced:{matches:true}})
    ''')
    page.wait_for_function("!!window.camera")
    def get(key):
        return page.evaluate('window.'+key)
    page.touchscreen.tap(108,163)
    assert get('clicks')==1
    page.mouse.move(109,165)
    page.mouse.down()
    page.mouse.move(169,165,steps=4)
    page.mouse.up()
    assert get('clicks')==1 and get('camera.x')==-30
    page.mouse.dblclick(200,220)
    assert get('zooms')==[2]
    page.touchscreen.tap(179,204)
    page.touchscreen.tap(179,204)
    assert get('zooms')==[2,2]
    page.touchscreen.tap(190,202)
    page.wait_for_timeout(330)
    assert get('taps')==[[190,140]]
    page.mouse.move(210,237)
    page.mouse.wheel(0,-80)
    page.wait_for_function('window.zooms.length===3')
    assert get('zooms')[-1]>1
    page.mouse.move(220,310)
    page.mouse.down(button='right')
    page.mouse.move(310,356,steps=5)
    page.mouse.up(button='right')
    assert get('camera.angle')>0 and get('camera.tilt')>.77
    assert not errors,errors
    print("Browser gesture checks passed")
