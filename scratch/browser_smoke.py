"""Integrated browser smoke checks. Run with Playwright and the dev server."""
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--engine', choices=['chromium', 'webkit'], default='chromium')
parser.add_argument('--url', default='http://localhost:3000')
args = parser.parse_args()

with sync_playwright() as p:
    browser = getattr(p, args.engine).launch()
    context = browser.new_context(**p.devices['iPhone 13'],
        geolocation={'latitude': 21.4148493, 'longitude': 39.8282077, 'accuracy': 10},
        permissions=['geolocation'])
    page = context.new_page()
    # Playwright WebKit on macOS may time out even with a configured fix.
    # Exercise the app's watch lifecycle with a deterministic browser stub.
    if args.engine == 'webkit':
        page.add_init_script("""Object.defineProperty(navigator,'geolocation',{value:{
          watchPosition(success){
            setTimeout(()=>success({coords:{latitude:21.4148493,longitude:39.8282077,accuracy:10},timestamp:Date.now()}),20);
            return 1;
          }, clearWatch(){}
        }});""")
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.goto(args.url, wait_until='networkidle')

    def click(action):
        page.locator(f'[data-act="{action}"]:visible').first.click()

    click('ar')
    assert page.locator('html').get_attribute('dir') == 'rtl'
    click('en')
    click('night')
    click('floors')
    click('floor:1')
    assert page.locator('[data-act="3d"]').is_visible()
    click('reset')
    click('expand')
    page.locator('#search').fill('Al Shohada')
    page.locator('.results .row').first.wait_for()
    page.locator('.results .row').first.click()
    click('bookmark')
    click('route')
    click('startGps')
    page.locator('.routeInfo').wait_for()
    click('avoid')
    assert page.locator('.warning').is_visible()
    click('reset')
    click('locate')
    page.locator('.gpsBadge').wait_for()
    click('gpsInfo')
    click('stopGps')
    assert not errors, errors
    print(f'{args.engine} mobile smoke passed')
    browser.close()
