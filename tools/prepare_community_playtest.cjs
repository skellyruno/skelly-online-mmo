'use strict';
// Test-only fixture: earn every resource using the real server rules, starting empty.
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{provision}=require('../server/zone.cjs'),{init}=require('../server/settlement.cjs');
const fs=require('node:fs');const filename=process.argv[2];if(!filename||fs.existsSync(filename))throw Error('Use a new temporary database path');
const db=new DatabaseSync(filename);try{db.exec('PRAGMA foreign_keys=ON');const tokens=provision(db);let now=0;const town=init(db,()=>now);
function step(id,op,params={}){now+=50;const r=town.command(id,{sequence:town.view(id).sequence+1,op,...params});assert.equal(r.status,200);return r;}
function go(id,x,z){for(let i=0;i<800;i++){const v=town.view(id).town,dx=x-v.x,dz=z-v.z;if(Math.hypot(dx,dz)<.12)return;step(id,'step',{dx:Math.abs(dx)>.06?Math.sign(dx):0,dz:Math.abs(dz)>.06?Math.sign(dz):0});}throw Error('blocked');}
for(const id of [0,1]){go(id,11,9.7);assert(step(id,'interact').applied);go(id,3,9);assert(step(id,'interact').applied);go(id,11,9.7);go(id,20,9);assert(step(id,'interact').applied);go(id,11,9.7);go(id,14,13);assert(step(id,'interact').applied);go(id,id===0?10.1:11.9,9.65);assert.equal(town.view(id).town.target,'guide');}
if(process.argv[3]==='day')require('../server/social.cjs').init(db,town,{wall:()=>Date.now()-17.5*60*1000});
// Return credentials only through subprocess stdout; never save in source or screenshots.
console.log(JSON.stringify({tokens}));}finally{db.close();}
