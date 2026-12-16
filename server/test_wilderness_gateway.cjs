'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs');
const privateTokens=['a'.repeat(43),'b'.repeat(43)];
let tick=100,worldId='a'.repeat(32),wrong=false,unavailable=false;
const received=[];
function state(i){
 const s=Array(37).fill(0);s[0]=tick;s[5]=2;
 return {version:1,self:wrong?1-i:i,state:s,living:{continuous:true,worldId,tick,clears:i===0?1:0,xp:i===0?195:0,level:i===0?4:1,attackBonus:i===0?2:0,guardKills:i===0?[1,0,0]:[0,0,0],materials:i===0?[{name:'Warden Bone',quantity:1}]:[],discoveries:i===0?[{name:'Lantern Crossroads'}]:[],loot:i===0?[{name:'Hollowwood Seal'}]:[]}};
}
const action=http.createServer(async(req,res)=>{
 const i=privateTokens.indexOf((req.headers.authorization||'').slice(7));
 if(i<0||unavailable){res.writeHead(503);return res.end('{}');}
 let raw='';for await(const b of req)raw+=b;
 received.push({i,path:req.url,body:raw?JSON.parse(raw):null});
 res.setHeader('Content-Type','application/json');
 res.end(JSON.stringify(req.url==='/layout'?{width:43,height:33,tiles:Array(1419).fill(1)}:state(i)));
});
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skell-gateway-')),dbPath=path.join(dir,'town.db'),previewPath=path.join(dir,'play.html');
 let z,db;
 try{
  fs.writeFileSync(previewPath,'<!doctype html><title>Fixture</title>');
  db=new DatabaseSync(dbPath);const tokens=provision(db);db.close();db=null;
  await new Promise(r=>action.listen(0,'127.0.0.1',r));
  const config={port:action.address().port,tokens:privateTokens,bridge:true,previewPath};
  const open=()=>start({dbPath,wasmPath:process.argv[2],realTime:false,actionTrial:config,previewPath});
  z=await open();
  async function call(i,route,body,token=tokens[i]){
   const r=await fetch('http://127.0.0.1:'+z.port+route,{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   return [r.status,await r.json()];
  }
  assert.equal((await call(0,'/wilderness/state',undefined,'x'.repeat(43)))[0],401);
  assert.equal((await call(0,'/expedition'))[1].bridge,true);
  const page=await fetch('http://127.0.0.1:'+z.port+'/wilderness/play');assert.equal(page.status,200);assert(page.headers.get('content-security-policy').includes("frame-ancestors 'self'"));
  assert.equal((await call(0,'/wilderness/layout'))[0],200);
  assert.equal((await call(0,'/wilderness/input',{sequence:1,input:[1,0,0,0,0,0],player:1}))[0],400);
  assert.equal((await call(1,'/wilderness/input',{sequence:1,input:[1,0,0,0,0,0]}))[0],200);
  assert.equal(received.at(-1).i,1);
  assert.equal((await call(0,'/wilderness/sync'))[0],404);
  assert.equal((await call(0,'/wilderness/sync',{action:'sync',player:1}))[0],400);
  const a=(await call(0,'/wilderness/sync',{action:'sync'}))[1];assert.equal(a.progress.xp,195);assert.equal(a.progress.materials['Warden Bone'],1);
  assert.deepEqual((await call(0,'/wilderness/sync',{action:'sync'}))[1],a);
  assert.equal((await call(1,'/wilderness/sync',{action:'sync'}))[1].progress.xp,0);
  assert.equal((await call(0,'/state'))[1].profile.wilderness.xp,195);
  assert.equal((await call(0,'/expedition',{action:'claim'}))[1].owned,true);
  wrong=true;assert.equal((await call(0,'/wilderness/sync',{action:'sync'}))[0],503);wrong=false;
  tick=99;assert.equal((await call(0,'/wilderness/sync',{action:'sync'}))[0],503);tick=101;
  worldId='b'.repeat(32);assert.equal((await call(0,'/wilderness/sync',{action:'sync'}))[0],503);worldId='a'.repeat(32);
  unavailable=true;assert.equal((await call(0,'/wilderness/sync',{action:'sync'}))[0],503);unavailable=false;
  await z.close();z=await open();
  assert.equal((await call(0,'/expedition'))[1].progress.tick,100);
  assert.equal((await call(0,'/wilderness/sync',{action:'sync'}))[1].progress.tick,101);
  assert(!JSON.stringify((await call(0,'/expedition'))[1]).includes(privateTokens[0]));
  console.log('Wilderness gateway: account isolation, bounded input, idempotent durable sync, rollback/world rejection, local page policy');
 }finally{if(z)await z.close();if(db)db.close();await new Promise(r=>action.close(r));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
