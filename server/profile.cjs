'use strict';
// Prototype cosmetic economy. Progress is derived from authoritative campaign rewards.
// No purchasable power, no trading, and no private lore in this public module.
const RECIPES=Object.freeze({
  'mask:lantern':Object.freeze({slot:'mask',cost:2,requiredRelics:1}),
  'cloak:chapel':Object.freeze({slot:'cloak',cost:3,requiredRelics:2}),
  'emblem:vault':Object.freeze({slot:'emblem',cost:4,requiredRelics:3})
});
const expedition=require('./expedition_rewards.cjs'),wilderness=require('./wilderness_gateway.cjs');
function init(db){expedition.init(db);wilderness.init(db);db.exec(`CREATE TABLE IF NOT EXISTS crafted (
 player INTEGER NOT NULL REFERENCES players(id), item TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost>0), PRIMARY KEY(player,item));
 CREATE TABLE IF NOT EXISTS equipment (
 player INTEGER NOT NULL, slot TEXT NOT NULL, item TEXT NOT NULL,
 PRIMARY KEY(player,slot), FOREIGN KEY(player,item) REFERENCES crafted(player,item));`);}
// First trial is the complete introductory campaign. Later trials must be implemented
// before progression can cross their boundaries. XP-to-mastery conversion is provisional.
function cultivation(xp,relics,complete){
 const earned=Math.max(0,Math.floor(xp/50)), allowed=complete&&relics>=3?18:9;
 const level=Math.min(63,allowed,1+earned), realm=Math.floor((level-1)/9)+1;
 return {level,realm,step:(level-1)%9+1,mastery:level===allowed&&earned>=allowed?100:Math.min(99,(xp%50)*2),maxLevel:63,
  trialRequired:level===allowed&&earned>=allowed&&allowed<63,trialCleared:!!(complete&&relics>=3)};
}
function read(db,id,xp,relics,complete){
 const crafted=db.prepare('SELECT item,cost FROM crafted WHERE player=? ORDER BY item').all(id);
 const equipment=db.prepare('SELECT slot,item FROM equipment WHERE player=? ORDER BY slot').all(id);
 const trophy=!!db.prepare('SELECT 1 FROM expedition_rewards_v1 WHERE player=? AND item=?').get(id,expedition.ITEM);
 const credit=Math.max(0,relics*3-crafted.reduce((n,r)=>n+r.cost,0));
 return {cultivation:cultivation(xp,relics,complete),credits:credit,crafted:crafted.map(r=>r.item),
  equipment:{...Object.fromEntries(equipment.map(r=>[r.slot,r.item])),...(trophy?{trophy:expedition.ITEM}:{})},
  expeditionRewards:trophy?[expedition.ITEM]:[],wilderness:wilderness.read(db,id),
  recipes:Object.entries(RECIPES).map(([item,r])=>({item,...r,unlocked:relics>=r.requiredRelics}))};
}
function mutate(db,id,command,xp,relics,complete){
 const recipe=Object.hasOwn(RECIPES,command.item)&&RECIPES[command.item];
 if(!recipe)return 'invalid_item';
 db.exec('BEGIN IMMEDIATE');
 try{
  const p=read(db,id,xp,relics,complete);let result;
  if(command.action==='craft'){
   if(p.crafted.includes(command.item))result='already_owned';
   else if(relics<recipe.requiredRelics)result='locked';
   else if(p.credits<recipe.cost)result='insufficient_credits';
   else{db.prepare('INSERT INTO crafted VALUES (?,?,?)').run(id,command.item,recipe.cost);result='crafted';}
  }else if(command.action==='equip'){
   if(!p.crafted.includes(command.item))result='not_owned';
   else{db.prepare('INSERT INTO equipment VALUES (?,?,?) ON CONFLICT(player,slot) DO UPDATE SET item=excluded.item').run(id,recipe.slot,command.item);result='equipped';}
  }else result='invalid_action';
  db.exec('COMMIT');return result;
 }catch(e){db.exec('ROLLBACK');throw e;}
}
module.exports={init,read,mutate,cultivation};
