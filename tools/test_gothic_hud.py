"""Actual browser test for the unified R19 presentation (optional supplied art)."""
import argparse,pathlib
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('public',type=pathlib.Path);p.add_argument('private',type=pathlib.Path,nargs='?');p.add_argument('--chromium',default='/usr/bin/chromium');a=p.parse_args()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=a.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);checks=0
    for path,private in [(a.public,False)]+([(a.private,True)] if a.private else []):
        page=browser.new_page(viewport={'width':1440,'height':900});errors=[];remote=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:remote.append(r.url) if r.url.startswith(('http:','https:')) else None)
        page.set_content(path.read_text(encoding='utf-8'));page.wait_for_function('Number(document.body.dataset.tick)>0 && document.querySelector("#world").dataset.renderer',timeout=30000)
        if private:page.wait_for_function('document.querySelector("#world").dataset.vista==="private-matte" && document.querySelector("#playerPortrait").naturalWidth>0')
        assert page.evaluate('document.body.classList.contains("has-art")')==private;checks+=1
        page.locator('.gothic-nav [data-journal-open="Map"]').click();assert page.locator('#journal').is_visible() and page.locator('#journalContent canvas').count()==1;checks+=1
        before=page.locator('body').get_attribute('data-tick');page.keyboard.press('w');page.keyboard.press('1');page.wait_for_timeout(200);assert before==page.locator('body').get_attribute('data-tick');checks+=1
        for name in ['Quests','Inventory','Skills','Rituals','Codex','Archive']:
            page.locator('[data-journal-tab="'+name+'"]').click();assert page.locator('#journalTitle').inner_text()==name.upper() and page.locator('#journalContent').inner_text().strip();checks+=1
        page.locator('[data-journal-tab="Rituals"]').click();assert 'Anchor Ward' in page.locator('#journalContent').inner_text() and 'Locked' in page.locator('#journalContent').inner_text();checks+=1
        page.keyboard.press('Escape');assert not page.locator('#journal').is_visible();page.wait_for_function('Number(document.body.dataset.tick)>'+before);checks+=1
        page.locator('#townButton').click();page.wait_for_function('document.body.classList.contains("town")');page.locator('.gothic-nav [data-journal-open="Inventory"]').click();assert 'Timber' in page.locator('#journalContent').inner_text();checks+=1
        page.locator('[data-journal-tab="Skills"]').click();assert 'Gathering' in page.locator('#journalContent').inner_text();checks+=1
        page.keyboard.press('Escape');page.evaluate('document.querySelector("#world").dispatchEvent(new Event("webglcontextlost",{cancelable:true}))');page.wait_for_function('document.querySelector("#world").dataset.renderer==="software"');assert page.evaluate('document.body.classList.contains("town")');checks+=1
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(300);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.locator('.journal-compact').click();assert page.locator('#journal').is_visible();checks+=1
        page.keyboard.press('Escape');assert not errors,errors;assert not remote,remote;checks+=1;page.close()
    browser.close();print(f'{checks} actual browser HUD, pause, fallback, private-art and offline checks passed.')
