'use strict';
// Browser qualification of the actual renderer; fixtures are real region maps and
// authoritative event-shaped snapshots, not fabricated gameplay screenshots.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn,execFileSync}=require('node:child_process');
const {REGIONS,tiles}=require('../server/city_regions.cjs');
const dir=fs.mkdtempSync(path.join('/mnt/data','skell-capture-')),out=path.resolve(process.argv[2]||'build/cinematic-captures');fs.mkdirSync(out,{recursive:true});
let chrome,chromeLog='';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const geometry=path.join(dir,'geometry');execFileSync('python3',['-c','import sys; from pathlib import Path; sys.path.insert(0,"scripts"); from generate_geometry import generate; generate(Path(sys.argv[1]))',geometry]);
 const models={};for(const name of fs.readdirSync(geometry).filter(n=>n.endsWith('.obj'))){const v=[],f=[];for(const l of fs.readFileSync(path.join(geometry,name),'utf8').split('\n')){if(l.startsWith('v '))v.push(l.slice(2).trim().split(/\s+/).map(Number));if(l.startsWith('f '))f.push(l.slice(2).trim().split(/\s+/).map(x=>Number(x)-1));}models[name.slice(0,-4)]={v,f};}
 const source=fs.readFileSync('web/asset_renderer.js','utf8')+'\n'+fs.readFileSync('web/world3d.js','utf8');
 const districts=Object.fromEntries(Object.entries(REGIONS).map(([k,r])=>[k,{...r,tiles:tiles(r)}]));
 fs.writeFileSync(path.join(dir,'index.html'),'<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#111;overflow:hidden}canvas{width:100vw;height:100vh;display:block}</style><canvas id="scene"></canvas><script src="http://127.0.0.1:8767/'+path.relative('/mnt/data',path.resolve(process.argv[3]))+'"></script><script>'+source+'\nconst models='+JSON.stringify(models)+',regions='+JSON.stringify(districts)+';let renderer;window.cue=()=>renderer.animate(7,.85);window.scene=(key,art,soft)=>{renderer?.dispose();const old=document.getElementById("scene"),c=old.cloneNode(false);for(const k of Object.keys(c.dataset))delete c.dataset[k];old.replaceWith(c);renderer=createWorld3D(c,models,{},soft);const base={expedition:true,mask:7,target:-1,guards:[],markers:[],peers:[],x:6,z:7.3,ex:6,ez:2.5,enemyHp:0,worldClock:{minute:1320,phase:"night",weather:"clear"}};if(key==="ritual"){renderer.setView("cinematic");renderer.update({...base,chapter:9,width:13,height:11,tiles:Array(143).fill(1),ritual:{stage:0,enemy:{hp:120},players:[{id:0,hp:120,robe:"verdant",familiar:"bone-moth",familiarRank:5},{id:1,hp:110,robe:"crimson"}],events:[{type:"attack",actor:0,artId:art,amount:50}]}});renderer.animate(7,.75);}else{const r=regions[key];renderer.setView("follow");renderer.update({...base,...r,district:key,interior:true,town:true,resonant:true,buildings:[],x:key==="hall"?9: r.spawn[0],z:key==="hall"?8:r.spawn[1],sites:r.sites,site:"",lit:false});}return true;};</script>');
 const pages=await (await fetch('http://127.0.0.1:9225/json/list')).json();const page=pages.find(p=>p.type==='page');assert(page,'capture page');
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let seq=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 await call('Runtime.enable');await call('Page.enable');await call('Page.navigate',{url:'about:blank'});await delay(300);
 const evalJs=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true});assert(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value;};
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');const start=html.indexOf('<script>'+source),end=html.lastIndexOf('</script>');
 await evalJs(`document.body.innerHTML='<canvas id="scene" style="width:100vw;height:100vh;display:block"></canvas>';document.body.style.margin='0';document.body.style.overflow='hidden';document.body.style.background='#111';true`);
 await evalJs('globalThis.SKELL_CANDIDATES={models:{},audio:{}};true');
 const packText=fs.readFileSync(process.argv[3],'utf8'),pack=JSON.parse(packText.slice(packText.indexOf('=')+1,packText.lastIndexOf(';')));
 const sendModel=async key=>{if(pack.models[key])await evalJs('SKELL_CANDIDATES.models['+JSON.stringify(key)+']='+JSON.stringify(pack.models[key])+';true');};
 await evalJs(html.slice(start+8,end));
 const shots=[];
 for(const [name,region,art,width,height,soft] of [
 ['hall','hall',null,1200,760,false],['archive','archive',null,1200,760,false],['catacombs','crypt',null,1200,760,false],
 ...['grave-host','sun-crown','void-serpent','storm-phoenix','iron-colossus','mirror-wraith','choir-of-echoes'].map(a=>[a,'ritual',a,1200,760,false]),
 ['narrow-ritual','ritual','storm-phoenix',440,700,false]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  const keys=region==='hall'?['returned-ash','returned-ash-low','bone-archivist','dawn-custodian','veiled-oracle','ember-warden','iron-pilgrim','mirror-sage','silent-conductor','gothic_fluted_pillar','gothic_wall_lancet']:region==='archive'?['returned-ash','archive_bookshelf']:region==='crypt'?['returned-ash','catacomb_sarcophagus']:['returned-verdant','returned-crimson','hollow-initiate','bone-moth_rank5',art];for(const key of keys)await sendModel(key);
  assert(await evalJs('scene('+JSON.stringify(region)+','+JSON.stringify(art)+','+soft+')'));
  let info;for(let i=0;i<180;i++){if(art)await evalJs('cue()');await delay(100);info=await evalJs('({...document.getElementById("scene").dataset})');if(+info.triangles>0&&info.renderer===(soft?'software':'webgl')&&+info.skinnedActors>0&&(art?[art,'returned-crimson','returned-verdant','hollow-initiate','bone-moth_rank5'].every(k=>info.assetIds?.split(',').includes(k)):region==='hall'?['returned-ash','bone-archivist','dawn-custodian','veiled-oracle','ember-warden','iron-pilgrim','mirror-sage','silent-conductor','gothic_fluted_pillar','gothic_wall_lancet'].every(k=>info.assetIds?.split(',').includes(k)):info.assetIds?.includes('returned-ash')&&info.assetIds?.includes(region==='archive'?'archive_bookshelf':'catacomb_sarcophagus'))&&!info.assetError)break;await delay(25);}
  assert(+info.skinnedActors>0,name+' missing skinning '+JSON.stringify(info));assert(!info.assetError,info.assetError);if(art)assert([art,'returned-crimson','returned-verdant','hollow-initiate','bone-moth_rank5'].every(k=>info.assetIds.split(',').includes(k)),JSON.stringify(info));assert(+info.triangles>0,name+' missing geometry');assert.equal(info.renderer,soft?'software':'webgl',name+' renderer');if(art)assert.equal(info.cinematicArt,art,name+' cue');
  const png=await call('Page.captureScreenshot',{format:'png',fromSurface:true});const bytes=Buffer.from(png.data,'base64');assert(bytes.length>2000,name+' empty capture');fs.writeFileSync(path.join(out,name+'.png'),bytes);shots.push({name,width,height,...info,bytes:bytes.length});console.log(name,info.assetIds,info.assetTriangles);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(shots,null,2));
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(shots,null,2));ws.close();console.log(shots.length+' actual renderer scene captures');
})().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'chrome.log'),chromeLog);process.exitCode=1;}).finally(()=>{chrome?.kill();setTimeout(()=>{try{fs.rmSync(dir,{recursive:true,force:true});}catch{}},1000);});
