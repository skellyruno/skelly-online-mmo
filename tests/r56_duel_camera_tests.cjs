'use strict';
const assert=require('node:assert/strict'),{duelCameraPlan}=require('../web/world3d.js');
const arts=['grave-host','ossuary','sun-crown','void-serpent','storm-phoenix','iron-colossus','mirror-wraith','choir-of-echoes','pulse','mend'];
const phase=q=>q<.26?'invocation':q<.69?'reveal':q<.93?'impact':'formation-return';
let cases=0;
for(const a of arts)for(const aspect of [.45,.51,.8,1.2,1.58,2.4,3])for(const src of [[1.25,7.05],[6,8.05],[10.75,7.05],[6,2.15]])for(const dst of [[1.25,3.15],[6,2.15],[10.75,3.15],src])for(const boss of [false,true])for(let i=0;i<=100;i++){
 const q=i/100,p=duelCameraPlan(src,dst,q,a,aspect,boss);cases++;
 const expected=phase(q)==='reveal'?(arts.indexOf(a)<8?'summon-reveal':'spell-flight'):phase(q);assert.equal(p.name,expected);
 if(q>=.93){assert.equal(p.eye,null);assert.equal(p.target,null);continue;}
 assert(p.eye.every(Number.isFinite)&&p.target.every(Number.isFinite));
 assert(p.eye[0]>=-1.8&&p.eye[0]<=13.8&&p.eye[2]>=-.55&&p.eye[2]<=11.9);
 assert(Math.hypot(p.eye[0]-p.target[0],p.eye[2]-p.target[2])>1);
}
assert.equal(duelCameraPlan([6,8],[6,2],NaN,'pulse',NaN).name,'invocation');
const src=[4.2,8],dst=[7,2.5];assert.equal(new Set(arts.slice(0,8).filter(a=>a!=='ossuary').map(a=>JSON.stringify(duelCameraPlan(src,dst,.45,a)))).size,7);
console.log(`R56: ${cases} finite, bounded directed-camera cases; seven distinct signature reveal profiles; self-target support and phase transitions`);
