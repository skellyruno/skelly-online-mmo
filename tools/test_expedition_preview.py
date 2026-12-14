"""Capture the real native-rule visual playtest; optional Playwright QA."""
import argparse,pathlib
from expedition_preview import Playtest, build_page
from playwright.sync_api import sync_playwright

def main():
    p=argparse.ArgumentParser();p.add_argument('library',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);p.add_argument('--chromium',default='/usr/bin/chromium');p.add_argument('--extended',action='store_true');a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    game=Playtest(a.library.resolve())
    checks=0
    def check(v,label):
        nonlocal checks
        checks+=1
        if not v:raise AssertionError(label)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=a.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
            page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            def call_native(path, values):
                if path=='/step':return game.step(values)
                if path=='/reset':game.reset()
                elif path!='/state':raise ValueError('route')
                return game.state()
            page.expose_function('nativePlaytest',call_native)
            page.set_content(build_page(game,'offline-test',manual=True).decode());page.wait_for_function('window.playtest && document.querySelector("#world").dataset.renderer',timeout=30000)
            check(page.locator('#world').get_attribute('data-renderer') in ('software','webgl'),'actual renderer')
            page.wait_for_timeout(450);page.screenshot(path=str(a.output/'R13_Sanctuary.png'),timeout=30000)
            # Real browser input action, followed by actual compiled rule responses.
            initial=page.evaluate('playtest.getState().state[6]');page.evaluate('async()=>playtest.step([1,0,0,0,0,0])');check(page.evaluate('playtest.getState().state[6]')==initial+16,'continuous move')
            page.evaluate('async()=>playtest.reset()');check(page.evaluate('playtest.getState().state[0]')==0,'reset actual simulation')
            # Execute deterministic complete route via the same presentation step functions as keyboard mode;
            # freeze only the clock while collecting screenshots, never fabricate state.
            result=page.evaluate('''async()=>{
              const p=playtest;let warnings=0,phases=new Set();const dist=(x,y,a,b)=>(x-a)**2+(y-b)**2;
              const run=async(in1)=>{let s=p.getState(),v=s.state,g=s.guards;let dodge=(v[34]===1||[0,10,20].some(i=>g[i+4]===2&&g[i+5]===1))&&!v[12];await p.step([in1[0],in1[1],1,Number(dodge),in1[2]||0,0]);s=p.getState();phases.add(s.state[32]);if([0,10,20].some(i=>s.guards[i+4]===2&&s.guards[i+5]===14))warnings++;};
              const travel=async(x,y)=>{for(let k=0;k<1800;k++){let v=p.getState().state,dx=x*200-v[6],dy=y*200-v[7];if(dx*dx+dy*dy<=400)return;if(v[2])throw Error('defeat');await run([Math.abs(dx)<=12?0:Math.sign(dx),Math.abs(dy)<=12?0:Math.sign(dy)]);}throw Error('travel timeout');};
              await travel(7,11);await travel(7,8);return {warnings,phases:[...phases],state:p.getState()};
            }''')
            check(result['state']['state'][0]>0,'encounter traveled');page.wait_for_timeout(500);page.screenshot(path=str(a.output/'R13_Ashen_Court.png'),timeout=30000)
            page.evaluate('''async()=>{for(let k=0;k<25;k++){let s=playtest.getState();if(s.guards[4]===2)break;await playtest.step([0,-1,0,0,0,0]);}}''');page.wait_for_timeout(500);page.screenshot(path=str(a.output/'R13_Warden_Encounter.png'),timeout=30000)
            page.locator('#overview').click();page.wait_for_timeout(700);page.screenshot(path=str(a.output/'R13_Overview.png'),timeout=30000);check(page.locator('#overview').get_attribute('aria-pressed')=='true','camera toggle')
            if a.extended:
                page.locator('#follow').click();game.reset()
                # Exercise the exact same input API for the entire encounter. Synchronize the view
                # to real checkpoints and inspect the visual result in each unique chamber.
                def combat(x=0,y=0,interact=0):
                    s=game.state();v=s['state'];g=s['guards'];dodge=(v[34]==1 or any(g[i+4]==2 and g[i+5]==1 for i in (0,10,20))) and not v[12]
                    return game.step([x,y,1,int(dodge),interact,0])
                def travel(x,y):
                    for _ in range(1800):
                        v=game.state()['state'];dx=x*200-v[6];dy=y*200-v[7]
                        if dx*dx+dy*dy<=400:return
                        if v[2]:raise AssertionError('defeat')
                        combat(0 if abs(dx)<=12 else (1 if dx>0 else -1),0 if abs(dy)<=12 else (1 if dy>0 else -1))
                    raise AssertionError('travel timeout')
                def acquire(j):
                    travel(*game.layout()['markers'][j])
                    for _ in range(500):
                        if game.state()['state'][10]&(1<<j):return
                        combat(interact=1)
                    raise AssertionError('altar timeout')
                def capture(name):
                    page.evaluate('async()=>playtest.sync()');page.wait_for_timeout(700);page.screenshot(path=str(a.output/name),timeout=30000)
                travel(7,11);acquire(0);travel(7,11);travel(15,11);travel(15,14);capture('R13_Veil_Chapel.png');acquire(1)
                travel(15,11);travel(25,11);travel(25,8);capture('R13_Gilded_Archive.png');acquire(2)
                travel(25,11);travel(27,11);travel(27,17);capture('R13_Archive_Guardian.png')
                phases=set()
                for _ in range(1600):
                    v=game.state()['state'];phases.add(v[32])
                    if v[1] or v[2]:break
                    dx,dy=v[26]-v[6],v[27]-v[7];chase=dx*dx+dy*dy>400**2
                    combat((dx>0)-(dx<0) if chase else 0,(dy>0)-(dy<0) if chase else 0)
                check(game.state()['state'][1]==1 and phases=={1,2,3},'complete native expedition');capture('R13_Victory.png');check(page.locator('#message').inner_text()=='PASSAGE RESTORED','victory HUD')
            page.evaluate('async()=>playtest.reset()');page.set_viewport_size({'width':390,'height':844});check(page.evaluate('document.documentElement.scrollWidth<=innerWidth'),'mobile width')
            check(not errors,errors);print(f'{checks} browser checks passed; renderer={page.locator("#world").get_attribute("data-renderer")}')
            browser.close()
    finally:game.close()
if __name__=='__main__':main()
