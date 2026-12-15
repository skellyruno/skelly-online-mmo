'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{init,ARTS}=require('./ritual_combat.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skell-loadout-')),file=path.join(dir,'db');let db=new DatabaseSync(file);
try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES(0),(1);');
 let target='academy',r=init(db,{view:()=>({town:{target,interior:false}})});const c=(id,action,extra={})=>r.command(id,{action,sequence:(r.view(id).character?.seq||0)+1,...extra});
 const ok=(id,action,extra={})=>assert.equal(c(id,action,extra).status,200,action);
 ok(0,'enroll',{name:'Test Returned',path:'necromancy',robe:'ash'});target='path-master';ok(0,'lesson');target='art-archive';ok(0,'lesson');target='first-echo';
 assert.equal(c(0,'equip',{slot:'ring',item:'echo-ring'}).status,409);
 assert.equal(c(0,'replay',{stage:0}).status,409);
 const win=()=>{for(let n=0;n<60&&r.view(0).encounter.status==='active';n++){const e=r.view(0).encounter,a=e.players[0],opts=a.hand.map(k=>ARTS[k]).filter(x=>x.cost<=a.resonance),heal=opts.find(x=>x.kind==='heal'),atk=opts.filter(x=>['attack','drain'].includes(x.kind)).sort((a,b)=>b.power-a.power)[0],pick=a.hp<a.maxHp*.5&&heal?heal:atk||opts[0];ok(0,'cast',{room:e.id,round:e.round,art:pick?.id||'pass',target:pick&&['heal','ward','bless'].includes(pick.kind)?0:-1});}assert.equal(r.view(0).encounter.status,'victory');};
 ok(0,'start',{mode:'solo'});win();ok(0,'leave');assert.equal(r.view(0).character.xp,50);
 assert.equal(c(0,'equip',{slot:'mantle',item:'echo-ring'}).status,409);ok(0,'equip',{slot:'ring',item:'echo-ring'});ok(0,'familiar',{item:'bone-moth'});
 assert.equal(r.view(0).loadout.stats.hp,12);assert.equal(r.view(0).loadout.stats.resist,2);
 target='lantern-trial';assert.equal(c(0,'replay',{stage:0}).status,409);target='first-echo';
 for(let i=0;i<5;i++){ok(0,'replay',{stage:0});const e=r.view(0).encounter;assert.equal(e.players[0].maxHp,167);assert.equal(e.players[0].resist,2);assert.equal(c(0,'equip',{slot:'ring',item:null}).status,409);win();assert(e.id===r.view(0).encounter.id);ok(0,'leave');}
 const before=r.view(0);assert.equal(before.character.stage,1);assert.equal(before.character.xp,50);assert.equal(before.loadout.replays[0],5);assert.equal(before.loadout.familiars[0].rank,2);assert.equal(before.loadout.stats.hp,16);assert.equal(r.view(1).loadout,null);
 db.close();db=new DatabaseSync(file);r=init(db,{view:()=>({town:{target,interior:false}})});assert.deepEqual(r.view(0),before);ok(0,'equip',{slot:'ring',item:null});assert.equal(r.view(0).loadout.stats.hp,8);
 assert.equal(c(0,'gear-store',{item:'nameless-focus'}).status,409);ok(0,'gear-lock',{item:'echo-ring'});assert.equal(c(0,'gear-store',{item:'echo-ring'}).status,409);ok(0,'gear-unlock',{item:'echo-ring'});ok(0,'equip',{slot:'ring',item:'echo-ring'});assert.equal(c(0,'gear-store',{item:'echo-ring'}).status,409);ok(0,'equip',{slot:'ring',item:null});ok(0,'gear-store',{item:'echo-ring'});assert.equal(r.view(0).loadout.owned.length,0);assert.equal(r.view(0).loadout.stored[0].id,'echo-ring');assert.equal(c(0,'equip',{slot:'ring',item:'echo-ring'}).status,409);assert.equal(c(0,'gear-store',{item:'echo-ring'}).status,409);ok(0,'gear-lock',{item:'echo-ring'});const saved=r.view(0);db.close();db=new DatabaseSync(file);r=init(db,{view:()=>({town:{target,interior:false}})});assert.deepEqual(r.view(0),saved);ok(0,'gear-restore',{item:'echo-ring'});assert(r.view(0).loadout.locked.includes('echo-ring'));ok(0,'equip',{slot:'ring',item:'echo-ring'});assert.equal(r.view(0).loadout.stats.hp,16);assert.equal(c(1,'gear-store',{item:'echo-ring'}).status,409);ok(0,'replay',{stage:0});assert.equal(c(0,'gear-unlock',{item:'echo-ring'}).status,409);ok(0,'leave');
 console.log('R50 equipment storage: real earned gear, protected/equipped/off-account rejection, restore, exact restart and in-combat guard');
 console.log('Loadout: earned equipment, authoritative stats, five real replay wins, familiar rank, no duplicate story XP, persisted inventory, account isolation');
}finally{db.close();fs.rmSync(dir,{recursive:true,force:true});}
