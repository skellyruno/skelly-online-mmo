"""Exercise the actual game UI using a checkpoint earned from empty inventory."""
import pathlib, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1];pagefile=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    save=pathlib.Path(tmp)/'earned.json';subprocess.run(['node',str(root/'tests/workshop_tests.cjs'),str(save)],check=True)
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);p=b.new_page(viewport={'width':1440,'height':900});errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_content(pagefile.read_text(encoding='utf-8'));p.wait_for_function('window.playtest && document.querySelector("#world").dataset.renderer',timeout=20000);p.locator('#townButton').click();p.locator('#townSaveFile').set_input_files(str(save));p.wait_for_function('playtest.townState().house && playtest.townState().target==="house"');p.locator('#townCommands button').filter(has_text='Enter workshop').click();p.wait_for_function('playtest.townState().interior');p.wait_for_timeout(500);p.screenshot(path=str(out/'R22_Workshop_Empty.jpg'),quality=94)
    p.evaluate('''()=>{window.travel=(x,z)=>{for(let i=0;i<900;i++){let s=playtest.townState(),dx=x-s.x,dz=z-s.z;if(Math.hypot(dx,dz)<.12)return;playtest.townStep([Math.abs(dx)>.06?Math.sign(dx):0,Math.abs(dz)>.06?Math.sign(dz):0,0,0,0]);}throw Error('blocked '+x+','+z)}}''')
    def go(x,z):p.evaluate('([x,z])=>travel(x,z)',[x,z])
    go(2,3);p.locator('#townCommands button').filter(has_text='Install lantern rack').click();go(2,4);go(6,4);go(6,3);p.locator('#townCommands button').filter(has_text='Install resonance shrine').click();assert p.evaluate('Object.values(playtest.townState().furnishings).every(Boolean)');go(6,4);go(4,6);p.locator('#overview').click();p.wait_for_timeout(600);p.screenshot(path=str(out/'R22_Workshop_Furnished.jpg'),quality=94)
    with p.expect_download() as dl:p.locator('#saveTown').click()
    file=pathlib.Path(tmp)/'interior.json';dl.value.save_as(str(file));assert file.stat().st_size>0
    go(4,7);p.locator('#townCommands button').filter(has_text='Return to Lantern Square').click();assert not p.evaluate('playtest.townState().interior');p.locator('#townSaveFile').set_input_files(str(file));p.wait_for_function('playtest.townState().interior && playtest.townState().furnishings.altar');p.set_viewport_size({'width':390,'height':844});p.locator('#follow').click();p.wait_for_timeout(600);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth');p.screenshot(path=str(out/'R22_Workshop_Mobile.jpg'),quality=94);assert not errors,errors;b.close()
    print('Browser workshop entry, both furniture purchases, save/download, exit, restore and mobile passed.')
