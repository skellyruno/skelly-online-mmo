'use strict';
// Server-owned settlement snapshots. No offline save ingestion or client-controlled clocks.
const {createSettlement}=require('../web/settlement.js'),academy=require('./academy.cjs'),city=require('./city_regions.cjs');
const {performance}=require('node:perf_hooks');
const LIMIT=2147483000;
function init(db,clock=()=>performance.now()){
 db.exec(`CREATE TABLE IF NOT EXISTS settlement_v1(player INTEGER PRIMARY KEY REFERENCES players(id), sequence INTEGER NOT NULL CHECK(sequence BETWEEN 0 AND 2147483000), checkpoint TEXT NOT NULL);`);
 const insert=db.prepare('INSERT OR IGNORE INTO settlement_v1 VALUES (?,0,?)');
 for(const p of db.prepare('SELECT id FROM players').all())insert.run(p.id,JSON.stringify(createSettlement().checkpoint()));
 const load=db.prepare('SELECT sequence,checkpoint FROM settlement_v1 WHERE player=?'), write=db.prepare('UPDATE settlement_v1 SET sequence=?, checkpoint=? WHERE player=?');
 const last=new Map(),districts=city.init(db);
 function read(id){const row=load.get(id),town=createSettlement();if(!row||!town.restore(JSON.parse(row.checkpoint)))throw Error('Invalid server settlement checkpoint');return {town,sequence:row.sequence};}
 function standings(s){return {keepers:20*(Number(s.lit)+Number(s.projects.hall)),artisans:20*(Number(s.house)+Number(s.projects.spire)),wardens:20*Number(s.projects.watchtower)};}
 function view(id){const {town,sequence}=read(id),s=town.snapshot();s.message='Server progress synchronized.';const regional={keepers:0,artisans:0,wardens:0,restoredProperties:0};for(const p of db.prepare('SELECT player FROM settlement_v1').all()){const v=read(p.player).town.snapshot();for(const [k,n] of Object.entries(standings(v)))regional[k]+=n;regional.restoredProperties+=Number(v.lit)+Number(v.house)+Object.values(v.projects).filter(Boolean).length;}return {sequence,town:districts.view(id,academy.decorate(s)),standing:standings(s),regional};}
 function command(id,c){
  if(!c||typeof c!=='object'||Array.isArray(c)||!Number.isSafeInteger(c.sequence)||c.sequence<1||c.sequence>LIMIT)return {status:400,error:'invalid sequence'};
  const keys=Object.keys(c).sort().join(',');
  const movement=c.op==='step'&&keys==='dx,dz,op,sequence'&&[-1,0,1].includes(c.dx)&&[-1,0,1].includes(c.dz);
  const simple=['interact','enter','exit','district-enter','district-exit'].includes(c.op)&&keys==='op,sequence';
  const keyed=keys==='key,op,sequence'&&((['craft','trade','furnish','dialogue','quest-accept','quest-turnin'].includes(c.op)&&typeof c.key==='string'&&c.key.length<=32)||(c.op==='claim'&&Number.isSafeInteger(c.key)&&c.key>0&&c.key<=LIMIT));
  if(!movement&&!simple&&!keyed)return {status:400,error:'invalid settlement command'};
  const {town,sequence}=read(id);
  if(c.sequence!==sequence+1)return {status:409,error:'sequence mismatch',sequence};
  const now=clock();if(last.has(id)&&now-last.get(id)<50)return {status:429,error:'one command per 50ms'};
  // Single synchronous transaction under the existing exclusive zone writer lock.
  // An action (even rejected by game rules) consumes one fixed simulation step.
  db.exec('BEGIN IMMEDIATE');try{
   const district=districts.command(id,academy.decorate(town.snapshot()),c);
   if(district){if(write.run(c.sequence,JSON.stringify(town.checkpoint()),id).changes!==1)throw Error('missing settlement player');db.exec('COMMIT');last.set(id,now);const next=view(id);next.town.message=district.message;return {status:200,applied:district.applied,...next};}
   if(!town.step(movement?c.dx:0,movement?c.dz:0)){db.exec('ROLLBACK');return {status:507,error:'settlement tick limit'};}
   const applied=movement||town.action(c.op,c.key);
   const cp=town.checkpoint(),encoded=JSON.stringify(cp),verify=createSettlement();if(!verify.restore(cp))throw Error('invalid generated settlement state');
   if(write.run(c.sequence,encoded,id).changes!==1)throw Error('missing settlement player');db.exec('COMMIT');last.set(id,now);
   const next=view(id);next.town.message=town.snapshot().message;return {status:200,applied,...next};
  }catch(err){if(db.isTransaction)db.exec('ROLLBACK');throw err;}
 }
 function contributeWaystone(id){
  if(!db.isTransaction)throw Error('Waystone requires transaction');
  const {town,sequence}=read(id),cp=town.checkpoint();
  if(districts.get(id)||cp.interior||!cp.quest||town.snapshot().target!=='guide')return false;
  const cost={timber:2,stone:2,echo:1};
  if(Object.entries(cost).some(([k,n])=>cp.items[k]<n))return false;
  for(const [k,n] of Object.entries(cost))cp.items[k]-=n;
  const verify=createSettlement();if(!verify.restore(cp))throw Error('Invalid waystone debit');
  if(write.run(sequence,JSON.stringify(cp),id).changes!==1)throw Error('missing contributor');return true;
 }
 // Server-internal credit only; callers must debit verified wilderness materials atomically.
 function creditWilderness(id,reward){
  if(!db.isTransaction)throw Error('Wilderness exchange requires transaction');
  const {town,sequence}=read(id),cp=town.checkpoint();
  if(districts.get(id)||cp.interior||!cp.quest||town.snapshot().target!=='market')return false;
  if(Object.entries(reward).some(([k,n])=>!['timber','stone','echo'].includes(k)||!Number.isSafeInteger(n)||n<1||n>3||cp.items[k]+n>99))return false;
  for(const [k,n] of Object.entries(reward))cp.items[k]+=n;
  const verify=createSettlement();if(!verify.restore(cp))throw Error('Invalid wilderness credit');
  if(write.run(sequence,JSON.stringify(cp),id).changes!==1)throw Error('Missing settlement player');
  return true;
 }
 function location(id){const {town}=read(id),s=town.snapshot(),d=districts.get(id);return {town:{district:d?.region||null,interior:!!d||s.interior,x:d?.x??s.x,z:d?.z??s.z},standing:standings(s)};}
 return {view,command,contributeWaystone,creditWilderness,location};
}
module.exports={init};
