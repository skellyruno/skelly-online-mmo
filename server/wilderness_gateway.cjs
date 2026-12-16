'use strict';
// Opt-in same-origin transport, fixed local upstream and durable absolute progress.
// Town and wilderness retain independent simulation journals. No transferable tokens.
const http=require('node:http'),fs=require('node:fs');
const {configuration}=require('./expedition_rewards.cjs');
const MATERIALS=['Warden Bone','Warden Sigil','Stalker Fang','Stalker Veil','Sentinel Shard','Sentinel Rune'];
const LOCATIONS=['Lantern Crossroads','Ashen Crossing','Hollow Gate','North Shrine','Sunken Shrine','Silent Shrine'];
const LOOT=['Hollowwood Seal','Ashen Mantle','Guardian Crest'];
const MAX_TICK=1728000, MAX_BYTES=16384;
const bounded=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
function init(db){
 db.exec(`CREATE TABLE IF NOT EXISTS wilderness_progress_v1 (
 player INTEGER PRIMARY KEY REFERENCES players(id), world_id TEXT NOT NULL,
 tick INTEGER NOT NULL, progress TEXT NOT NULL);`);
}
function read(db,id){
 const r=db.prepare('SELECT progress FROM wilderness_progress_v1 WHERE player=?').get(id);
 return r?JSON.parse(r.progress):null;
}
function normalize(v,id){
 const w=v?.living,s=v?.state;
 if(v?.version!==1||v.self!==id||!Array.isArray(s)||s.length!==37||!s.every(Number.isSafeInteger)||
 !w||w.continuous!==true||typeof w.worldId!=='string'||!/^[a-f0-9]{32}$/.test(w.worldId)||
 !bounded(w.tick,MAX_TICK)||s[0]!==w.tick||!bounded(w.clears,w.tick)||
 !bounded(w.xp,MAX_TICK*200)||!bounded(w.level,27)||w.level<1||
 !Array.isArray(w.guardKills)||w.guardKills.length!==3||!w.guardKills.every(n=>bounded(n,w.tick))||
 !Array.isArray(w.materials)||w.materials.length>6||
 !Array.isArray(w.discoveries)||w.discoveries.length>6||
 !Array.isArray(w.loot)||w.loot.length>3)throw Error('Invalid continuous world snapshot');
 const materials={};
 for(const d of w.materials){
  if(!d||!MATERIALS.includes(d.name)||Object.hasOwn(materials,d.name)||!bounded(d.quantity,w.tick)||!d.quantity)throw Error('Invalid material total');
  materials[d.name]=d.quantity;
 }
 for(let j=0;j<3;j++)if((materials[MATERIALS[2*j]]||0)+(materials[MATERIALS[2*j+1]]||0)!==w.guardKills[j])throw Error('Material totals inconsistent');
 const discoveries=w.discoveries.map(d=>d?.name);
 if(discoveries.some(n=>!LOCATIONS.includes(n))||new Set(discoveries).size!==discoveries.length)throw Error('Invalid discovery totals');
 const loot=w.loot.map(d=>d?.name);
 const expected=LOOT.filter((_,i)=>w.clears>=[1,3,6][i]);
 if(JSON.stringify(loot)!==JSON.stringify(expected))throw Error('Invalid equipment milestones');
 const xp=150*w.clears+20*w.guardKills.reduce((a,b)=>a+b,0)+25*discoveries.length;
 const allowed=w.clears>=6?27:w.clears>=3?18:w.clears>=1?9:3;
 if(w.xp!==xp||w.level!==Math.min(allowed,1+Math.floor(xp/50)))throw Error('Invalid XP totals');
 const attackBonus=w.clears>=6?6:w.clears>=3?4:w.clears>=1?2:0;
 if(w.attackBonus!==attackBonus)throw Error('Invalid attack bonus');
 return {worldId:w.worldId,tick:w.tick,xp,clears:w.clears,level:w.level,attackBonus,guardKills:[...w.guardKills],materials,discoveries,loot};
}
function save(db,id,p){
 db.exec('BEGIN IMMEDIATE');
 try{
  const old=read(db,id);
  if(old&&(old.worldId!==p.worldId||old.tick>p.tick||old.xp>p.xp||old.clears>p.clears||
      old.guardKills.some((n,i)=>n>p.guardKills[i])||old.discoveries.some(n=>!p.discoveries.includes(n))||
      Object.entries(old.materials).some(([n,q])=>q>(p.materials[n]||0))))throw Error('World identity changed or progress rolled back');
  if(old&&old.tick===p.tick&&JSON.stringify(old)!==JSON.stringify(p))throw Error('Conflicting progress at same tick');
  db.prepare('INSERT INTO wilderness_progress_v1 VALUES (?,?,?,?) ON CONFLICT(player) DO UPDATE SET tick=excluded.tick,progress=excluded.progress').run(id,p.worldId,p.tick,JSON.stringify(p));
  db.exec('COMMIT');return p;
 }catch(e){db.exec('ROLLBACK');throw e;}
}
function upstream(c,id,route,body){
 const data=body===undefined?null:JSON.stringify(body);
 return new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port:c.port,path:route,method:data===null?'GET':'POST',agent:false,
   headers:{Authorization:'Bearer '+c.tokens[id],...(data===null?{}:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(data)})}},res=>{
    const chunks=[];let size=0;
    res.on('data',b=>{size+=b.length;if(size>MAX_BYTES){req.destroy(Error('Upstream response too large'));res.destroy();}else chunks.push(b);});
    res.on('error',reject);res.on('aborted',()=>reject(Error('Upstream aborted')));
    res.on('end',()=>{try{resolve({status:res.statusCode,data:JSON.parse(Buffer.concat(chunks).toString('utf8'))});}catch(e){reject(e);}});
   });
  const timer=setTimeout(()=>req.destroy(Error('Upstream timed out')),2000);
  req.on('error',reject);req.on('close',()=>clearTimeout(timer));req.end(data);
 });
}
function service(db,config){
 init(db);
 const c=configuration(config),enabled=!!(c&&config.bridge===true);
 const preview=enabled?fs.readFileSync(config.previewPath):null;
 if(preview&&(!preview.length||preview.length>8000000))throw Error('Invalid wilderness preview');
 const pending=new Set();
 async function request(id,route,body){
  if(!enabled)return {status:503,data:{error:'Wilderness gateway disabled'}};
  if(!['/layout','/state','/input','/sync'].includes(route)||(route==='/input')!==(body!==undefined))return {status:400,data:{error:'Invalid wilderness route'}};
  if(route==='/input'&&(!body||Object.keys(body).sort().join(',')!=='input,sequence'||!bounded(body.sequence,2147483647)||!body.sequence||!Array.isArray(body.input)||body.input.length!==6||!body.input.every((n,i)=>Number.isInteger(n)&&(i<2?[-1,0,1].includes(n):[0,1].includes(n)))))return {status:400,data:{error:'Invalid wilderness input'}};
  if(pending.has(id))return {status:429,data:{error:'One wilderness request per account'}};
  pending.add(id);
  try{
   const r=await upstream(c,id,route==='/sync'?'/state':route,body);
   if(r.status!==200)return {status:r.status>=400&&r.status<=599?r.status:502,data:{error:'Wilderness request rejected'}};
   if(route==='/layout'){
    const m=r.data;
    if(m?.width!==43||m.height!==33||!Array.isArray(m.tiles)||m.tiles.length!==1419)return {status:502,data:{error:'Wrong wilderness region'}};
   }else{
    const p=normalize(r.data,id);
    if(route==='/sync')return {status:200,data:{self:id,progress:save(db,id,p)}};
    // Reject an already-linked account being silently redirected to another world.
    const old=read(db,id);
    if(old&&(old.worldId!==p.worldId||old.tick>p.tick))return {status:409,data:{error:'Wilderness identity or checkpoint changed'}};
   }
   return r;
  }catch{return {status:503,data:{error:'Wilderness unavailable or progress verification failed'}};}
  finally{pending.delete(id);}
 }
 return {enabled,preview,request,view:id=>read(db,id)};
}
module.exports={init,read,normalize,save,service};
