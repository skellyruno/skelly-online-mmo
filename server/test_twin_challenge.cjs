'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{init,ARTS}=require('./ritual_combat.cjs');
const db=new DatabaseSync(':memory:');try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES(0),(1);');
 const r=init(db),cmd=(action,extra={})=>r.command(0,{action,sequence:(r.view(0).character?.seq||0)+1,...extra}),ok=(a,e={})=>assert.equal(cmd(a,e).status,200,a);
 ok('create',{path:'martial'});
 const p=r.view(0).character;p.stage=3;p.xp=250;p.academy={name:'Test Returned',robe:'ash',lesson:2,graduated:true};
 db.prepare('UPDATE ritual_characters_v1 SET data=? WHERE player=0').run(JSON.stringify(p));
 let site='first-echo';const t=init(db,{view:()=>({town:{target:site,interior:false}})}),call=(a,e={})=>t.command(0,{action:a,sequence:t.view(0).character.seq+1,...e});
 assert.equal(t.view(0).deckLimit,10);
 const deck=t.view(0).unlocked.slice(0,t.view(0).deckLimit);assert.equal(call('deck',{deck}).status,200);assert(deck.length>6);
 assert.equal(call('challenge',{stage:0}).status,200);
 let e=t.view(0).encounter;assert(e.add.hp>0);assert.equal(e.enemy.hp,100);
 assert.equal(call('cast',{room:e.id,round:1,art:'pulse',target:-2}).status,200);
 e=t.view(0).encounter;assert.equal(e.enemy.hp,100);assert(e.add.hp<e.add.maxHp);assert.equal(e.events.filter(x=>x.type==='enemy').length,2);
 for(let n=0;n<60&&t.view(0).encounter.status==='active';n++){const e=t.view(0).encounter,a=e.players[0],arts=a.hand.map(x=>ARTS[x]).filter(x=>x.cost<=a.resonance),heal=arts.find(x=>x.kind==='heal'),attack=arts.filter(x=>['attack','drain'].includes(x.kind)).sort((a,b)=>b.power-a.power)[0],pick=a.hp<a.maxHp*.45&&heal?heal:attack||arts[0],target=pick&&['heal','ward','bless'].includes(pick.kind)?0:pick?(e.add.hp?-2:-1):-1;assert.equal(call('cast',{room:e.id,round:e.round,art:pick?.id||'pass',target}).status,200);}
 const v=t.view(0);assert.equal(v.encounter.status,'victory');assert.equal(v.encounter.enemy.hp,0);assert.equal(v.encounter.add.hp,0);assert.equal(v.character.stage,3);assert.equal(v.character.xp,250);assert(v.loadout.lastDrop);assert(v.loadout.owned.some(x=>x.id===v.loadout.lastDrop));assert.equal(v.loadout.replays[0],1);assert.equal(t.view(1).loadout,null);
 assert.equal(call('leave').status,200);const drop=v.loadout.owned.find(x=>x.id===v.loadout.lastDrop);assert.equal(call('equip',{slot:drop.slot,item:drop.id}).status,200);assert.equal(t.view(0).loadout.equipped[drop.slot],drop.id);
 console.log('Twin challenge: targeted attacks, two enemies, independent enemy action events, expanded deck, unique persistent rarity reward, no story XP inflation');
}finally{db.close();}
