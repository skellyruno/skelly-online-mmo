"""Exercise the actual save/download, new-page restore, invalid import and house loop."""
import pathlib,sys,tempfile,json
from playwright.sync_api import sync_playwright
pagefile=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);errors=[]
    def open_town():
        p=browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True);p.on('pageerror',lambda e:errors.append(str(e)));p.set_content(pagefile.read_text(encoding='utf-8'));p.wait_for_function('window.playtest && document.querySelector("#world").dataset.renderer',timeout=20000);p.locator('#townButton').click();p.wait_for_function('document.body.classList.contains("town")');return p
    page=open_town();page.locator('#cinematic').click();page.wait_for_timeout(600);page.screenshot(path=str(out/'Skelly_R16_Cinematic_Town.jpg'),quality=94)
    page.evaluate('''()=>{window.travel=(x,z)=>{for(let i=0;i<900;i++){let s=playtest.townState(),dx=x-s.x,dz=z-s.z;if(Math.hypot(dx,dz)<.12)return;playtest.townStep([Math.abs(dx)>.06?Math.sign(dx):0,Math.abs(dz)>.06?Math.sign(dz):0,0,0,0]);}throw Error('blocked '+x+','+z)}}''')
    def go(x,z):page.evaluate('([x,z])=>travel(x,z)',[x,z])
    def click(text):page.locator('#townCommands button').filter(has_text=text).click()
    def wait(n):page.evaluate('n=>{for(let i=0;i<n;i++)playtest.townStep([0,0,0,0,0])}',n)
    go(11,9.7);click('Talk');go(3,9);click('Gather Timber');wait(100);click('Gather Timber');wait(100);click('Gather Timber');go(11,9.7);go(20,9);click('Gather Stone');wait(100);click('Gather Stone');wait(100);click('Gather Stone');go(11,9.7);go(14,13);click('Gather Echo shards');go(14,9);go(17,8.7);click('Beacon frame');click('Resonant core');wait(150);click('Collect Beacon frame');click('Collect Resonant core');go(10,8);go(10,6.7);go(11,6.7);click('Restore beacon');go(10,6.7);go(10,13.2);go(4,13.2);click('Restore workshop');assert page.evaluate('playtest.townState().house');page.wait_for_timeout(600);page.screenshot(path=str(out/'Skelly_R16_Workshop.jpg'),quality=94)
    path=pathlib.Path(tmp)/'save.json'
    with page.expect_download(timeout=10000) as info:page.locator('#saveTown').click()
    info.value.save_as(path);saved=json.loads(path.read_text());assert saved['house'] and saved['lit'] and saved['skills']['smithing']==10
    fresh=open_town();fresh.locator('#townSaveFile').set_input_files(path);fresh.wait_for_function('playtest.townState().house');s=fresh.evaluate('playtest.townState()');assert s['skills']==saved['skills'] and s['items']==saved['items'] and s['ticks']==saved['ticks']
    bad=pathlib.Path(tmp)/'bad.json';saved['items']['stone']=999;bad.write_text(json.dumps(saved));fresh.locator('#townSaveFile').set_input_files(bad);fresh.wait_for_function('document.querySelector("#townStatus").textContent.startsWith("Invalid checkpoint")');assert fresh.evaluate('playtest.townState()')==s
    fresh.set_viewport_size({'width':390,'height':844});fresh.wait_for_timeout(600);assert fresh.evaluate('document.documentElement.scrollWidth<=innerWidth');fresh.screenshot(path=str(out/'Skelly_R16_Mobile.jpg'),quality=94)
    assert not errors,errors;print('Actual browser: workshop completion, checkpoint download, fresh-page restore, invalid import atomicity and mobile width passed.');browser.close()
