'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{provision}=require('./zone.cjs'),gateway=require('./wilderness_gateway.cjs'),econ=require('./wilderness_economy.cjs'),settlement=require('./settlement.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skell-economy-')),file=path.join(dir,'town.db');
let db;
try{
 db=new DatabaseSync(file);provision(db);db.exec('PRAGMA foreign_keys=ON');gateway.init(db);econ.init(db);
 let town=settlement.init(db);
 // Test-only location fixture, through real settlement checkpoint restoration.
 function at(id,x,z,marks=0){
  const r=db.prepare('SELECT checkpoint FROM settlement_v1 WHERE player=?').get(id),cp=JSON.parse(r.checkpoint);
  cp.quest=true;cp.x=x;cp.z=z;cp.items.marks=marks;
  db.prepare('UPDATE settlement_v1 SET checkpoint=? WHERE player=?').run(JSON.stringify(cp),id);
 }
 const worldId='a'.repeat(32),p={worldId,tick:100,xp:100,clears:0,level:3,attackBonus:0,guardKills:[5,0,0],materials:{'Warden Bone':5},discoveries:[],loot:[]};
 gateway.save(db,0,p);assert.equal(econ.view(db,0).materials['Warden Bone'],5);
 const cmd=(action,item,sequence,id=0)=>econ.command(db,town,id,{action,item,sequence});
 assert.equal(cmd('craft','warden-mask',1,1).status,409);
 assert.equal(cmd('craft','warden-mask',1).status,409);
 at(0,16,8);assert.equal(town.view(0).town.target,'forge');
 assert.equal(cmd('craft','warden-mask',1).status,200);
 assert.equal(econ.view(db,0).materials['Warden Bone'],3);
 assert.equal(cmd('craft','warden-mask',2).status,409);
 assert.equal(cmd('equip','warden-mask',2).status,200);
 assert.equal(econ.view(db,0).equipment.mask,'warden-mask');
 at(0,4,8);assert.equal(town.view(0).town.target,'market');
 assert.equal(cmd('exchange','bone-timber',3).status,200);
 assert.equal(town.view(0).town.items.timber,2);
 assert.equal(cmd('exchange','bone-timber',3).status,409);
 assert.equal(econ.view(db,0).materials['Warden Bone'],2);
 gateway.save(db,0,p);assert.equal(econ.view(db,0).materials['Warden Bone'],2);
 gateway.save(db,0,{...p,tick:101,xp:120,guardKills:[6,0,0],materials:{'Warden Bone':6}});
 assert.equal(econ.view(db,0).materials['Warden Bone'],3);
 const row=db.prepare('SELECT checkpoint FROM settlement_v1 WHERE player=0').get(),cp=JSON.parse(row.checkpoint);
 cp.items.timber=99;db.prepare('UPDATE settlement_v1 SET checkpoint=? WHERE player=0').run(JSON.stringify(cp));
 assert.equal(cmd('exchange','bone-timber',4).status,409);assert.equal(econ.view(db,0).materials['Warden Bone'],3);assert.equal(econ.view(db,0).sequence,3);
 db.close();db=new DatabaseSync(file);town=settlement.init(db);
 assert.equal(econ.view(db,0).equipment.mask,'warden-mask');assert.equal(econ.view(db,0).materials['Warden Bone'],3);assert.equal(econ.view(db,1).linked,false);
 console.log('Wilderness economy: actual town checkpoint credit, atomic spending, capacity rejection, replay, equip, account isolation and restart');
}finally{if(db)db.close();fs.rmSync(dir,{recursive:true,force:true});}
