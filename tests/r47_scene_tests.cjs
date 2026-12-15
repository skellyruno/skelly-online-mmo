'use strict';
const assert=require('node:assert/strict'),{cinematicEnvelope,districtPatrol,spellCameraProfile}=require('../web/world3d.js'),{REGIONS,tiles}=require('../server/city_regions.cjs');
for(let i=0;i<=100;i++){const q=i/100,e=cinematicEnvelope(q);for(const n of Object.values(e))assert(Number.isFinite(n)&&n>=0&&n<=1);}
assert(cinematicEnvelope(.20).invoke>.8);assert(cinematicEnvelope(.40).reveal>.9);assert(cinematicEnvelope(.79).impact>.99);assert(cinematicEnvelope(1).reveal===0);assert(cinematicEnvelope(1).tail===0);
for(const [district,r] of Object.entries(REGIONS)){const s={...r,district,tiles:tiles(r)};for(let i=0;i<600;i++){const a=districtPatrol(s,i*.15);assert.equal(a.length,district==='crypt'?0:2);for(const n of a){assert(Number.isFinite(n.heading));for(const dx of [-.2,.2])for(const dz of [-.2,.2])assert(s.tiles[Math.round(n.z+dz)*s.width+Math.round(n.x+dx)]);assert(!r.sites.some(p=>Math.hypot(p.x-n.x,p.z-n.z)<1.05));}}const bad={...s,tiles:s.tiles.map(()=>0)};assert.equal(districtPatrol(bad,0).length,0);}
console.log('R47: 101 bounded cinematic envelopes; 3,600 district time samples; all decorative routes avoid obstacles and quest landmarks');

const arts=['grave-host','sun-crown','void-serpent','storm-phoenix','iron-colossus','mirror-wraith','choir-of-echoes'];assert.equal(new Set(arts.map(a=>JSON.stringify(spellCameraProfile(a)))).size,7);for(const a of arts)for(const n of spellCameraProfile(a))assert(Number.isFinite(n)&&n>=0&&n<=2.1);
