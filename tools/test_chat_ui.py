"""Two authenticated graphical clients; actual HTTP with optional local test bridge."""
import argparse, json, pathlib, subprocess, tempfile, time, urllib.request, urllib.error, re
from playwright.sync_api import sync_playwright, Error as PWError
ROOT=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('page',type=pathlib.Path);p.add_argument('wasm',type=pathlib.Path);p.add_argument('captures',type=pathlib.Path);p.add_argument('--chromium',default='/usr/bin/chromium');p.add_argument('--day',action='store_true');p.add_argument('--bridge',action='store_true',help='Use manual playtest transport if loopback browser navigation is unavailable');a=p.parse_args();a.captures.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 db=pathlib.Path(tmp)/'world.db';tokens=json.loads(subprocess.check_output(['node',str(ROOT/'tools/prepare_community_playtest.cjs'),str(db),*(['day'] if a.day else [])],text=True))['tokens'];server=subprocess.Popen(['node','-e',"require('./server/zone.cjs').start({dbPath:process.argv[1],wasmPath:process.argv[2],previewPath:process.argv[3],realTime:false}).then(z=>console.log(z.port))",str(db),str(a.wasm.resolve()),str(a.page.resolve())],cwd=ROOT,stdout=subprocess.PIPE,text=True);browser=None
 try:
  base='http://127.0.0.1:'+server.stdout.readline().strip();assert base.rsplit(':',1)[1].isdigit();pagebytes=a.page.read_text(encoding='utf-8');
  def request(route,body,token):
   assert route in ('/settlement','/social')
   req=urllib.request.Request(base+route,data=None if body is None else json.dumps(body).encode(),headers={'Authorization':'Bearer '+token,**({'Content-Type':'application/json'} if body is not None else {})})
   try:
    with urllib.request.urlopen(req,timeout=6) as r:return {'status':r.status,'data':json.load(r)}
   except urllib.error.HTTPError as e:return {'status':e.code,'data':json.load(e)}
  browser=pw.chromium.launch(executable_path=a.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);pages=[];errors=[]
  for i in range(2):
   ctx=browser.new_context(viewport={'width':1180,'height':760});page=ctx.new_page();page.set_default_timeout(18000);page.on('pageerror',lambda e:errors.append(str(e)))
   if a.bridge:
    page.expose_function('nativeTownRequest',request);page.set_content(pagebytes.replace('const manual=false;','const manual=true;',1))
   else:page.goto(base+'/play',timeout=10000)
   page.wait_for_function('document.querySelector("#world").dataset.renderer && document.querySelector("#onlineTownButton") && Number(document.body.dataset.tick)>=0',timeout=30000);page.locator('#onlineTownButton').click();page.locator('#onlineToken').fill(tokens[i]);page.get_by_role('button',name='Connect',exact=True).click();page.wait_for_function('document.querySelector("#onlineStatus").dataset.connected==="true"',timeout=30000);pages.append(page)
  p0,p1=pages;p0.wait_for_function('document.querySelector("#world").dataset.remotePlayers==="1"',timeout=30000);p1.wait_for_function('document.querySelector("#world").dataset.remotePlayers==="1"',timeout=30000)
  # Actual chat controls backed by real authenticated HTTP, no simulated peers.
  for page in pages:page.locator('#townChatButton').click()
  p0.locator('#townChatInput').fill('Greetings from Lantern Square');p0.get_by_role('button',name='Send',exact=True).click();p1.locator('#townChatLog').get_by_text('Greetings from Lantern Square',exact=False).wait_for();p1.locator('#townChatInput').fill('Draft survives polling');p1.wait_for_timeout(1200);assert p1.locator('#townChatInput').input_value()=='Draft survives polling'
  p1.locator('#townChatInput').fill('Ready to restore the waystone?');p1.get_by_role('button',name='Send',exact=True).click();p0.locator('#townChatLog').get_by_text('Ready to restore the waystone?',exact=False).wait_for();p1.screenshot(path=str(a.captures/'R26_Chat.jpg'),quality=90);p1.set_viewport_size({'width':390,'height':844});p1.wait_for_timeout(300);assert p1.evaluate('document.documentElement.scrollWidth<=innerWidth');p1.screenshot(path=str(a.captures/'R26_Chat_Mobile.jpg'),quality=90);
  p0.locator('#townChatInput').fill('<img src=x onerror=alert(1)>');p0.get_by_role('button',name='Send',exact=True).click();p1.locator('#townChatLog').get_by_text('<img src=x onerror=alert(1)>',exact=False).wait_for();assert p1.locator('#townChatLog img').count()==0
  p1.get_by_role('button',name='Block other Returned',exact=True).click();p1.get_by_role('button',name='Unblock other Returned',exact=True).wait_for();assert 'Greetings from Lantern Square' not in p1.locator('#townChatLog').inner_text();assert '<img src=x' not in p1.locator('#townChatLog').inner_text();assert not errors,errors
  print('Two actual graphical clients: message delivery, stable draft, literal text rendering, mobile width, block passed; '+('manual HTTP bridge' if a.bridge else 'direct loopback'))
 finally:
  if browser:browser.close()
  server.terminate();server.wait(timeout=10)
