from playwright.sync_api import sync_playwright
from pathlib import Path
import json, time
import sys, os
html=Path(sys.argv[1]).read_text();trace=json.loads(Path(sys.argv[2]).read_text());out=Path(sys.argv[3]);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'],headless=True); pg=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=1); errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.set_content(html);pg.wait_for_function("document.querySelector('#world').dataset.renderer");pg.wait_for_timeout(250);
 if pg.locator('#world').get_attribute('data-renderer')=='software':pg.wait_for_function("document.querySelector('#world').dataset.staticProjectionCache==='true'")
 pg.screenshot(path=str(out/'R9_Overview.png'));print('triangles',pg.locator('#world').get_attribute('data-triangles'));pg.click('#follow');pg.wait_for_timeout(400);pg.screenshot(path=str(out/'R9_Follow.png'));pg.click('#wide');
 # held traversal with no combat waits, then restart via existing rules
 pg.evaluate('clearInterval(clockHandle);setTimed(true);submit(5);held.add(4);clockTick();clockTick();clearInputs()');assert pg.evaluate('s(1)')==3;pg.evaluate('engine.reset();setTimed(false);render()');
 # actual same button handlers, verify all state values in one evaluation to avoid screenshot delays
 result=pg.evaluate('trace=>{let count=0;for(const e of trace){document.querySelector(e.a===7?`[data-note="${e.n}"]`:`[data-a="${e.a}"]`).click();for(let i=0;i<20;i++){if(s(i)!==e.state[i])throw Error(`mismatch ${count} ${i}`);count++;}}return [count,s(16),s(5),s(6)];}',trace);print('full campaign',result);assert result==[2800,1,450,3];assert not errors,errors;b.close()
