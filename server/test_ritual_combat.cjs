'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{init,PATHS,ARTS}=require('./ritual_combat.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ritual-')),file=path.join(dir,'db');let db=new DatabaseSync(file);
try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES (0),(1);PRAGMA foreign_keys=ON;');
 let r=init(db);assert.equal(Object.keys(PATHS).length,7);assert.equal(Object.keys(ARTS).length,36);
 const c=(id,action,extra={})=>r.command(id,{action,sequence:(r.view(id).character?.seq||0)+1,...extra});
 assert.equal(c(0,'create',{path:'necromancy'}).status,200);assert.equal(c(1,'create',{path:'celestial'}).status,200);
 assert.equal(c(0,'create',{path:'martial'}).status,409);
 assert.equal(c(0,'deck',{deck:['pulse','pulse','pulse','pulse','pulse','pulse']}).status,409);
 assert.equal(c(0,'start',{mode:'duo'}).status,200);const id=r.view(0).encounter.id;
 assert.equal(c(1,'join',{room:id}).status,200);
 const cast=(i,art,target=-1)=>c(i,'cast',{art,target,room:id,round:r.view(i).encounter.round});
 assert.equal(cast(0,'ossuary').status,409);assert.equal(cast(0,'pulse').status,200);
 assert.equal(r.view(1).encounter.players[0].choice,undefined);assert.equal(cast(0,'pulse').status,409);
 assert.equal(r.view(0).encounter.enemy.hp,170);
 db.close();db=new DatabaseSync(file);r=init(db);assert.equal(r.view(0).encounter.players[0].ready,true);
 assert.equal(cast(1,'pulse').status,200);assert.equal(r.view(0).encounter.enemy.hp,142);
 // Use actual legal hands and resonance, preferring attack/drain; both earn one clear.
 for(let n=0;n<40&&r.view(0).encounter.status==='active';n++){
  for(let i=0;i<2;i++){
   const v=r.view(i),e=v.encounter,a=e.players.find(x=>x.id===i);
   if(e.status!=='active'||!a.hp||a.ready)continue;
   const opts=a.hand.map(x=>ARTS[x]).filter(x=>x.cost<=a.resonance);
   const heal=opts.find(x=>x.kind==='heal');
   const attack=opts.filter(x=>['attack','drain'].includes(x.kind)).sort((x,y)=>y.power-x.power)[0];
   const pick=a.hp<55&&heal?heal:attack||opts.find(x=>x.kind==='bless'||x.kind==='ward'||x.kind==='curse');
   assert.equal(cast(i,pick?.id||'pass',pick&&['heal','ward','bless'].includes(pick.kind)?i:-1).status,200);
  }
 }
 assert.equal(r.view(0).encounter.status,'victory');assert.equal(r.view(0).character.xp,50);assert.equal(r.view(1).character.xp,50);
 assert.equal(cast(0,'pulse').status,409);assert.equal(c(0,'leave').status,200);assert.equal(c(1,'leave').status,200);
 assert(r.view(0).unlocked.includes('ossuary'));assert.equal(c(0,'start',{mode:'solo'}).status,200);assert.equal(r.view(0).encounter.stage,1);assert.equal(r.view(1).encounter,null);
 assert.equal(c(0,'leave').status,200);assert.equal(r.view(0).character.xp,50);
 console.log('Ritual combat: seven paths, legal hands, hidden choices, cooperative resolution, exact restart, unique victory, unlock and independent trials');
}finally{db.close();fs.rmSync(dir,{recursive:true,force:true});}
