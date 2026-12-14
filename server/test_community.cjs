'use strict';
// Real gathered materials, transaction boundaries, and authenticated transport.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs'),{init:townInit}=require('./settlement.cjs'),{init:socialInit}=require('./social.cjs');
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skelly-community-')),dbPath=path.join(dir,'town.db');let db,z,now=0,checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const ok=x=>{assert.ok(x);checks++};try{
 db=new DatabaseSync(dbPath);db.exec('PRAGMA foreign_keys=ON');const tokens=provision(db),town=townInit(db,()=>now),social=socialInit(db,town,{mono:()=>now,wall:()=>1000000});
 function t(id,op,params={}){now+=50;const r=town.command(id,{sequence:town.view(id).sequence+1,op,...params});eq(r.status,200);return r;}
 function s(id,op){now+=250;const r=social.command(id,{sequence:social.view(id).sequence+1,op});eq(r.status,200);return r;}
 function go(id,x,z){for(let i=0;i<800;i++){const v=town.view(id).town,dx=x-v.x,dz=z-v.z;if(Math.hypot(dx,dz)<.12)return;t(id,'step',{dx:Math.abs(dx)>.06?Math.sign(dx):0,dz:Math.abs(dz)>.06?Math.sign(dz):0});}throw Error('blocked '+x+','+z);}
 eq(s(0,'contribute').applied,false);ok(s(0,'invite').applied);ok(s(1,'accept').applied);eq(s(0,'contribute').applied,false);
 for(const id of [0,1]){go(id,11,9.7);ok(t(id,'interact').applied);go(id,3,9);ok(t(id,'interact').applied);go(id,11,9.7);go(id,20,9);ok(t(id,'interact').applied);go(id,11,9.7);go(id,14,13);ok(t(id,'interact').applied);eq(town.view(id).town.items,{timber:2,stone:2,echo:2,marks:0,frame:0,core:0});eq(s(id,'contribute').applied,false);go(id,11,9.7);ok(s(id,'contribute').applied);eq(town.view(id).town.items,{timber:0,stone:0,echo:1,marks:0,frame:0,core:0});eq(s(id,'contribute').applied,false);eq(social.view(id).sharedProject.complete,id===1);}
 eq(social.view(0).sharedProject.contributors,[0,1]);eq(social.view(1).sharedProject.complete,true);ok(s(0,'leave').applied);eq(social.view(1).sharedProject.complete,true);
 const seq=social.view(0).sequence;eq(social.command(0,{sequence:seq,op:'contribute'}).status,409);eq(social.command(0,{sequence:seq+1,op:'contribute',cost:{}}).status,400);assert.throws(()=>town.contributeWaystone(0),/transaction/);checks++;
 db.close();db=null;
 z=await start({dbPath,wasmPath:process.argv[2],previewPath:process.argv[3],tickMs:35,realTime:false});const base='http://127.0.0.1:'+z.port;
 const page=await fetch(base+'/play');eq(page.status,200);ok(page.headers.get('content-security-policy').includes("frame-ancestors 'none'"));eq(await page.text(),fs.readFileSync(process.argv[3],'utf8'));eq((await fetch(base+'/play',{headers:{Origin:'https://example.org'}})).status,403);eq((await fetch(base+'/social')).status,401);
 for(const id of [0,1]){const auth={Authorization:'Bearer '+tokens[id]};const a=await fetch(base+'/social',{headers:auth});eq(a.status,200);const v=await a.json();eq(v.self,id);eq(v.sharedProject.complete,true);eq(v.sharedProject.contributors,[0,1]);const r=await fetch(base+'/settlement',{headers:auth});const q=await r.json();eq(q.self,id);eq(q.town.items.echo,1);eq(q.town.items.stone,0);eq(q.town.items.timber,0);}
 console.log(`${checks} community checks passed: real gathering, consent, location, transactional debit, shared completion, replay rejection, restart, protected play route and identity.`);
 }finally{if(z)await z.close();if(db)db.close();fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
