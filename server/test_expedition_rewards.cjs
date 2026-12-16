'use strict';
// Actual local HTTP endpoints and on-disk SQLite, with a controlled action
// snapshot fixture. The real C++ encounter is independently exercised by
// test_action_zone.py; this does not claim an end-to-end browser victory.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs');
const {ITEM,completed,configuration}=require('./expedition_rewards.cjs');
const actionTokens=['a'.repeat(43),'b'.repeat(43)];
let won=false,contribution=[true,false],unavailable=false;
function state(id){const s=Array(37).fill(0);s[0]=800;s[1]=Number(won);s[5]=2;s[14+10*id]=s[15+10*id]=Number(contribution[id]);s[30]=won?0:200;return {version:1,self:id,state:s};}
const action=http.createServer((req,res)=>{
 const id=actionTokens.indexOf((req.headers.authorization||'').slice(7));
 if(req.url!=='/state'||id<0||unavailable){res.writeHead(503);return res.end();}
 res.setHeader('Content-Type','application/json');res.end(JSON.stringify(state(id)));
});
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skell-trial-')),dbPath=path.join(dir,'world.db');
 let z,db,tokens;
 try{
  db=new DatabaseSync(dbPath);tokens=provision(db);db.close();db=null;
  await new Promise(r=>action.listen(0,'127.0.0.1',r));
  const config={port:action.address().port,tokens:actionTokens};
  assert.throws(()=>configuration({...config,tokens:[actionTokens[0],actionTokens[0]]}));
  assert.equal(completed(state(0),0),false);
  const open=()=>start({dbPath,wasmPath:process.argv[2],realTime:false,actionTrial:config});
  z=await open();
  async function call(id,route='/expedition',body,token=tokens[id]){
   const response=await fetch('http://127.0.0.1:'+z.port+route,{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   return [response.status,await response.json()];
  }
  const claim=id=>call(id,'/expedition',{action:'claim'});
  assert.equal((await call(0,'/expedition',undefined,'x'.repeat(43)))[0],401);
  const view=(await call(0))[1];assert.equal(view.enabled,true);assert.equal(view.owned,false);assert(!JSON.stringify(view).includes(actionTokens[0]));
  assert.equal((await call(0,'/expedition',{action:'claim',player:1}))[0],400);
  assert.equal((await claim(0))[0],409);
  won=true;assert.equal((await claim(1))[0],409);
  unavailable=true;assert.equal((await claim(0))[0],503);unavailable=false;
  const both=await Promise.all([claim(0),claim(0)]);
  assert.equal(both.filter(([status,v])=>status===200&&v.result==='awarded').length,1);
  assert.equal((await claim(0))[1].result,'already_owned');
  assert.equal((await call(1))[1].owned,false);
  const p=(await call(0,'/state'))[1].profile;
  assert.equal(p.equipment.trophy,ITEM);assert.deepEqual(p.expeditionRewards,[ITEM]);
  assert.equal((await call(1,'/state'))[1].profile.equipment.trophy,undefined);
  contribution[1]=true;assert.equal((await claim(1))[1].result,'awarded');
  await z.close();z=await open();assert.equal((await call(0))[1].owned,true);assert.equal((await claim(1))[1].result,'already_owned');
  await z.close();z=await start({dbPath,wasmPath:process.argv[2],realTime:false});
  assert.equal((await call(0))[1].enabled,false);assert.equal((await call(0))[1].owned,true);
  console.log('Expedition rewards: authenticated, contribution-gated, idempotent, persistent and isolated');
 }finally{if(z)await z.close();if(db)db.close();await new Promise(r=>action.close(r));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
