"""Measure browser RAF intervals during a simulated map drag.

Run with Playwright installed and a local dev server on port 3000.
Use --engine webkit or chromium. Desktop emulation cannot measure iPhone GPU speed.
"""
import argparse
import asyncio
import json
from playwright.async_api import async_playwright


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--engine', choices=['webkit', 'chromium'], default='chromium')
    parser.add_argument('--url', default='http://localhost:3000')
    args = parser.parse_args()
    async with async_playwright() as p:
        browser = await getattr(p, args.engine).launch()
        context = await browser.new_context(**p.devices['iPhone 13'])
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        await page.goto(args.url, wait_until='networkidle')
        await page.wait_for_timeout(2000)
        result = await page.evaluate("""async () => {
          const canvas=document.querySelector('#map canvas');
          if(!canvas) throw Error('Map canvas unavailable');
          const rect=canvas.getBoundingClientRect();
          const x=rect.left+rect.width*.48, y=rect.top+rect.height*.38;
          const send=(type,px,py)=>canvas.dispatchEvent(new PointerEvent(type,{
            bubbles:true,cancelable:true,pointerId:88,pointerType:'touch',
            clientX:px,clientY:py,button:0,buttons:type==='pointerup'?0:1
          }));
          const intervals=[];
          let start,last;
          send('pointerdown',x,y);
          await new Promise(resolve=>{
            function tick(t){
              if(start===undefined) start=t;
              if(last!==undefined) intervals.push(t-last);
              last=t;
              const elapsed=t-start;
              if(elapsed>=3000){resolve();return}
              send('pointermove',x+Math.sin(elapsed/390)*rect.width*.20,y+Math.cos(elapsed/470)*35);
              requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
          });
          send('pointerup',x+Math.sin(3000/390)*rect.width*.20,y+Math.cos(3000/470)*35);
          const sorted=[...intervals].sort((a,b)=>a-b);
          const mean=intervals.reduce((a,b)=>a+b,0)/intervals.length;
          const scene=document.querySelector('#scene');
          const gl=scene.getContext('webgl2');
          const info=gl?.getExtension('WEBGL_debug_renderer_info');
          return {renderer:gl?(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'WebGL2'): 'Canvas fallback',
            frames:intervals.length,meanMs:+mean.toFixed(2),
            fps:+(1000/mean).toFixed(1),p95Ms:+sorted[Math.floor(sorted.length*.95)].toFixed(2),
            over25Ms:intervals.filter(x=>x>25).length};
        }""")
        print(json.dumps({'engine': args.engine, 'device': 'iPhone 13 emulation',
                          'raf': result, 'pageErrors': errors}, indent=2))
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
