'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{init}=require('./settlement.cjs'),{REGIONS,tiles}=require('./city_regions.cjs'),social=require('./social.cjs');
const db=new DatabaseSync(':memory:');
try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES(0),(1);PRAGMA foreign_keys=ON;');let clock=0,t=init(db,()=>clock+=60);
 const cmd=(id,op,extra={})=>t.command(id,{op,sequence:t.view(id).sequence+1,...extra});
 const go=(x,z)=>{for(let i=0;i<600;i++){const v=t.view(0).town,dx=x-v.x,dz=z-v.z;if(Math.abs(dx)<.071&&Math.abs(dz)<.071)return;assert.equal(cmd(0,'step',{dx:Math.abs(dx)>.07?Math.sign(dx):0,dz:Math.abs(dz)>.07?Math.sign(dz):0}).status,200);}throw Error('Blocked route '+x+','+z);};
 go(11,14.5);assert(cmd(0,'district-enter').applied);const before=t.view(0).town.ticks;assert.equal(cmd(0,'interact').applied,false);
 go(9,11);go(16,11);assert.equal(t.view(0).town.target,'hall-cloister');assert(cmd(0,'interact').applied);assert.equal(t.view(0).town.district,'garden');assert.equal(t.view(0).town.x,12);assert.equal(t.view(0).town.z,2);assert(t.view(0).town.outdoor);
 assert.equal(t.view(0).town.ticks,before);assert.equal(social.init(db,t,{wall:()=>1000000,mono:()=>clock}).view(0).room,'district:garden');
 go(8,2);go(8,7);assert.equal(t.view(0).town.target,'garden-sundial');assert(!t.view(0).town.sites.find(n=>n.id==='garden-sundial').dialog.includes('eighth'));
 assert(cmd(0,'interact').applied);assert(cmd(0,'interact').applied);assert.equal(t.view(0).town.journal.length,1);assert.equal(t.view(1).town.journal.length,0);
 go(8,13);assert.match(cmd(0,'interact').town.message,/Cloister Gardener: The roots/);go(8,14);go(12,14);assert(cmd(0,'interact').applied);assert.equal(t.view(0).town.journal.length,2);
 const saved=t.view(0);t=init(db,()=>clock+=60);assert.deepEqual(t.view(0),saved);
 go(8,14);go(2,14);go(2,10);assert(cmd(0,'interact').applied);assert.equal(t.view(0).town.district,'archive');assert.equal(t.view(0).town.target,'archive-cloister');assert(cmd(0,'interact').applied);assert.equal(t.view(0).town.district,'garden');
 go(2,14);go(22,14);go(22,10);assert(cmd(0,'interact').applied);assert.equal(t.view(0).town.district,'crypt');assert(cmd(0,'interact').applied);assert.equal(t.view(0).town.district,'garden');go(22,18);go(12,18);go(12,19);assert(cmd(0,'district-exit').applied);assert.equal(t.view(0).town.district,null);assert(Math.abs(t.view(0).town.z-14.5)<.08);assert.equal(t.view(0).town.journal.length,2);
 for(const [id,r] of Object.entries(REGIONS))for(const n of r.sites.filter(n=>n.role==='district-passage'))assert(REGIONS[n.to].sites.some(a=>a.role==='district-passage'&&a.to===id));
 console.log('R48: walked hall–garden–archive–garden–crypt–garden, local dialogue, private idempotent journal, exact restart and original return anchor');
}finally{db.close();}
