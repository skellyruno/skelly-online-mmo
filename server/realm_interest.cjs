'use strict';
// Adapted from Project Ambrose VisibilitySet (MIT), enter/stay hysteresis.
// Grid keys include room; no candidate position is accepted from a client.
class InterestGrid {
 constructor(cell=8){if(!Number.isFinite(cell)||cell<=0)throw Error('Invalid cell size');this.cell=cell;this.cells=new Map();this.points=new Map();this.visible=new Map();}
 key(p){return JSON.stringify([p.room,Math.floor(p.x/this.cell),Math.floor(p.z/this.cell)]);}
 upsert(id,p){if(!Number.isSafeInteger(id)||typeof p.room!=='string'||!Number.isFinite(p.x)||!Number.isFinite(p.z))throw Error('Invalid interest point');this.remove(id,false);const key=this.key(p);this.points.set(id,{...p,key});if(!this.cells.has(key))this.cells.set(key,new Set());this.cells.get(key).add(id);}
 remove(id,forget=true){const old=this.points.get(id);if(old){const cell=this.cells.get(old.key);cell.delete(id);if(!cell.size)this.cells.delete(old.key);this.points.delete(id);}if(forget){this.visible.delete(id);for(const s of this.visible.values())s.delete(id);}}
 query(id,enter=12,band=3){if(!Number.isFinite(enter)||enter<0||!Number.isFinite(band)||band<0||enter+band>128)throw Error('Invalid visibility range');const p=this.points.get(id),prior=this.visible.get(id)||new Set(),next=new Set();if(!p){this.visible.delete(id);return [];}const reach=enter+band;for(let x=Math.floor((p.x-reach)/this.cell);x<=Math.floor((p.x+reach)/this.cell);x++)for(let z=Math.floor((p.z-reach)/this.cell);z<=Math.floor((p.z+reach)/this.cell);z++){for(const other of this.cells.get(JSON.stringify([p.room,x,z]))||[]){if(other===id)continue;const q=this.points.get(other),limit=prior.has(other)?reach:enter;if((q.x-p.x)**2+(q.z-p.z)**2<=limit*limit)next.add(other);}}this.visible.set(id,next);return [...next].sort((a,b)=>a-b).map(id=>{const {x,z}=this.points.get(id);return {id,x,z};});}
}
module.exports={InterestGrid};
