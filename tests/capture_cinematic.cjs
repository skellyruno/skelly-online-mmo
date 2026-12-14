'use strict';
// Browser qualification of the actual renderer; fixtures are real region maps and
// authoritative event-shaped snapshots, not fabricated gameplay screenshots.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn,execFileSync}=require('node:child_process');
const {REGIONS,tiles}=require('../server/city_regions.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skell-capture-')),out=path.resolve(process.argv[2]||'build/cinematic-captures');fs.mkdirSync(out,{recursive:true});
let chrome,chromeLog='';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const geometry=path.join(dir,'geometry');execFileSync('python3',['-c','import sys; from pathlib import Path; sys.path.insert(0,"scripts"); from generate_geometry import generate; generate(Path(sys.argv[1]))',geometry]);
 const models={};for(const name of fs.readdirSync(geometry).filter(n=>n.endsWith('.obj'))){const v=[],f=[];for(const l of fs.readFileSync(path.join(geometry,name),'utf8').split('\n')){if(l.startsWith('v '))v.push(l.slice(2).trim().split(/\s+/).map(Number));if(l.startsWith('f '))f.push(l.slice(2).trim().split(/\s+/).map(x=>Number(x)-1));}models[name.slice(0,-4)]={v,f};}
 const source=fs.readFileSync('web/world3d.js','utf8');
 const districts=Object.fromEntries(Object.entries(REGIONS).map(([k,r])=>[k,{...r,tiles:tiles(r)}]));
 fs.writeFileSync(path.join(dir,'index.html'),'<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#111;overflow:hidden}canvas{width:100vw;height:100vh;display:block}</style><canvas id="scene"></canvas><script>'+source+'\nconst models='+JSON.stringify(models)+',regions='+JSON.stringify(districts)+';let renderer;window.scene=(key,art,soft)=>{renderer?.dispose();const old=document.getElementById("scene"),c=old.cloneNode(false);for(const k of Object.keys(c.dataset))delete c.dataset[k];old.replaceWith(c);renderer=createWorld3D(c,models,{},soft);const base={expedition:true,mask:7,target:-1,guards:[],markers:[],peers:[],x:6,z:7.3,ex:6,ez:2.5,enemyHp:0,worldClock:{minute:1320,phase:"night",weather:"clear"}};if(key==="ritual"){renderer.setView("cinematic");renderer.update({...base,chapter:9,width:13,height:11,tiles:Array(143).fill(1),ritual:{enemy:{hp:120},players:[{id:0,hp:120,robe:"verdant"},{id:1,hp:110,robe:"crimson"}],events:[{type:"attack",actor:0,artId:art,amount:50}]}});renderer.animate(7,.75);}else{const r=regions[key];renderer.setView("follow");renderer.update({...base,...r,district:key,interior:true,town:true,resonant:true,buildings:[],x:key==="hall"?9: r.spawn[0],z:key==="hall"?8:r.spawn[1],sites:r.sites,site:"",lit:false});}return true;};</script>');
 chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+path.join(dir,'profile'),'file://'+path.join(dir,'index.html')],{stdio:['ignore','ignore','pipe']});chrome.stderr.on('data',b=>{chromeLog=(chromeLog+b.toString()).slice(-16000);});chrome.on('error',e=>{chromeLog+='\\n'+e.message;});
 let port;for(let i=0;i<300;i++){if(chrome.exitCode!==null)break;try{port=Number(fs.readFileSync(path.join(dir,'profile','DevToolsActivePort'),'utf8').split('\n')[0]);break;}catch{await delay(100);}}
 assert(port,'Chrome devtools port: '+chromeLog);const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();const page=pages.find(p=>p.type==='page'&&p.url.includes('index.html'));assert(page,'capture page');
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let seq=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 await call('Runtime.enable');await call('Page.enable');
 const evalJs=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true});assert(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value;};
 const shots=[];
 for(const [name,region,art,width,height,soft] of [
 ['hall','hall',null,1200,760,false],['archive','archive',null,1200,760,false],['catacombs','crypt',null,1200,760,false],
 ...['grave-host','sun-crown','void-serpent','storm-phoenix','iron-colossus','mirror-wraith','choir-of-echoes'].map(a=>[a,'ritual',a,1200,760,false]),
 ['narrow-ritual','ritual','storm-phoenix',440,700,false],['software-hall','hall',null,900,620,true]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  assert(await evalJs('scene('+JSON.stringify(region)+','+JSON.stringify(art)+','+soft+')'));
  let info;for(let i=0;i<100;i++){info=await evalJs('({...document.getElementById("scene").dataset})');if(+info.triangles>0&&info.renderer===(soft?'software':'webgl')&&(!art||info.cinematicArt===art))break;await delay(25);}
  assert(+info.triangles>0,name+' missing geometry');assert.equal(info.renderer,soft?'software':'webgl',name+' renderer');if(art)assert.equal(info.cinematicArt,art,name+' cue');
  if(name==='hall'){await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:600,y:380,deltaX:0,deltaY:120});await delay(100);assert(+await evalJs('document.getElementById("scene").dataset.cameraZoom')>1,'camera zoom');await call('Input.dispatchMouseEvent',{type:'mousePressed',x:600,y:380,button:'right',buttons:2,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:700,y:380,button:'right',buttons:2});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:700,y:380,button:'right',buttons:0,clickCount:1});await delay(100);assert(Math.abs(+await evalJs('document.getElementById("scene").dataset.cameraOrbit'))>.1,'camera orbit');}
  const png=await call('Page.captureScreenshot',{format:'png',fromSurface:true});const bytes=Buffer.from(png.data,'base64');assert(bytes.length>2000,name+' empty capture');fs.writeFileSync(path.join(out,name+'.png'),bytes);shots.push({name,width,height,...info,bytes:bytes.length});
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(shots,null,2));ws.close();console.log(shots.length+' actual renderer scene captures');
})().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'chrome.log'),chromeLog);process.exitCode=1;}).finally(()=>{chrome?.kill();setTimeout(()=>{try{fs.rmSync(dir,{recursive:true,force:true});}catch{}},1000);});
