'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs'),{init}=require('./settlement.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skelly-town-')),dbPath=path.join(dir,'town.db');let db,z,checks=0,now=0,seq=0;
 const ok=x=>{assert.ok(x);checks++},eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 try{
 db=new DatabaseSync(dbPath);db.exec('PRAGMA foreign_keys=ON');const keys=provision(db);let svc=init(db,()=>now);
 function call(op,params={},id=0){now+=50;const sequence=id===0?seq+1:svc.view(id).sequence+1;const r=svc.command(id,{sequence,op,...params});eq(r.status,200);if(id===0)seq=sequence;return r;}
 function go(x,z){for(let i=0;i<1000;i++){const s=svc.view(0).town,dx=x-s.x,dz=z-s.z;if(Math.hypot(dx,dz)<.12)return;call('step',{dx:Math.abs(dx)>.06?Math.sign(dx):0,dz:Math.abs(dz)>.06?Math.sign(dz):0});}throw Error('blocked');}
 function wait(n){for(let i=0;i<n;i++)call('step',{dx:0,dz:0});}
 function interact(){ok(call('interact').applied);}
 function gather(n){for(let i=0;i<n;i++){interact();wait(100);}}
 eq(svc.command(0,{sequence:1,op:'restore',checkpoint:{}}).status,400);eq(svc.command(0,{sequence:1,op:'step',dx:2,dz:0}).status,400);
 go(11,9.7);interact();eq(svc.command(0,{sequence:seq,op:'interact'}).status,409);eq(svc.command(0,{sequence:seq+1,op:'interact'}).status,429);
 go(3,9);gather(3);go(11,9.7);go(20,9);gather(3);go(11,9.7);go(14,13);gather(1);go(14,9);go(17,8.7);ok(call('craft',{key:'frame'}).applied);ok(call('craft',{key:'core'}).applied);wait(150);ok(call('claim',{key:1}).applied);ok(call('claim',{key:2}).applied);
 go(10,8);go(10,6.7);go(11,6.7);interact();go(10,6.7);go(10,13.2);go(4,13.2);interact();eq(svc.view(0).standing,{keepers:20,artisans:20,wardens:0});eq(svc.view(1).town.items.timber,0);
 go(10,13.2);go(10,9.7);go(3,9);gather(11);go(11,9.7);go(20,9);gather(16);go(11,9.7);go(14,13);gather(10);
 go(19,13.2);interact();ok(!call('interact').applied);go(14,13);go(14,9.7);go(11,9.7);go(10,6.7);go(10,3);go(11,1.2);go(17,1.2);ok(!call('interact').applied);go(5,1.2);interact();go(17,1.2);interact();eq(svc.view(0).standing,{keepers:40,artisans:40,wardens:20});eq(svc.view(0).town.items.timber,0);eq(svc.view(0).town.items.stone,0);eq(svc.view(0).town.items.echo,0);
 go(10,1.2);go(10,9.7);go(3,9);gather(1);go(11,9.7);go(14,13);gather(1);go(10,13.2);go(4,13.2);ok(call('enter').applied);go(2,3);ok(call('furnish',{key:'hearth'}).applied);go(2,4);go(6,4);go(6,3);ok(call('furnish',{key:'altar'}).applied);ok(!call('furnish',{key:'altar'}).applied);eq(svc.view(0).town.furnishings,{hearth:true,altar:true});
 const community=require('./social.cjs').init(db,svc,{wall:()=>1000000,mono:()=>now});
 eq(community.view(0).room,'workshop:0');eq(community.view(1).presence,[]);eq(community.command(0,{sequence:1,op:'pledge',key:'keepers'}).applied,true);eq(community.view(0).allegiance,'keepers');eq(community.command(1,{sequence:1,op:'pledge',key:'keepers'}).applied,false);
 const saved=svc.view(0);db.close();db=new DatabaseSync(dbPath);svc=init(db,()=>now);eq(svc.view(0).sequence,saved.sequence);eq(svc.view(0).town.items,saved.town.items);eq(svc.view(0).standing,saved.standing);eq(svc.view(1).regional.restoredProperties,5);
 db.close();db=null;z=await start({dbPath,wasmPath:process.argv[2],tickMs:35,realTime:false});
 async function req(id,body,key=keys[id]){const r=await fetch(`http://127.0.0.1:${z.port}/settlement`,{headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
 eq((await req(0,undefined,'x'.repeat(43))).status,401);eq((await req(0)).data.sequence,seq);eq((await req(0,{sequence:seq+1,op:'step',dx:0,dz:0,items:{timber:99}})).status,400);
 eq((await req(0,{sequence:seq+1,op:'step',dx:0,dz:0})).status,200);eq((await req(0,{sequence:seq+1,op:'step',dx:0,dz:0})).status,409);eq((await req(1)).data.sequence,0);await z.close();z=null;z=await start({dbPath,wasmPath:process.argv[2],tickMs:35,realTime:false});eq((await req(0)).data.sequence,seq+1);eq((await req(0)).data.town.house,true);eq((await req(0)).data.town.interior,true);eq((await req(0)).data.town.furnishings,{hearth:true,altar:true});eq((await req(1)).data.regional.restoredProperties,5);
 const social=await fetch(`http://127.0.0.1:${z.port}/social`,{headers:{Authorization:'Bearer '+keys[0]}});eq(social.status,200);const sv=await social.json();eq(sv.allegiance,'keepers');eq(sv.reactions.keepers,'trusted');eq(sv.room,'workshop:0');
 console.log(`${checks} persistent settlement checks; ${seq+1} durable commands, five restored projects, independent identities and restart recovery.`);
 }finally{if(z)await z.close();if(db)db.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
