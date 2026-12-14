'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ritual-http-')),file=path.join(dir,'town.db');let z,db;
 try{
  db=new DatabaseSync(file);const tokens=provision(db);db.close();db=null;
  z=await start({dbPath:file,wasmPath:process.argv[2],realTime:false});
  async function call(i,body,token=tokens[i]){
   const res=await fetch('http://127.0.0.1:'+z.port+'/ritual',{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   return [res.status,await res.json()];
  }
  assert.equal((await call(0,null,'x'.repeat(43)))[0],401);
  assert.equal((await call(0,{action:'create',sequence:1,path:'martial',player:1}))[0],400);
  assert.equal((await call(0,{action:'create',sequence:1,path:'martial'}))[0],200);
  assert.equal((await call(0,{action:'start',sequence:2,mode:'solo'}))[0],200);
  const r=(await call(0))[1].ritual.encounter;
  assert.equal((await call(1))[1].ritual.character,null);
  assert.equal((await call(0,{action:'cast',sequence:3,room:r.id,round:1,art:'pulse',target:-1}))[0],200);
  assert.equal((await call(0,{action:'cast',sequence:3,room:r.id,round:1,art:'pulse',target:-1}))[0],409);
  await z.close();z=await start({dbPath:file,wasmPath:process.argv[2],realTime:false});
  const after=(await call(0))[1].ritual;assert.equal(after.encounter.round,2);assert.equal(after.encounter.enemy.hp,86);assert.equal(after.character.seq,3);
  console.log('Ritual HTTP: authentication, account isolation, replay rejection and exact restart');
 }finally{if(z)await z.close();if(db)db.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
