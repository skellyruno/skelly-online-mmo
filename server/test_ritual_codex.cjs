'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{init,STAGES}=require('./ritual_combat.cjs'),codex=require('./ritual_codex.cjs');
const db=new DatabaseSync(':memory:');try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES(0),(1);');
 const r=init(db),c=(id,action,extra={})=>r.command(id,{action,sequence:(r.view(id).character?.seq||0)+1,...extra});
 assert.equal(c(0,'create',{path:'martial'}).status,200);assert.equal(c(0,'start',{mode:'solo'}).status,200);
 const e=r.view(0).encounter;assert.equal(c(0,'cast',{room:e.id,round:1,art:'pulse',target:-1}).status,200);
 const v=r.view(0);assert.equal(v.encounter.playback.round,1);assert.equal(v.encounter.playback.before.enemy,100);assert.equal(v.encounter.playback.after.enemy,86);assert.equal(v.encounter.playback.before.players[0].hp,120);assert.equal(v.encounter.playback.after.players[0].hp,106);
 assert.equal(v.codex.mastered,0);assert.equal(v.codex.entries[1].name,'Unknown entity');assert.equal(r.view(1).codex.mastered,0);
 for(let i=0;i<=6;i++){const b=codex.view({stage:i},STAGES);assert.equal(b.entries.filter(e=>e.defeated).length,i);assert.equal(b.entries.filter(e=>e.lore).length,i);}
 console.log('Creature codex: ordered discovery, per-character mastery, authoritative round playback snapshots');
}finally{db.close();}
