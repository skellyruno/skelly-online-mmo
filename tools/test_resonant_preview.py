"""Optional browser QA of the self-contained WASM expedition."""
import argparse,pathlib
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('manual',type=pathlib.Path);p.add_argument('live',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);p.add_argument('--chromium',default='/usr/bin/chromium');a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=a.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(a.manual.read_text(encoding='utf-8'));page.wait_for_function('window.playtest && document.querySelector("#world").dataset.renderer',timeout=20000)
    def capture(name):page.screenshot(path=str(a.output/('Skelly_R14_'+name+'.jpg')),quality=93,timeout=15000)
    assert page.locator('#art1').get_attribute('data-locked')=='true';page.wait_for_timeout(400);capture('Sanctuary')
    page.evaluate('''()=>{const p=playtest,S=()=>p.getState(),step=(x=0,y=0,strike=0,dodge=0,interact=0,note=0)=>p.step([x,y,strike,dodge,interact,0,note]);
    async function combat(x=0,y=0,i=0){let {state:v,guards:g}=S(),d=Number((v[34]===1||[0,10,20].some(k=>g[k+4]===2&&g[k+5]===1))&&!v[12]);await step(x,y,1,d,i);}
    async function travel(x,y,attack=true){for(let k=0;k<1800;k++){let v=S().state,dx=x*200-v[6],dy=y*200-v[7];if(dx*dx+dy*dy<=400)return;if(v[2])throw Error('defeat');await (attack?combat:step)(Math.abs(dx)<=12?0:Math.sign(dx),Math.abs(dy)<=12?0:Math.sign(dy));}throw Error('travel timeout');}
    async function art(seq){for(let n of seq)await step(0,0,0,0,0,n);}
    async function acquire(i){await travel(...[[7,5],[15,17],[25,5]][i]);for(let k=0;k<500;k++){if(S().state[10]&(1<<i))return;await combat(0,0,1);}throw Error('altar timeout');}
    async function cooldown(){for(let k=0;S().resonance[3]&&k<100;k++)await step();}
    window.qa={S,step,combat,travel,art,acquire,cooldown};}''')
    page.evaluate('async()=>{await qa.travel(7,11,false);await qa.travel(7,8,false);await qa.art([1,2,3]);}');assert page.evaluate('qa.S().resonance[5]')==1;assert page.locator('#artFeedback').inner_text()=='Echo released';page.wait_for_timeout(400);capture('Echo_Combat')
    page.evaluate('async()=>{await qa.acquire(0);await qa.cooldown();await qa.art([2,3,2]);}');assert page.evaluate('qa.S().resonance[5]')==2;assert page.locator('#art1').get_attribute('data-locked')=='false';page.wait_for_timeout(300);capture('Anchor_Ward')
    page.evaluate('async()=>{await qa.travel(7,11);await qa.travel(15,11);await qa.acquire(1);await qa.cooldown();await qa.art([3,1,4]);}');assert page.evaluate('qa.S().resonance[5]')==3;assert page.locator('#art2').get_attribute('data-locked')=='false';page.wait_for_timeout(350);capture('Veil_Chapel')
    page.evaluate('async()=>{await qa.travel(15,11);await qa.travel(25,11);await qa.acquire(2);await qa.travel(25,11);await qa.travel(27,11);await qa.travel(27,17);for(let k=0;k<1600;k++){let v=qa.S().state;if(v[1]||v[2])break;let dx=v[26]-v[6],dy=v[27]-v[7],chase=dx*dx+dy*dy>400**2;await qa.combat(chase?Math.sign(dx):0,chase?Math.sign(dy):0)}}');assert page.evaluate('qa.S().state[1]')==1;assert page.locator('#message').inner_text()=='PASSAGE RESTORED';page.wait_for_timeout(300);capture('Victory')
    page.evaluate('async()=>playtest.reset()');page.locator('#overview').click();page.wait_for_timeout(500);capture('Overview');assert page.locator('#overview').get_attribute('aria-pressed')=='true'
    page.set_viewport_size({'width':390,'height':844});page.locator('#follow').click();page.wait_for_timeout(500);capture('Mobile');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors
    print('Manual browser: complete expedition, 3 arts, HUD unlocks, reset, cameras and mobile width passed.',flush=True);page.close()
    page=b.new_page(viewport={'width':1280,'height':800});page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto(a.live.resolve().as_uri(),timeout=10000);print('File URL loaded',flush=True)
    except Exception as exc:
        print('File navigation unavailable; using exact file bytes:',str(exc)[:200],flush=True);page.close();page=b.new_page(viewport={'width':1280,'height':800});page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(a.live.read_text(encoding='utf-8'))
    page.wait_for_function('Number(document.body.dataset.tick)>0',timeout=20000)
    initial=int(page.locator('body').get_attribute('data-tick'));page.keyboard.press('1');page.keyboard.press('2');page.keyboard.press('3');page.wait_for_function('document.querySelector("#artFeedback").textContent==="No threat in range"',timeout=12000);assert int(page.locator('body').get_attribute('data-tick'))>initial
    page.locator('#sound').click();page.wait_for_function('document.querySelector("#sound").getAttribute("aria-pressed")==="true"',timeout=12000);page.locator('#sound').click();page.wait_for_function('document.querySelector("#sound").getAttribute("aria-pressed")==="false"',timeout=12000)
    assert not errors,errors;print('Live browser: timer, real key input, sound start and mute passed.',flush=True);b.close()
