"""Exercise actual offline R15 town and return to unchanged expedition state."""
import pathlib,sys
from playwright.sync_api import sync_playwright
file=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);p=b.new_page(viewport={'width':1440,'height':900});errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.set_content(file.read_text(encoding='utf-8'));p.wait_for_function('window.playtest && document.querySelector("#world").dataset.renderer',timeout=20000)
 old=p.evaluate('playtest.getState()');p.locator('#townButton').click();p.wait_for_function('document.body.classList.contains("town")');p.wait_for_timeout(900);p.screenshot(path=str(out/'Skelly_R15_Town.jpg'),quality=93,timeout=20000)
 p.evaluate('''()=>{window.travel=(x,z)=>{for(let i=0;i<900;i++){let s=playtest.townState(),dx=x-s.x,dz=z-s.z;if(Math.hypot(dx,dz)<.12)return;playtest.townStep([Math.abs(dx)>.06?Math.sign(dx):0,Math.abs(dz)>.06?Math.sign(dz):0,0,0,0]);}throw Error('blocked '+x+','+z)}}''')
 def go(x,z):p.evaluate('([x,z])=>travel(x,z)',[x,z])
 def click(text):p.locator('#townCommands button').filter(has_text=text).click()
 go(11,9.7);click('Talk');assert p.evaluate('playtest.townState().quest');go(3,9);click('Gather Timber');assert p.evaluate('playtest.townState().items.timber')==2
 p.evaluate('()=>{for(let i=0;i<100;i++)playtest.townStep([0,0,0,0,0])}');click('Gather Timber');go(5,8.7);click('Sell timber');click('Buy stone');assert p.evaluate('playtest.townState().items.marks')==1;p.wait_for_timeout(500);p.screenshot(path=str(out/'Skelly_R15_Market.jpg'),quality=93,timeout=20000)
 go(11,9.7);go(20,9);click('Gather Stone');go(11,9.7);go(14,13);click('Gather Echo shards');go(14,9);go(17,8.7);click('Beacon frame');click('Resonant core');assert p.evaluate('playtest.townState().jobs.map(j=>j.status)')==['processing','queued'];p.wait_for_timeout(500);p.screenshot(path=str(out/'Skelly_R15_Forge.jpg'),quality=93,timeout=20000)
 p.evaluate('()=>{for(let i=0;i<150;i++)playtest.townStep([0,0,0,0,0])}');click('Collect Beacon frame');click('Collect Resonant core');go(10,8);go(10,6.7);go(11,6.7);click('Restore beacon');assert p.locator('body').get_attribute('data-beacon')=='true';p.wait_for_timeout(500);p.screenshot(path=str(out/'Skelly_R15_Beacon.jpg'),quality=93,timeout=20000)
 p.locator('#overview').click();p.wait_for_timeout(500);p.screenshot(path=str(out/'Skelly_R15_Overview.jpg'),quality=93,timeout=20000);p.set_viewport_size({'width':390,'height':844});p.locator('#follow').click();p.wait_for_timeout(500);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth');p.screenshot(path=str(out/'Skelly_R15_Mobile.jpg'),quality=93,timeout=20000)
 go(10,6.7);go(10,3);go(11,3);click('Enter expedition');assert p.evaluate('playtest.getState()')==old;assert not errors,errors;print('Town UI: travel, dialogue, gather, trade, queued craft, collect, restore, mobile, return; C++ expedition state unchanged.');b.close()
