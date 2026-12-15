'use strict';
const assert=require('node:assert/strict');const {nextBossTransition,bossFrame}=require('../web/world3d.js');
const room=(phase,id='a',events=[])=>({id,bossPhase:phase,enemy:{role:'boss'},events});
let t=nextBossTransition(null,room(2),100,2);assert.equal(bossFrame(t,100).phase,2);assert(!bossFrame(t,100).active);
t=nextBossTransition(t,room(1,'b'),110,2);assert.equal(bossFrame(t,110).phase,1);
const events=[{type:'enemy'},{type:'support'},{type:'attack'}];
t=nextBossTransition(t,room(2,'b',events),111,2);assert.equal(t.start,115);
assert.equal(bossFrame(t,114.99).phase,1);assert(!bossFrame(t,114.99).active);assert.equal(bossFrame(t,115).phase,2);assert(bossFrame(t,115).morph);
assert.equal(nextBossTransition(t,room(2,'b'),116,2),t);assert(!bossFrame(t,118).active);assert.equal(bossFrame(t,118).phase,2);
assert(!bossFrame(t,115,true).active);assert.equal(bossFrame(t,115,true).phase,2);assert.equal(bossFrame(t,114,true).phase,1);
t=nextBossTransition(t,room(3,'b'),120,2);assert(bossFrame(t,120).active);assert(!bossFrame(t,120).morph);
let cases=0;for(let p=1;p<=3;p++)for(let q=p;q<=3;q++){const a=nextBossTransition(nextBossTransition(null,room(p),0,2),room(q),1,2);for(let i=-100;i<500;i++){const f=bossFrame(a,1+i/100);assert(Number.isFinite(f.scale)&&f.energy>=0&&f.energy<=1);assert(f.phase===p||f.phase===q);cases++;}}
assert.equal(bossFrame(nextBossTransition(t,null,200,2),200).phase,1);
console.log('R72 boss transition: first snapshot, room reset, deferred morph, duplicate snapshot, phase 3, reduced motion, '+cases+' finite samples passed');
