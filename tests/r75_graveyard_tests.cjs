'use strict';
const assert=require('node:assert/strict');
const {worldLightForMinute,weatherLight,graveyardLight,arenaTheme,woodlandPaths}=require('../web/world3d.js');
let n=0;
for(let m=0;m<1440;m+=5)for(const weather of ['clear','mist','overcast']){
 const base=weatherLight(m,weather),before=JSON.stringify(base),next=graveyardLight(base,'woodland');
 assert.equal(JSON.stringify(base),before); assert.equal(graveyardLight(base,'garden'),base);
 assert(next.key!==base.key);assert.equal(next.day,base.day);assert.equal(next.orb,base.orb);
 assert(next.ambient.every(x=>Number.isFinite(x)&&x>=.46&&x<=1.05));assert(next.fog.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert(next.sky.flat().every(x=>Number.isFinite(x)&&x>=0&&x<=255));assert(next.densityScale>=1&&next.densityScale<=3.5);n++;
}
for(let stage=0;stage<6;stage++){
 const base={...worldLightForMinute(null),key:'ritual-'+stage,ambient:[.9,.85,.8],fog:arenaTheme(stage).floor.map(x=>x/255),densityScale:.5};
 const next=graveyardLight(base,'ritual');assert(next.ambient.every((x,i)=>x<base.ambient[i]&&x>=.46));assert(next.densityScale>.5);assert(next.key.includes(String(stage)));n++;
}
assert.equal(new Set(Array.from({length:6},(_,i)=>JSON.stringify(arenaTheme(i).accent))).size,6);
console.log(`R75: ${n} regional lighting profiles; bounded fog, preserved day/weather, untouched non-target scenes, distinct spell palettes.`);
