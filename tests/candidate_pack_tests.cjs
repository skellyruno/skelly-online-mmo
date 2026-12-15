'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{parse}=require('../web/asset_renderer.js');
const raw=fs.readFileSync(process.argv[2],'utf8'),pack=JSON.parse(raw.slice(raw.indexOf('=')+1,raw.lastIndexOf(';')));
let models=0,clips=0,animated=0;
for(const [name,b64] of Object.entries(pack.models)){
 const model=parse(Buffer.from(b64,'base64'));models++;
 for(const p of model.doc.meshes[0].primitives){const pos=model.read(p.attributes.POSITION),ix=model.read(p.indices);assert(pos.every(Number.isFinite),name);assert(ix.every(i=>i<pos.length/3),name);}
 for(const [clip,{duration}] of Object.entries(model.clips)){clips++;assert(duration>0);const a=model.palette(clip,0,false),b=model.palette(clip,duration*.43,false);assert(a.every(Number.isFinite)&&b.every(Number.isFinite),name+' '+clip);if(a.some((v,i)=>Math.abs(v-b[i])>1e-5))animated++;}
}
assert(animated>0);assert.equal(Object.keys(pack.audio).length,41);console.log(`${models} runtime model candidates, ${clips} clips evaluated, ${animated} changing palettes; 41 original spell recordings`);
