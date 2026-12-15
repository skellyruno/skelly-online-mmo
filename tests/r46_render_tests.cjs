'use strict';
const assert=require('node:assert/strict'),{blendPose,shadowMatrix,clearReturnedBelt}=require('../web/asset_renderer.js');
const a=[{translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]}],b=[{translation:[2,0,1],rotation:[0,0,0,-1],scale:[2,1,1]}];
const mid=blendPose(a,b,.5);assert.deepEqual(mid[0].translation,[1,0,.5]);assert.deepEqual(mid[0].scale,[1.5,1,1]);assert(Math.abs(Math.hypot(...mid[0].rotation)-1)<1e-6);assert.equal(mid[0].rotation[3],1);
const m=shadowMatrix(6,5,12),v=[6,2,5,1],p=[0,0,0,0].map((_,i)=>v.reduce((n,x,j)=>n+x*m[j*4+i],0));assert(Math.abs(p[0])<1e-6&&Math.abs(p[1])<1e-6&&Math.abs(p[2])<1&&p[3]===1);
const xyz=new Float32Array([.2,.85,0,.2,1.2,0,.1,.85,.1]),norm=new Float32Array([1,0,0,1,0,0,0,0,1]),joints=new Float32Array([1,0,0,0,1,0,0,0,3,0,0,0]),weights=new Float32Array([1,0,0,0,1,0,0,0,1,0,0,0]);assert.equal(clearReturnedBelt(xyz,norm,joints,weights,'returned_metal_ash'),1);assert(Math.abs(xyz[0]-.232)<1e-6);assert(Math.abs(xyz[3]-.2)<1e-6);assert(Math.abs(xyz[6]-.1)<1e-6);assert.equal(clearReturnedBelt(xyz,norm,joints,weights,'returned_bone'),0);
console.log('R46 render math: shortest-arc crossfade, shadow volume, scoped belt clearance');
