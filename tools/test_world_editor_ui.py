"""Exercise actual World Foundry UI and downloaded draft."""
import json, pathlib, sys, os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'],headless=True)
    page=browser.new_page(viewport={'width':1280,'height':900},accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(pathlib.Path(sys.argv[1]).read_text());assert page.locator('#export').is_enabled()
    page.locator('[data-mode=wall]').click();page.locator('[data-x="1"][data-y="1"]').click();assert page.locator('#export').is_disabled()
    page.click('#undo');assert page.locator('#export').is_enabled()
    page.locator('#w').fill('15');page.locator('#h').fill('11');page.click('#resize');assert page.locator('.tile').count()==165
    page.locator('[data-mode=floor]').click();page.locator('[data-x="14"][data-y="10"]').click();assert page.locator('#export').is_disabled();page.click('#undo');assert page.locator('#export').is_enabled()
    with page.expect_download() as result: page.click('#export')
    data=json.loads(pathlib.Path(result.value.path()).read_text());assert data['width']==15 and data['height']==11 and data['draft']
    page.select_option('#region','1');assert page.locator('#export').is_enabled();page.select_option('#region','0');assert page.locator('.tile').count()==165;page.click('#reset');assert page.locator('.tile').count()==117
    if len(sys.argv)>2:
        page.evaluate("window.scrollTo(0,0)");page.screenshot(path=sys.argv[2])
    assert not errors,errors;print('World Foundry UI: paint, undo, resize, invalid export guard, downloaded draft and region switching passed');browser.close()
