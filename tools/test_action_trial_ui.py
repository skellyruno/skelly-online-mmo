"""Two real browser clients and authenticated HTTP server; fixed steps for repeatable navigation."""
import argparse, json, pathlib, sys, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'server'))
from action_zone import Zone
p=argparse.ArgumentParser(description=__doc__);p.add_argument('library');p.add_argument('page',type=pathlib.Path);p.add_argument('captures',type=pathlib.Path);p.add_argument('--bridge',action='store_true');p.add_argument('--chromium',default='/usr/bin/chromium');a=p.parse_args();a.captures.mkdir(parents=True,exist_ok=True)
pagebytes=a.page.read_bytes();z=Zone(a.library,realtime=False,preview=pagebytes);base='http://127.0.0.1:'+str(z.port);n=0;errors=[]
def check(ok,label):
 global n;n+=1
 if not ok:raise AssertionError(label)
def request(route,body,token):
 assert route in ('/state','/layout','/input')
 req=urllib.request.Request(base+route,data=None if body is None else json.dumps(body).encode(),headers={'Authorization':'Bearer '+token,**({'Content-Type':'application/json'} if body is not None else {})})
 try:
  with urllib.request.urlopen(req,timeout=4) as r:return {'status':r.status,'data':json.load(r)}
 except urllib.error.HTTPError as e:return {'status':e.code,'data':json.load(e)}
def snapshot(i=0):return request('/state',None,z.tokens[i])['data']
def step(vs):
 for i,v in enumerate(vs):
  if not any(v):continue
  s=snapshot(i);assert s['accepted']==s['applied'];r=request('/input',{'sequence':s['accepted']+1,'input':v},z.tokens[i]);assert r['status']==200,r
 z.advance();return snapshot()['state']
zero=[0]*6
try:
 with urllib.request.urlopen(base+'/play',timeout=5) as r:
  check(r.read()==pagebytes,'served exact build');check("connect-src 'self'" in r.headers['Content-Security-Policy'],'same-origin CSP')
 check(request('/layout',None,'x'*43)['status']==401,'layout auth');m=request('/layout',None,z.tokens[0])['data'];check(m['width']==25 and m['height']==19 and len(m['tiles'])==475 and sum(m['tiles'])==379,'actual layout')
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=a.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);pages=[]
  try:
   for i in range(2):
    ctx=browser.new_context(viewport={'width':1180,'height':760});page=ctx.new_page();page.set_default_timeout(15000);page.on('pageerror',lambda e:errors.append(str(e)))
    if a.bridge:page.expose_function('nativeActionRequest',request);page.set_content(pagebytes.decode('utf-8'))
    else:page.goto(base+'/play',timeout=10000)
    page.locator('#token').fill(z.tokens[i]);page.locator('#connect').click();page.wait_for_function('document.querySelector("#login").hidden && document.querySelector("#world").dataset.remotePlayers==="1"',timeout=30000);check(page.locator('body').get_attribute('data-self')==str(i),'authenticated visible peer');pages.append(page)
   p0,p1=pages
   def ui_input(page,i,key,field=None):
    before=snapshot(i)['accepted'];page.bring_to_front();page.keyboard.press(key);page.wait_for_function(f'Number(document.body.dataset.accepted)>{before}',timeout=12000);z.advance();after=snapshot(i);check(after['applied']>before,'UI input applied '+key);page.wait_for_function(f'Number(document.body.dataset.applied)==={after["applied"]}',timeout=12000);return after['state']
   # Genuine held keyboard movement; release ends server movement.
   p0.bring_to_front();p0.keyboard.down('d');before=snapshot(0)['accepted'];p0.wait_for_function(f'Number(document.body.dataset.accepted)>{before}');p0.keyboard.up('d');z.advance();check(snapshot()['state'][6]==616,'first hero moved');z.advance();check(snapshot()['state'][6]==616,'no stuck input');p0.wait_for_function(f'Number(document.body.dataset.tick)>={snapshot()["state"][0]}')
   for _ in range(15):step([[1,0,0,0,0,0],[0,1,0,0,0,0]])
   p0.wait_for_function(f'Number(document.body.dataset.tick)>={snapshot()["state"][0]}');p0.wait_for_timeout(350);p0.screenshot(path=str(a.captures/'R28_Causeway.jpg'),quality=92)
   # Navigate through the actual level using ordinary authenticated commands, never changing server memory.
   # Both browser clients continue observing those same player identities.
   def travel(x,y):
    goal=(x*200,y*200)
    for _ in range(1500):
     s=snapshot()['state'];ps=[s[6:8],s[16:18]]
     if all((v[0]-goal[0])**2+(v[1]-goal[1])**2<=400 for v in ps):return
     def move(v):return [0 if abs(goal[0]-v[0])<=12 else (1 if goal[0]>v[0] else -1),0 if abs(goal[1]-v[1])<=12 else (1 if goal[1]>v[1] else -1),0,0,0,0]
     step([move(v) for v in ps])
    raise AssertionError('navigation')
   for x,y in [(5,9),(5,3)]:travel(x,y)
   # UI attunement for the first fragment on each client's visible scene.
   for i,page in enumerate(pages):
    s=snapshot(i);page.wait_for_function(f'Number(document.body.dataset.applied)==={s["applied"]}');s=ui_input(page,i,'e');check(s[10+10*i]&1,'UI fragment attuned')
   for x,y in [(5,15),(12,15),(18,15),(18,9),(18,7),(19,7),(19,3),(18,3)]:travel(x,y);step([[0,0,0,0,1,0]]*2)
   check(snapshot()['state'][10]==snapshot()['state'][20]==7,'all six fragments');travel(18,9)
   for _ in range(12):step([zero,[0,1,0,0,0,0]])
   for i,page in enumerate(pages):page.wait_for_function(f'Number(document.body.dataset.applied)==={snapshot(i)["applied"]}')
   # Both consenting UI inputs are accepted; advance each once; Waltz requires both.
   s=ui_input(p0,0,'r');check(s[3]==0 and s[13]>0,'one ready, not Waltz');s=ui_input(p1,1,'r');check(s[3]==1,'two UI inputs activate Waltz');p0.wait_for_function('document.body.dataset.waltzes==="1"');p0.wait_for_function('document.querySelector("#world").dataset.waltzEffect==="active"');p0.screenshot(path=str(a.captures/'R28_Waltz.jpg'),quality=92)
   # Strike via real keyboard control. Damage may already be applied by Waltz.
   hp=s[30];s=ui_input(p0,0,'f');check(s[30]<hp,'UI strike damages guardian');p0.locator('[data-camera=overview]').click();p0.screenshot(path=str(a.captures/'R28_Encounter.jpg'),quality=92)
   phases=set();warn=False
   for _ in range(1500):
    s=snapshot()['state'];phases.add(s[32]);warn|=s[34]>0
    if s[1] or s[2]:break
    def combat(k):
     h=s[k:k+10];dx=s[26]-h[0];dy=s[27]-h[1];walk=dx*dx+dy*dy>410**2
     return [((dx>0)-(dx<0)) if walk else 0,((dy>0)-(dy<0)) if walk else 0,1,int(s[34]==1 and not h[6]),0,0]
    step([combat(6),combat(16)])
   check(s[1] and s[15]==s[25]==1,'both trial rewards');check(phases=={1,2,3} and warn,'three phases and telegraph')
   for page in pages:page.wait_for_function('document.body.dataset.victory==="1"');check(page.locator('#result').inner_text()=='Guardian defeated','victory visible')
   p0.screenshot(path=str(a.captures/'R28_Victory.jpg'),quality=92);p1.set_viewport_size({'width':390,'height':844});p1.wait_for_timeout(350);check(p1.evaluate('document.documentElement.scrollWidth<=innerWidth'),'mobile width');check(p1.evaluate('document.querySelector(".stats").getBoundingClientRect().bottom<=document.querySelector(".actions").getBoundingClientRect().top'),'mobile HUD spacing');p1.screenshot(path=str(a.captures/'R28_Mobile.jpg'),quality=92);p1.locator('#disconnect').click();check(p1.locator('#login').is_visible() and p1.locator('#token').input_value()=='','disconnect clears token');check(not errors,errors)
   print(n,'graphical/transport assertions passed; actual UI movement, attune, Waltz, strike; complete HTTP-driven trial observed by both browsers;', 'manual HTTP bridge' if a.bridge else 'direct loopback',flush=True)
  finally:browser.close()
finally:z.close()
