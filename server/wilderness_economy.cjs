'use strict';
// Local town economy: imported totals are cumulative, never spendable balances.
// All debits and town rewards share the same SQLite transaction.
const gateway=require('./wilderness_gateway.cjs');
const RECIPES=Object.freeze({
 'warden-mask':{name:'Warden Bone Mask',slot:'mask',rarity:'uncommon',cost:{'Warden Bone':2}},
 'stalker-cloak':{name:'Stalker Veil Cloak',slot:'cloak',rarity:'rare',cost:{'Stalker Fang':2,'Stalker Veil':1}},
 'sentinel-emblem':{name:'Sentinel Rune Emblem',slot:'emblem',rarity:'rare',cost:{'Sentinel Shard':2,'Sentinel Rune':1}}
});
const OFFERS=Object.freeze({
 'bone-timber':{name:'Warden bone exchange',cost:{'Warden Bone':1},reward:{timber:2}},
 'fang-stone':{name:'Stalker fang exchange',cost:{'Stalker Fang':1},reward:{stone:2}},
 'shard-echo':{name:'Sentinel shard exchange',cost:{'Sentinel Shard':1},reward:{echo:1}}
});
function init(db){
 db.exec(`CREATE TABLE IF NOT EXISTS wilderness_spent_v1(
 player INTEGER NOT NULL REFERENCES players(id),material TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0),PRIMARY KEY(player,material));
 CREATE TABLE IF NOT EXISTS wilderness_crafted_v1(
 player INTEGER NOT NULL REFERENCES players(id),item TEXT NOT NULL,PRIMARY KEY(player,item));
 CREATE TABLE IF NOT EXISTS wilderness_equipment_v1(
 player INTEGER NOT NULL,slot TEXT NOT NULL,item TEXT NOT NULL,PRIMARY KEY(player,slot),
 FOREIGN KEY(player,item) REFERENCES wilderness_crafted_v1(player,item));
 CREATE TABLE IF NOT EXISTS wilderness_economy_sequence_v1(
 player INTEGER PRIMARY KEY REFERENCES players(id),sequence INTEGER NOT NULL CHECK(sequence>=0));`);
}
function view(db,id){
 const p=gateway.read(db,id),earned=p?.materials||{},spent=Object.fromEntries(db.prepare('SELECT material,quantity FROM wilderness_spent_v1 WHERE player=?').all(id).map(r=>[r.material,r.quantity]));
 const materials=Object.fromEntries(Object.entries(earned).map(([k,n])=>[k,n-(spent[k]||0)]));
 if(Object.entries(spent).some(([k,n])=>n>(earned[k]||0)))throw Error('Invalid wilderness balance');
 const owned=db.prepare('SELECT item FROM wilderness_crafted_v1 WHERE player=? ORDER BY item').all(id).map(r=>r.item);
 const equipment=Object.fromEntries(db.prepare('SELECT slot,item FROM wilderness_equipment_v1 WHERE player=? ORDER BY slot').all(id).map(r=>[r.slot,r.item]));
 const sequence=db.prepare('SELECT sequence FROM wilderness_economy_sequence_v1 WHERE player=?').get(id)?.sequence||0;
 return {linked:!!p,sequence,materials,spent,owned,equipment,recipes:RECIPES,offers:OFFERS};
}
function command(db,town,id,c){
 if(!c||Object.keys(c).sort().join(',')!=='action,item,sequence'||!['craft','equip','exchange'].includes(c.action)||typeof c.item!=='string'||c.item.length>64||!Number.isSafeInteger(c.sequence)||c.sequence<1||c.sequence>2147483647)return {status:400,error:'Invalid wilderness economy command'};
 const table=c.action==='exchange'?OFFERS:RECIPES;
 if(!Object.hasOwn(table,c.item))return {status:400,error:'Unknown wilderness item'};
 const item=table[c.item];
 db.exec('BEGIN IMMEDIATE');
 try{
  const v=view(db,id);
  const reject=(status,error)=>{db.exec('ROLLBACK');return {status,error};};
  if(!v.linked)return reject(409,'Synchronize wilderness progression first');
  if(c.sequence!==v.sequence+1)return reject(409,'Economy sequence mismatch');
  const t=town.view(id).town;
  if(t.interior||!t.quest)return reject(409,'Visit the Lantern Keeper first');
  if(c.action==='equip'){
   if(!v.owned.includes(c.item))return reject(409,'Item not crafted');
   db.prepare('INSERT INTO wilderness_equipment_v1 VALUES (?,?,?) ON CONFLICT(player,slot) DO UPDATE SET item=excluded.item').run(id,item.slot,c.item);
  }else{
   if(t.target!==(c.action==='exchange'?'market':'forge'))return reject(409,c.action==='exchange'?'Approach the Road Trader':'Approach the Bellsmith');
   if(c.action==='craft'&&v.owned.includes(c.item))return reject(409,'Already crafted');
   if(Object.entries(item.cost).some(([k,n])=>(v.materials[k]||0)<n))return reject(409,'Insufficient wilderness materials');
   if(c.action==='exchange'&&!town.creditWilderness(id,item.reward))return reject(409,'Town resource capacity reached');
   for(const [k,n] of Object.entries(item.cost))db.prepare('INSERT INTO wilderness_spent_v1 VALUES (?,?,?) ON CONFLICT(player,material) DO UPDATE SET quantity=quantity+excluded.quantity').run(id,k,n);
   if(c.action==='craft')db.prepare('INSERT INTO wilderness_crafted_v1 VALUES (?,?)').run(id,c.item);
  }
  db.prepare('INSERT INTO wilderness_economy_sequence_v1 VALUES (?,?) ON CONFLICT(player) DO UPDATE SET sequence=excluded.sequence').run(id,c.sequence);
  const result=view(db,id);db.exec('COMMIT');return {status:200,result:c.action,economy:result,town:town.view(id)};
 }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
}
module.exports={init,view,command};
