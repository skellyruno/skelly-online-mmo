'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{init,ARTS}=require('./ritual_combat.cjs'),academy=require('./academy.cjs'),settlement=require('./settlement.cjs'),{createSettlement}=require('../web/settlement.js');
const db=new DatabaseSync(':memory:');
try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES (0),(1);PRAGMA foreign_keys=ON;');
 let now=0;const town=settlement.init(db,()=>now+=60),r=init(db,town);
 const c=(id,action,extra={})=>r.command(id,{action,sequence:(r.view(id).character?.seq||0)+1,...extra});
 const enroll={path:'necromancy',name:'Runo Test',robe:'verdant'};
 assert.equal(c(0,'enroll',enroll).status,409);
 // Every landmark is on a walkable tile and reachable using the original map.
 const s=createSettlement().snapshot(),seen=new Set(),q=[s.spawn];
 while(q.length){const [x,z]=q.shift(),k=z*s.width+x;if(seen.has(k)||x<0||z<0||x>=s.width||z>=s.height||!s.tiles[k])continue;seen.add(k);q.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);}
 for(const n of academy.SITES)assert(seen.has(Math.round(n.z)*s.width+Math.round(n.x)),n.id);
 function at(id,key){
  const n=academy.SITES.find(n=>n.id===key),initial=town.view(id).town;
  const start=[Math.round(initial.x),Math.round(initial.z)],end=[Math.round(n.x),Math.round(n.z)];
  const k=(x,z)=>z*s.width+x,prev=new Map([[k(...start),null]]),queue=[start];
  while(queue.length&&!prev.has(k(...end))){
   const [x,z]=queue.shift();
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=z+dz,i=k(a,b);if(a<0||b<0||a>=s.width||b>=s.height||!s.tiles[i]||prev.has(i))continue;
    if(s.sites.some(v=>['guide','merchant','craft','build'].includes(v.role)&&Math.hypot(a-v.x,b-v.z)<.75))continue;
    prev.set(i,[x,z]);queue.push([a,b]);
   }
  }
  assert(prev.has(k(...end)),key+' path');
  const route=[];let p=end;while(p){route.push(p);p=prev.get(k(...p));}route.reverse();route.push([n.x,n.z]);
  for(const [x,z] of route){
   for(let i=0;i<40;i++){
    const v=town.view(id),dx=x-v.town.x,dz=z-v.town.z;if(Math.abs(dx)<=.07&&Math.abs(dz)<=.07)break;
    const r=town.command(id,{op:'step',sequence:v.sequence+1,dx:Math.abs(dx)>.07?Math.sign(dx):0,dz:Math.abs(dz)>.07?Math.sign(dz):0});assert.equal(r.status,200);
    if(i===39)throw Error('Blocked route '+key+' '+x+','+z);
   }
  }
  assert.equal(town.view(id).town.target,key);
 }
 at(0,'academy');assert.equal(c(0,'enroll',{...enroll,name:'<bad>'}).status,409);assert.equal(c(0,'enroll',enroll).status,200);
 assert.equal(c(0,'start',{mode:'solo'}).status,409);assert.equal(c(0,'lesson').status,409);
 at(0,'path-master');assert.equal(c(0,'lesson').status,200);assert.equal(c(0,'lesson').status,409);
 at(0,'art-archive');assert.equal(c(0,'lesson').status,200);assert.equal(r.view(0).academy.objective.site,'first-echo');
 at(0,'lantern-trial');assert.equal(c(0,'start',{mode:'solo'}).status,409);
 at(0,'first-echo');assert.equal(c(0,'start',{mode:'solo'}).status,200);
 const id=r.view(0).encounter.id;
 for(let n=0;n<60&&r.view(0).encounter.status==='active';n++){
  const e=r.view(0).encounter,a=e.players[0],opts=a.hand.map(x=>ARTS[x]).filter(x=>x.cost<=a.resonance);
  const attack=opts.filter(x=>['attack','drain'].includes(x.kind)).sort((x,y)=>y.power-x.power)[0],heal=opts.find(x=>x.kind==='heal');
  const pick=a.hp<55&&heal?heal:attack||opts.find(x=>x.kind==='bless'||x.kind==='ward'||x.kind==='curse');
  assert.equal(c(0,'cast',{art:pick?.id||'pass',target:pick&&['heal','ward','bless'].includes(pick.kind)?0:-1,room:id,round:e.round}).status,200);
 }
 assert.equal(r.view(0).encounter.status,'victory');assert.equal(c(0,'leave').status,200);
 assert.equal(r.view(0).academy.objective.site,'lantern-trial');assert.equal(c(0,'graduate').status,409);
 assert.equal(c(1,'create',{path:'martial'}).status,200);at(1,'academy');assert.equal(c(1,'adopt',{name:'Old Returned',robe:'ash'}).status,200);assert.equal(r.view(1).character.path,'martial');
 assert.equal(r.view(0).character.academy.name,'Runo Test');
 console.log('Academy: six reachable landmarks, appearance validation, ordered lessons, location-gated native town progression, actual ritual victory, legacy adoption');
}finally{db.close();}
