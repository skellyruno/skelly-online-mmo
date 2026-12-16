'use strict';
const assert=require('node:assert/strict'),{ritualCameraSpring}=require('../web/world3d.js'),{ritualVoiceSpec}=require('../web/expedition_offline.js');
const target=[1,3,-4],p=[0,0,0],v=[0,0,0];
for(let i=0;i<240;i++)ritualCameraSpring(p,v,target,1/60);
assert(Math.hypot(...p.map((n,i)=>n-target[i]))<.01);assert(p.every(Number.isFinite));assert(v.every(Number.isFinite));
const p2=[0,0,0],v2=[0,0,0];for(let i=0;i<120;i++)ritualCameraSpring(p2,v2,target,1/30);assert(Math.hypot(...p.map((n,i)=>n-p2[i]))<.01);
const names=['grave-host','sun-crown','void-serpent','storm-phoenix','iron-colossus','mirror-wraith','choir-of-echoes'];const distinct=new Set();
for(const artId of names){const r=ritualVoiceSpec({type:'attack',artId});distinct.add(JSON.stringify(r));assert.equal(r.length,4);for(const x of r){assert(x.frequency>=20&&x.end>=20);assert(x.gain<=.1);assert(x.delay+x.duration<=2.2);}}
assert.equal(distinct.size,7);assert.deepEqual(ritualVoiceSpec({type:'pass'}),[]);assert(ritualVoiceSpec({type:'heal'}).length>0);
console.log('Ritual presentation: stable bounded camera spring at 30/60 Hz, seven distinct spell timbres and cue timing');
