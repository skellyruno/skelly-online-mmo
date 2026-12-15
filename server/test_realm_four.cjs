'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs'),{InterestGrid}=require('./realm_interest.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skell-realm-')),file=path.join(dir,'realm.db');let z,db;
 try{
  // Hysteresis and room isolation; comparison to a brute-force oracle on 2,000 points.
  const grid=new InterestGrid();grid.upsert(0,{room:'a',x:0,z:0});grid.upsert(1,{room:'a',x:12,z:0});assert.deepEqual(grid.query(0).map(p=>p.id),[1]);grid.upsert(1,{room:'a',x:14,z:0});assert.equal(grid.query(0).length,1);grid.upsert(1,{room:'a',x:16,z:0});assert.equal(grid.query(0).length,0);grid.upsert(1,{room:'a',x:14,z:0});assert.equal(grid.query(0).length,0);grid.upsert(1,{room:'b',x:0,z:0});assert.equal(grid.query(0).length,0);grid.remove(1);assert.equal(grid.query(0).length,0);
  const big=new InterestGrid(),points=[];let rng=0x40bead;const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/2**32);for(let id=0;id<2000;id++){const p={room:'r'+(id%5),x:random()*200-100,z:random()*200-100};points.push(p);big.upsert(id,p);}for(let id=0;id<2000;id++){const p=points[id],expected=points.flatMap((q,j)=>j!==id&&q.room===p.room&&Math.hypot(q.x-p.x,q.z-p.z)<=12?[j]:[]);assert.deepEqual(big.query(id).map(x=>x.id),expected);}
  // Authoritative social snapshots: far-room and range isolation, party chat across rooms,
  // block/whisper protection, and heartbeat expiry without sleeping on wall-clock time.
  const fixtureDb=new DatabaseSync(':memory:');provision(fixtureDb,4);let now=0;const positions=[{x:0,z:0},{x:11,z:0},{x:30,z:0},{x:0,z:0,interior:true,district:'crypt'}],socialFixture=require('./social.cjs').init(fixtureDb,{view:id=>({town:positions[id],standing:{keepers:0,artisans:0,wardens:0}})},{mono:()=>now,wall:()=>1000000});
  for(let id=0;id<4;id++)socialFixture.view(id);assert.deepEqual(socialFixture.view(0).presence.map(x=>x.id),[1]);positions[1].x=14;assert.equal(socialFixture.view(0).presence.length,1);positions[1].x=16;assert.equal(socialFixture.view(0).presence.length,0);positions[1].x=11;
  const sCmd=(id,op,extra={})=>{now+=900;return socialFixture.command(id,{op,sequence:socialFixture.view(id).sequence+1,...extra});};assert(sCmd(0,'invite',{key:'3'}).applied);assert(sCmd(3,'accept').applied);assert(sCmd(0,'chat',{channel:'party',text:'Across the district'}).applied);assert.equal(socialFixture.view(3).chat.messages.length,1);assert.equal(socialFixture.view(1).chat.messages.length,0);assert(!sCmd(0,'chat',{channel:'whisper',text:'Not broadcast'}).applied);assert(sCmd(3,'block').applied);assert.equal(socialFixture.view(3).chat.messages.length,0);now+=15001;assert.equal(socialFixture.population(),0);assert.equal(socialFixture.view(0).presence.length,0);fixtureDb.close();
  db=new DatabaseSync(file);const keys=provision(db,4);assert.equal(keys.length,4);db.close();db=null;
  const boot=()=>start({dbPath:file,wasmPath:process.argv[2],realTime:false});z=await boot();
  async function req(id,route,body,key=keys[id]){const r=await fetch('http://127.0.0.1:'+z.port+route,{headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
  const get=async(id,path)=>{const r=await req(id,path);assert.equal(r.status,200);return r.data;};
  const social=async(id,op,key)=>{const s=await get(id,'/social');const r=await req(id,'/social',{op,sequence:s.sequence+1,...(key!==undefined?{key}:{})});assert.equal(r.status,200,op);assert(r.data.applied,op);await new Promise(r=>setTimeout(r,260));return r.data;};
  const ritual=async(id,action,extra={})=>{const v=(await get(id,'/ritual')).ritual;return req(id,'/ritual',{action,sequence:(v.character?.seq||0)+1,...extra});};
  const ok=async(id,action,extra)=>{const r=await ritual(id,action,extra);assert.equal(r.status,200,JSON.stringify(r));return r.data.ritual;};
  assert.equal((await req(0,'/realm',undefined,'x'.repeat(43))).status,401);assert.equal((await req(3,'/state')).status,409);
  for(let id=0;id<4;id++){assert.equal((await get(id,'/settlement')).self,id);await get(id,'/social');await ok(id,'create',{path:'martial'});}
  assert.deepEqual((await get(0,'/social')).presence.map(x=>x.id),[1,2,3]);assert.deepEqual(await get(0,'/realm'),{capacity:4,online:4,legacyAction:false});
  for(let id=1;id<4;id++){await social(0,'invite',String(id));await social(id,'accept');}assert.deepEqual((await get(2,'/social')).party.members,[0,1,2,3]);
  const room=(await ok(0,'start',{mode:'squad'})).encounter.id;
  for(let id=1;id<4;id++){assert.equal((await get(id,'/ritual')).ritual.invite.id,room);const v=await ok(id,'join',{room});assert.equal(v.encounter.status,id===3?'active':'waiting');}
  let v=(await get(0,'/ritual')).ritual;assert.equal(v.encounter.enemy.hp,290);assert.equal(v.encounter.players.length,4);assert.equal(v.encounter.players[1].hand,undefined);
  await ok(0,'cast',{room,round:1,art:'pulse',target:-1});await ok(1,'cast',{room,round:1,art:'pulse',target:-1});
  const saved=(await get(2,'/ritual')).ritual;assert.deepEqual(saved.encounter.players.map(p=>p.ready),[true,true,false,false]);await z.close();z=await boot();assert.deepEqual((await get(2,'/ritual')).ritual,saved);assert.deepEqual((await get(2,'/social')).party.members,[0,1,2,3]);
  assert.equal((await ritual(0,'cast',{room,round:1,art:'pulse',target:-1})).status,409);
  await ok(2,'cast',{room,round:1,art:'pulse',target:-1});await ok(3,'cast',{room,round:1,art:'pulse',target:-1});
  v=(await get(0,'/ritual')).ritual;assert.equal(v.encounter.round,2);assert.equal(v.encounter.enemy.hp,234);
  for(let n=0;n<20&&v.encounter.status==='active';n++){const round=v.encounter.round;for(let id=0;id<4;id++){const q=(await get(id,'/ritual')).ritual,a=q.encounter.players.find(p=>p.id===id);if(!a.hp)continue;const opts=a.hand.map(k=>q.arts[k]).filter(a=>a.cost<=q.encounter.players.find(p=>p.id===id).resonance);const art=opts.filter(a=>a.kind==='attack').sort((a,b)=>b.power-a.power)[0]||opts.find(a=>a.kind==='heal')||opts[0];await ok(id,'cast',{room,round,art:art?.id||'pass',target:art&&['heal','ward','bless'].includes(art.kind)?id:-1});}v=(await get(0,'/ritual')).ritual;}
  assert.equal(v.encounter.status,'victory');for(let id=0;id<4;id++){const q=(await get(id,'/ritual')).ritual;assert.equal(q.character.stage,1);assert.equal(q.character.xp,50);await ok(id,'leave');}
  await social(0,'transfer');assert.equal((await get(2,'/social')).party.leader,1);await social(3,'leave');assert.deepEqual((await get(2,'/social')).party.members,[1,2,0]);
  console.log('R51: 2,000 AOI oracle comparisons; hysteresis and room isolation; four authenticated clients, party consent, squad victory, hidden choices, exact mid-round restart, unique rewards and leader transfer');
 }finally{if(z)await z.close();if(db)db.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
