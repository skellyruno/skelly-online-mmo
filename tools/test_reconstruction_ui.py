"""Browser validation using checkpoints earned by settlement_expansion_tests.cjs."""
import argparse, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('manual',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);p.add_argument('--chromium',default='/usr/bin/chromium');a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    subprocess.run(['node',str(pathlib.Path(__file__).resolve().parents[1]/'tests/settlement_expansion_tests.cjs'),tmp],check=True)
    browser=pw.chromium.launch(executable_path=a.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);pg=browser.new_page(viewport={'width':1440,'height':900});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.set_content(a.manual.read_text(encoding='utf-8'));pg.wait_for_function('window.playtest && document.querySelector("#world").dataset.renderer',timeout=20000)
    pg.locator('#cinematic').click();pg.wait_for_timeout(600);pg.screenshot(path=str(a.output/'R21_Expedition.jpg'),quality=94)
    pg.locator('#townButton').click();pg.wait_for_function('document.body.classList.contains("town")');pg.wait_for_timeout(700);pg.screenshot(path=str(a.output/'R21_Town.jpg'),quality=94)
    pg.locator('.gothic-nav [data-journal-open="Skills"]').click();assert 'Awakening · Stage 1 / 9' in pg.locator('#journalContent').inner_text();pg.screenshot(path=str(a.output/'R21_Cultivation.jpg'),quality=94);pg.keyboard.press('Escape')
    for key,name in [('watchtower','Moonlit watchtower'),('spire','Resonance spire'),('hall','Sanctuary hall')]:
        pg.locator('#townSaveFile').set_input_files(str(pathlib.Path(tmp)/(key+'.json')));pg.wait_for_function(f'playtest.townState().target==="{key}" && !playtest.townState().projects.{key}')
        pg.locator('#townCommands button').filter(has_text='Restore '+name).click();pg.wait_for_function(f'playtest.townState().projects.{key}');pg.wait_for_timeout(450)
        pg.screenshot(path=str(a.output/('R21_'+key+'.jpg')),quality=94)
    assert 'All five projects restored' in pg.locator('#objective').inner_text();pg.locator('#overview').click();pg.wait_for_timeout(600);pg.screenshot(path=str(a.output/'R21_Rebuilt_Overview.jpg'),quality=94)
    pg.locator('.gothic-nav [data-journal-open="Quests"]').click();assert pg.locator('#journalContent').inner_text().count('Restored')>=5;pg.screenshot(path=str(a.output/'R21_Completed_Projects.jpg'),quality=94);pg.keyboard.press('Escape')
    pg.set_viewport_size({'width':390,'height':844});pg.locator('#follow').click();pg.wait_for_timeout(500);assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth');pg.screenshot(path=str(a.output/'R21_Mobile.jpg'),quality=94);assert not errors,errors
    browser.close();print('Actual browser: all three new build commands, completion journal, old skills view, cameras and mobile width passed.')
