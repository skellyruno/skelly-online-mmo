"""Authenticated R58 card UI checks; test-only database, no player data touched."""
import json,os,pathlib,subprocess,sys,tempfile,urllib.request,urllib.error
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
page_file,wasm,out=map(lambda x:pathlib.Path(x).resolve(),sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    db=pathlib.Path(tmp)/'test.db'
    # Test fixture seeded with a graduated elemental character, not a production save.
    seed="""const {DatabaseSync}=require('node:sqlite'),{provision}=require('./server/zone.cjs'),{init}=require('./server/ritual_combat.cjs');const db=new DatabaseSync(process.argv[1]);const tokens=provision(db);const r=init(db,{view:()=>({town:{target:'sealed-folio',interior:false}})});r.command(0,{sequence:1,action:'create',path:'elemental'});const p=r.view(0).character;p.stage=3;p.xp=250;p.academy={name:'Test Returned',robe:'verdant',lesson:2,graduated:true};p.deck=['storm-phoenix','pulse','mend','ward','ember','frost'];db.prepare('UPDATE ritual_characters_v1 SET data=? WHERE player=0').run(JSON.stringify(p));const v=r.command(0,{sequence:2,action:'start',mode:'solo'});if(v.status!==200)throw Error(JSON.stringify(v));db.close();console.log(JSON.stringify(tokens));"""
    tokens=json.loads(subprocess.check_output(['node','-e',seed,str(db)],cwd=root,text=True))
    server=subprocess.Popen(['node','-e',"require('./server/zone.cjs').start({dbPath:process.argv[1],wasmPath:process.argv[2],previewPath:process.argv[3],realTime:false}).then(z=>console.log(z.port))",str(db),str(wasm),str(page_file)],cwd=root,stdout=subprocess.PIPE,text=True)
    browser=None
    try:
        port=int(server.stdout.readline().strip());browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=False,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']);page=browser.new_page(viewport={'width':1200,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        # Existing supported test transport (tools/test_community_ui.py). Browser loopback navigation is unavailable in this VM.
        def request(route,body,token):
            assert route in ('/settlement','/social','/ritual','/realm','/expedition','/wilderness/economy')
            req=urllib.request.Request(f'http://127.0.0.1:{port}'+route,data=None if body is None else json.dumps(body).encode(),headers={'Authorization':'Bearer '+token,**({'Content-Type':'application/json'} if body is not None else {})})
            try:
                with urllib.request.urlopen(req,timeout=6) as r:return {'status':r.status,'data':json.load(r)}
            except urllib.error.HTTPError as e:return {'status':e.code,'data':json.load(e)}
        page.expose_function('nativeTownRequest',request);page.set_content(page_file.read_text().replace('const manual=false;','const manual=true;',1));page.wait_for_function('!!document.querySelector("#onlineTownButton")');page.locator('#onlineTownButton').click();page.locator('#onlineToken').fill(tokens[0]);page.get_by_role('button',name='Connect',exact=True).click();page.wait_for_function('document.querySelector("#onlineStatus").dataset.connected==="true"');page.locator('#onlineTownButton').click();card=page.get_by_role('button',name='Storm Phoenix, 3 resonance, attack 78',exact=True);card.wait_for(timeout=20000);assert card.is_disabled();assert card.locator('svg path').count()==2
        card.scroll_into_view_if_needed();page.screenshot(path=str(out/'spell-cards-desktop.png'));page.set_viewport_size({'width':430,'height':844});card.scroll_into_view_if_needed();page.screenshot(path=str(out/'spell-cards-narrow.png'));assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors;print('R58 authenticated card UI: illustrated signature, real disabled cost rule, desktop and narrow capture')
    finally:
        if browser:browser.close()
        server.terminate();server.wait(timeout=10)
