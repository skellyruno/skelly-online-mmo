'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {DatabaseSync}=require('node:sqlite');const {start,provision}=require('./zone.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skelly-journal-')),wasmPath=process.argv[2];let checks=0,z;
 const bad=[null,{},[[0,1,0,0],[0,2,0,0]],[[1,1,0,0],[0,1,0,0]],[[2,1,0,0]],[[0,0,0,0]],[[0,2147483648,0,0]],[[0,1,11,0]],[[0,1,0,12]],[[0,1.2,0,0]],[[0,1,0]],[[0,1,0,0,0]],[[0,1,0,"0"]],[[],[],[]]];
 function check(x){assert.ok(x);++checks;}
 try{
  const dbPath=path.join(dir,'zone.db');let db=new DatabaseSync(dbPath);const keys=provision(db);db.close();
  for(const actions of bad){db=new DatabaseSync(dbPath);db.prepare('INSERT INTO ticks VALUES (?,?)').run(1,JSON.stringify(actions));db.close();await assert.rejects(start({dbPath,wasmPath}),/Invalid journal/);++checks;db=new DatabaseSync(dbPath);check(db.prepare('SELECT count(*) n FROM ticks').get().n===1);db.exec('DELETE FROM ticks');db.close();}
  z=await start({dbPath,wasmPath,tickMs:20,realTime:false});
  const status=new Promise((resolve,reject)=>{const req=http.request({host:'127.0.0.1',port:z.port,path:'/action',method:'POST',headers:{Authorization:'Bearer '+keys[0],'Content-Type':'application/json'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});req.on('error',reject);req.write('{"action":5,');setTimeout(()=>{const closing=z.close();check(z.close()===closing);req.end('"note":0,"sequence":1}');},60);});
  check(await status===503);await z.close();z=null;db=new DatabaseSync(dbPath);check(db.prepare('SELECT count(*) n FROM ticks').get().n===0);db.close();
  console.log(`${checks} journal and shutdown assertions passed`);
 }finally{if(z)await z.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
