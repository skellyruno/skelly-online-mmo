'use strict';
const assert=require('node:assert/strict');const {greenMoonEnabled,greenMoonLight,greenMoonSky,moonArenaProps,worldLightForMinute}=require('../web/world3d.js');
assert(!greenMoonEnabled(0));assert.deepEqual(moonArenaProps(0),[]);globalThis.SKELL_CANDIDATES={qualification:{r3GreenMoon:true}};
assert(greenMoonEnabled(0));for(let s=1;s<6;s++){assert(!greenMoonEnabled(s));assert.deepEqual(moonArenaProps(s),[])}
const props=moonArenaProps(0);assert.equal(props.length,5);assert.equal(props.filter(p=>p.id==='gothic_weathered_angel_statue').length,2);assert.equal(props.filter(p=>p.id==='gothic_castle_belltower_spire').length,3);for(const p of props){assert(p.z<0);assert(p.scale>0)}
for(let minute=0;minute<1440;minute+=5){const base=worldLightForMinute(minute),old=JSON.stringify(base),v=greenMoonLight(base);assert.equal(JSON.stringify(base),old);assert(v.key.endsWith(':green-moon'));assert(v.ambient.every(x=>Number.isFinite(x)&&x>=.38&&x<=1.10));assert(v.fog.every(Number.isFinite));assert(v.densityScale<=3.5);assert(v.orb.color[1]>v.orb.color[0]&&v.orb.color[1]>v.orb.color[2]);}
assert(greenMoonSky().includes('data:image/svg+xml'));delete globalThis.SKELL_CANDIDATES;assert(!greenMoonEnabled(0));console.log('R3: opt-in legacy fallback, 5 scenic props, 288 finite lighting profiles passed.');
