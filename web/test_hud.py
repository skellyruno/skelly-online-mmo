"""Exercise actual HUD, timed mode, input and customization in Chromium."""
import json, os, pathlib, sys
from playwright.sync_api import sync_playwright
html=pathlib.Path(sys.argv[1]).read_text(); trace=json.loads(pathlib.Path(sys.argv[2]).read_text()); output=pathlib.Path(sys.argv[3]); output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'],headless=True)
    page=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=1); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html);page.wait_for_function("document.querySelector('#status').textContent.startsWith('Ready') && document.querySelector('#world').dataset.renderer")
    checks=0
    def check(v,msg):
        global checks
        assert v,msg; checks+=1
    def shot(name):
        page.wait_for_timeout(180);page.screenshot(path=str(output/name))
    for w,h in [(1440,900),(1280,720),(390,844)]:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(200)
        check(page.evaluate("document.querySelector('#world').clientWidth===innerWidth && document.querySelector('#world').clientHeight===innerHeight"),'world must fill screen')
        check(page.evaluate("document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight"),'no scrolling')
        check(page.evaluate("[...document.querySelectorAll('.hud button:not([hidden])')].filter(e=>e.getClientRects().length).every(e=>{let r=e.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})"),'controls in viewport')
        if w==390:shot('R8_Mobile_HUD.png')
    page.set_viewport_size({'width':1440,'height':900});shot('R8_Lantern_Woods_HUD.png')
    page.click('#appearance');page.locator('[data-style="1"]').click();check(page.locator('[data-style="1"]').get_attribute('aria-pressed')=='true','customization choice');page.click('#appearance');check(not page.locator('#custom').is_visible(),'customization closed')
    for e in trace:
        if page.evaluate('s(7)')==2:break
        page.evaluate('([a,n])=>document.querySelector(a===7?`[data-note="${n}"]`:`[data-a="${a}"]`).click()',[e['a'],e['n']])
    check(page.evaluate('s(7)===2'),'combat reached');check(page.locator('#boss').is_visible(),'boss overlay visible');shot('R8_Guardian_HUD.png')
    # test clock synchronously for deterministic checks, then actual scheduler
    page.evaluate('clearInterval(clockHandle);setTimed(true)');check(page.locator('#clock').get_attribute('aria-pressed')=='true','timed mode on')
    page.evaluate('submit(7,0);submit(7,4);submit(7,7);submit(8)');check(page.evaluate('queued.map(x=>x[0]).join() === "8,7,7,7"'),'dodge priority and ordered notes')
    page.evaluate('clockTick()');check(page.evaluate('queued.length===3'),'one command per tick')
    page.evaluate('clearInputs()');before=page.evaluate('[s(3),s(9),s(10),s(13),s(18)]');page.evaluate('clockHandle=setInterval(clockTick,400)');page.wait_for_timeout(1800);check(page.evaluate('[s(3),s(9),s(10),s(13),s(18)]')!=before,'autonomous simulation ticks');
    page.evaluate('setTimed(false)');check(page.evaluate('queued.length===0 && held.size===0'),'mode switch clears queue');check(not errors,str(errors));print(f'{checks} HUD/timed/customization checks passed');b.close()
