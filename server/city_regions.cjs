'use strict';
// Durable district positions overlay the original settlement checkpoint.
// Each room has its own collision map, landmarks, and return anchor.
const master=(id,name,path,x,z,dialog,color)=>({id:'master-'+id,name,role:'academy',path,x,z,dialog,color});
const REGIONS={
 hall:{name:'Academy · Hall of Seven Paths',chapter:10,width:19,height:15,entrance:'academy',spawn:[9,12],style:'hall',blocks:[[4,5],[14,5],[4,9],[14,9]],sites:[
  master('necromancy','The Bone Archivist','necromancy',3,3,'Death is not a debt to escape. It is a language to understand.',0),
  master('celestial','The Dawn Custodian','celestial',7,3,'Let mercy govern judgment.',1),
  master('abyssal','The Veiled Oracle','abyssal',11,3,'Every forbidden answer exacts a price.',2),
  master('elemental','The Ember Warden','elemental',15,3,'Fire remembers the shape of water.',1),
  master('martial','The Iron Pilgrim','martial',3,7,'The first victory is over your own impatience.',0),
  master('illusion','The Mirror Sage','illusion',15,7,'What you see is not always what remains.',2),
  master('resonance','The Silent Conductor','resonance',9,6,'Listen until silence becomes music.',2),
  {id:'hall-registrar',name:'Academy Registrar',role:'academy',x:9,z:10,dialog:'Begin your studies, or return when your trials are complete.',color:0},
  {id:'district-exit',name:'Lantern Square',role:'district-exit',x:9,z:13,dialog:'Return to the academy entrance.'}
 ]},
 archive:{name:'Archive of Echoes · Library',chapter:11,width:17,height:15,entrance:'art-archive',spawn:[8,12],style:'archive',blocks:[[3,4],[4,4],[5,4],[11,4],[12,4],[13,4],[3,8],[4,8],[5,8],[11,8],[12,8],[13,8]],sites:[
  {id:'archive-librarian',name:'The Inkbound Librarian',role:'academy',x:8,z:8,dialog:'Seven shelves were sealed after the last bell tolled. One folio is missing; its dust outlines a name nobody remembers.',color:2},
  {id:'sealed-folio',name:'The Sealed Folio',role:'trial',x:8,z:2,dialog:'A forbidden text opens the Chamber of Ink.'},
  {id:'district-exit',name:'Lantern Square',role:'district-exit',x:8,z:13,dialog:'Return to the Archive entrance.'}
 ]},
 crypt:{name:'Under Skellyville · Catacombs',chapter:12,width:19,height:19,entrance:'ossuary-gate',spawn:[9,16],style:'crypt',blocks:[...Array.from({length:6},(_,i)=>[5+i,9]),...Array.from({length:6},(_,i)=>[5+i,5]),[4,12],[14,12],[4,3],[14,3]],sites:[
  {id:'crypt-keeper',name:'The Grave Lantern',role:'academy',x:9,z:14,dialog:'The stones are older than the streets above. Some bear fresh scratches. Someone has been ringing the bells beneath the city, yet no living hand is near them.',color:0},
  {id:'bell-gate',name:'The Bell Below',role:'trial',x:3,z:6,dialog:'Follow the tolling into the buried bell chamber.'},
  {id:'nameless-gate',name:'The Nameless Reliquary',role:'trial',x:15,z:3,dialog:'The final seal opens only after the Bell Below is silenced.'},
  {id:'district-exit',name:'Lantern Square',role:'district-exit',x:9,z:17,dialog:'Ascend to the Ossuary Gate.'}
 ]}
};
const entry=Object.fromEntries(Object.entries(REGIONS).map(([k,r])=>[r.entrance,k]));
const tileCache=new WeakMap();
function tiles(r){if(tileCache.has(r))return tileCache.get(r);const result=Array.from({length:r.width*r.height},(_,i)=>{const x=i%r.width,z=Math.floor(i/r.width);return +(x>0&&z>0&&x<r.width-1&&z<r.height-1&&!r.blocks.some(([a,b])=>a===x&&b===z));});tileCache.set(r,Object.freeze(result));return result;}
function clear(r,x,z){const t=tiles(r);return [-.18,.18].every(dx=>[-.18,.18].every(dz=>{const a=Math.round(x+dx),b=Math.round(z+dz);return a>=0&&b>=0&&a<r.width&&b<r.height&&t[b*r.width+a];}));}
function init(db){
 db.exec('CREATE TABLE IF NOT EXISTS city_region_v1(player INTEGER PRIMARY KEY REFERENCES players(id),region TEXT NOT NULL,x REAL NOT NULL,z REAL NOT NULL,ticks INTEGER NOT NULL CHECK(ticks>=0));');
 const get=id=>db.prepare('SELECT region,x,z,ticks FROM city_region_v1 WHERE player=?').get(id)||null;
 const put=(id,p)=>db.prepare('INSERT INTO city_region_v1 VALUES (?,?,?,?,?) ON CONFLICT(player) DO UPDATE SET region=excluded.region,x=excluded.x,z=excluded.z,ticks=excluded.ticks').run(id,p.region,p.x,p.z,p.ticks);
 function view(id,base){
  const p=get(id);if(!p)return {...base,district:null,door:entry[base.target]||null};
  const r=REGIONS[p.region];if(!r||!clear(r,p.x,p.z)||!Number.isSafeInteger(p.ticks))throw Error('Invalid city region checkpoint');
  const target=r.sites.filter(n=>Math.hypot(p.x-n.x,p.z-n.z)<=1.15).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];
  return {...base,interior:true,district:p.region,districtName:r.name,chapter:r.chapter,width:r.width,height:r.height,tiles:tiles(r),buildings:[],sites:r.sites.map(n=>({...n,available:true})),target:target?.id||'',x:p.x,z:p.z,spawn:r.spawn,ticks:p.ticks,door:null,message:target?.dialog||'Explore '+r.name};
 }
 function command(id,base,c){
  const p=get(id);
  if(!p){
   if(c.op!=='district-enter')return null;
   const k=!base.interior&&entry[base.target];if(!k)return {applied:false,message:'Approach a district entrance.'};
   const r=REGIONS[k];put(id,{region:k,x:r.spawn[0],z:r.spawn[1],ticks:0});return {applied:true,message:'Entered '+r.name};
  }
  const r=REGIONS[p.region],v=view(id,base);
  if(c.op==='district-exit'&&v.target==='district-exit'){db.prepare('DELETE FROM city_region_v1 WHERE player=?').run(id);return {applied:true,message:'Returned to Lantern Square.'};}
  if(c.op==='step'){
   if(p.ticks>=2147483000)throw Error('District tick limit');
   const speed=c.dx&&c.dz?.065:.09;
   if(clear(r,p.x+c.dx*speed,p.z))p.x+=c.dx*speed;
   if(clear(r,p.x,p.z+c.dz*speed))p.z+=c.dz*speed;
   p.ticks++;put(id,p);return {applied:true,message:view(id,base).message};
  }
  return {applied:false,message:'Use the marked landmark or exit the district.'};
 }
 return {get,view,command};
}
module.exports={REGIONS,tiles,clear,init};
