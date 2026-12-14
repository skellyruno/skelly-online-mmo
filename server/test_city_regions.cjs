'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),city=require('./city_regions.cjs'),settlement=require('./settlement.cjs'),ritual=require('./ritual_combat.cjs'),social=require('./social.cjs'),{createSettlement}=require('../web/settlement.js');
const db=new DatabaseSync(':memory:');
try{
 db.exec('CREATE TABLE players(id INTEGER PRIMARY KEY);INSERT INTO players VALUES (0),(1);PRAGMA foreign_keys=ON;');let clock=0,t=settlement.init(db,()=>clock+=60);
 const cmd=(id,op,extra={})=>t.command(id,{op,sequence:t.view(id).sequence+1,...extra});
 const go=(id,x,z)=>{for(let i=0;i<500;i++){const s=t.view(id).town,dx=x-s.x,dz=z-s.z;if(Math.abs(dx)<=.07&&Math.abs(dz)<=.07)return;assert.equal(cmd(id,'step',{dx:Math.abs(dx)>.07?Math.sign(dx):0,dz:Math.abs(dz)>.07?Math.sign(dz):0}).status,200);}throw Error('Blocked route '+x+','+z);};
 assert.equal(cmd(0,'district-enter').applied,false);
 go(0,11,14.5);assert.equal(cmd(0,'district-enter').applied,true);assert.equal(t.view(0).town.district,'hall');assert.equal(t.view(1).town.district,null);
 assert.equal(cmd(0,'district-exit').applied,true);assert.equal(t.view(0).town.district,null);
 assert.equal(cmd(0,'district-enter').applied,true);go(0,9,10);assert.equal(t.view(0).town.target,'hall-registrar');
 const r=ritual.init(db,t),c=(action,extra={})=>r.command(0,{action,sequence:(r.view(0).character?.seq||0)+1,...extra});
 assert.equal(c('enroll',{name:'Test Returned',robe:'ash',path:'resonance'}).status,200);
 go(0,9,6);assert.equal(c('lesson').status,200);
 const saved=t.view(0);t=settlement.init(db,()=>clock+=60);assert.deepEqual(t.view(0),saved);
 const ss=social.init(db,t,{wall:()=>1000000,mono:()=>clock});assert.equal(ss.view(0).room,'district:hall');assert.equal(ss.view(1).presence.length,0);
 go(0,9,13);assert.equal(cmd(0,'district-exit').applied,true);assert(Math.abs(t.view(0).town.z-14.5)<.08);
 for(const [id,region] of Object.entries(city.REGIONS)){
  const tiles=city.tiles(region),seen=new Set(),q=[region.spawn];while(q.length){const [x,z]=q.shift(),k=z*region.width+x;if(x<0||z<0||x>=region.width||z>=region.height||seen.has(k)||!tiles[k])continue;seen.add(k);q.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);}
  for(const n of region.sites)assert(seen.has(n.z*region.width+n.x),id+':'+n.id);
 }
 assert.equal(ritual.STAGES.length,6);assert.equal(Object.keys(ritual.ARTS).length,36);
 console.log('City regions: physical entry, walkable hall, master lesson, exact persisted position, room isolation, return anchor and all landmark connectivity');
}finally{db.close();}
