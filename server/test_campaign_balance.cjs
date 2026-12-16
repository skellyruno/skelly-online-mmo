'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{init,PATHS,ARTS,STAGES}=require('./ritual_combat.cjs'),academy=require('./academy.cjs');
const advanced=['grave-host','sun-crown','void-serpent','storm-phoenix','iron-colossus','mirror-wraith','choir-of-echoes'];
let clears=0,maxRounds=0;
for(const [path,i] of Object.keys(PATHS).map((p,i)=>[p,i])){
 const db=new DatabaseSync(':memory:');try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES(0),(1);');
 let target='academy';const town={view:()=>({town:{target,interior:false}})},r=init(db,town);
 const c=(action,extra={})=>{const result=r.command(0,{action,sequence:(r.view(0).character?.seq||0)+1,...extra});assert.equal(result.status,200,path+' '+action+' '+JSON.stringify(result));return result;};
 c('enroll',{name:'Test Returned',robe:'ash',path});target='path-master';c('lesson');target='art-archive';c('lesson');
 for(let stage=0;stage<STAGES.length;stage++){
  if(stage===3){target='academy';c('graduate');assert(r.view(0).unlocked.includes(advanced[i]));}
  const p=PATHS[path].arts.map(a=>a[0]);
  c('deck',{deck:['pulse','mend',p[0],p[1],stage?p[2]:'focus',stage>=3?advanced[i]:'ward']});
  target=academy.GATES[stage];c('start',{mode:'solo'});
  for(let n=0;n<60&&r.view(0).encounter.status==='active';n++){
   const e=r.view(0).encounter,a=e.players[0],opts=a.hand.map(id=>ARTS[id]).filter(x=>x.cost<=a.resonance);
   const heals=opts.filter(x=>x.kind==='heal').sort((x,y)=>y.power-x.power),attacks=opts.filter(x=>['attack','drain'].includes(x.kind)).sort((x,y)=>y.power-x.power);
   const pick=a.hp<a.maxHp*.55&&heals.length?heals[0]:attacks[0]||opts[0];
   c('cast',{art:pick?.id||'pass',target:pick&&['heal','ward','bless'].includes(pick.kind)?0:-1,room:e.id,round:e.round});
  }
  const end=r.view(0);assert.equal(end.encounter.status,'victory',path+' stage '+stage);assert.equal(end.character.stage,stage+1);
  maxRounds=Math.max(maxRounds,end.encounter.round);clears++;c('leave');
 }
 assert.equal(r.view(0).character.xp,870);assert.equal(r.view(0).character.stage,6);
 }finally{db.close();}
}
console.log(clears+' authoritative solo campaign victories across seven paths and six trials; max rounds '+maxRounds);
