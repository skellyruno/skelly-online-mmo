'use strict';
const assert=require('node:assert/strict');const {r2ArtPlacements}=require('../web/world3d.js'),{REGIONS,tiles}=require('../server/city_regions.cjs');
let checks=0;
for(const [id,r] of Object.entries(REGIONS)){
 const s={...r,district:id,tiles:tiles(r)},original=JSON.stringify(s),p=r2ArtPlacements(s);
 assert.equal(JSON.stringify(s),original);assert.equal(p.length,id==='woodland'?4:id==='cathedral'?1:0);
 for(const a of p){for(let z=0;z<r.height;z++)for(let x=0;x<r.width;x++){if(s.tiles[z*r.width+x]){assert(a.maxX<x-.5||a.minX>x+.5||a.maxZ<z-.5||a.minZ>z+.5);checks++;}}for(const n of r.sites)assert(n.x<a.minX||n.x>a.maxX||n.z<a.minZ||n.z>a.maxZ);}
 const allWalkable={...s,tiles:s.tiles.map(()=>1)};assert(r2ArtPlacements(allWalkable).every(a=>a.maxZ<-.5));
}
assert.deepEqual(r2ArtPlacements(null),[]);assert.deepEqual(r2ArtPlacements({width:3,height:3,tiles:[]}),[]);
console.log('R2 authored decoration placement: '+checks+' walkable tile separation checks; existing landmarks clear; fallback on changed collision map.');
