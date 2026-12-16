'use strict';
// Durable district positions overlay the original settlement checkpoint.
// Each room has its own collision map, landmarks, and return anchor.
const master=(id,name,path,x,z,dialog,color)=>({id:'master-'+id,name,role:'academy',path,x,z,dialog,color});
const landmark=(id,name,role,x,z,dialog,extra={})=>({id,name,role,x,z,dialog,...extra});
const passage=(id,name,x,z,to)=>landmark(id,name,'district-passage',x,z,'Walk through the arch to '+name+'.',{to});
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
  landmark('hall-scribe','Novice Scribe','inhabitant',2,4,'The archivist is searching for a lost inscription. Look for a carved tablet near the eastern wall.',{color:1}),
  landmark('hall-tablet','Weathered Oath Tablet','discovery',17,5,'An oath to remember every Returned, even those whose names were lost.'),
  passage('hall-cloister','Cloister Garden',17,11,'garden'),
  {id:'district-exit',name:'Lantern Square',role:'district-exit',x:9,z:13,dialog:'Return to the academy entrance.'}
 ]},
 archive:{name:'Archive of Echoes · Library',chapter:11,width:17,height:15,entrance:'art-archive',spawn:[8,12],style:'archive',blocks:[[3,4],[4,4],[5,4],[11,4],[12,4],[13,4],[3,8],[4,8],[5,8],[11,8],[12,8],[13,8]],sites:[
  {id:'archive-librarian',name:'The Inkbound Librarian',role:'academy',x:8,z:8,dialog:'Seven shelves were sealed after the last bell tolled. One folio is missing; its dust outlines a name nobody remembers.',color:2},
  {id:'sealed-folio',name:'The Sealed Folio',role:'trial',x:8,z:2,dialog:'A forbidden text opens the Chamber of Ink.'},
  landmark('archive-curator','Shelf Curator','inhabitant',2,10,'Some books remember their readers. The loose leaf by the north wall is worth examining.',{color:2}),
  landmark('archive-leaf','Loose Folio Leaf','discovery',12,2,'The marginalia depicts a garden, a bell and a doorway. Someone drew a line between them.'),
  passage('archive-cloister','Cloister Garden',14,11,'garden'),
  {id:'district-exit',name:'Lantern Square',role:'district-exit',x:8,z:13,dialog:'Return to the Archive entrance.'}
 ]},
 crypt:{name:'Under Skellyville · Catacombs',chapter:12,width:19,height:19,entrance:'ossuary-gate',spawn:[9,16],style:'crypt',blocks:[...Array.from({length:6},(_,i)=>[5+i,9]),...Array.from({length:6},(_,i)=>[5+i,5]),[4,12],[14,12],[4,3],[14,3]],sites:[
  {id:'crypt-keeper',name:'The Grave Lantern',role:'academy',x:9,z:14,dialog:'The stones are older than the streets above. Some bear fresh scratches. Someone has been ringing the bells beneath the city, yet no living hand is near them.',color:0},
  {id:'bell-gate',name:'The Bell Below',role:'trial',x:3,z:6,dialog:'Follow the tolling into the buried bell chamber.'},
  {id:'nameless-gate',name:'The Nameless Reliquary',role:'trial',x:15,z:3,dialog:'The final seal opens only after the Bell Below is silenced.'},
  landmark('crypt-vigil','Vigil Keeper','inhabitant',2,13,'The old bell is not the only voice here. Read the memorial near the western wall.',{color:0}),
  landmark('crypt-memorial','Worn Memorial','discovery',2,3,'The names have faded. A small carved lantern remains.'),
  passage('crypt-cloister','Cloister Garden',16,15,'garden'),
  {id:'district-exit',name:'Lantern Square',role:'district-exit',x:9,z:17,dialog:'Ascend to the Ossuary Gate.'}
 ]},
 garden:{name:'Academy · Cloister Garden',chapter:13,width:25,height:21,spawn:[12,17],style:'garden',outdoor:true,blocks:[[5,5],[7,5],[17,5],[19,5],[5,15],[7,15],[17,15],[19,15],[11,9],[12,9],[13,9],[11,10],[12,10],[13,10],[11,11],[12,11],[13,11],[4,9],[4,11],[20,9],[20,11]],sites:[
  landmark('garden-keeper','Cloister Gardener','inhabitant',8,13,'The roots drink from the old fountain. The paths lead to the hall, archive and catacombs.',{color:0}),
  landmark('garden-pilgrim','Resting Pilgrim','inhabitant',16,7,'I return here between trials. The stone sundial has weathered many seasons.',{color:2}),
  landmark('garden-sundial','Silent Sundial','discovery',8,7,'The dial is carved with seven marks, and an eighth mark outside the circle.'),
  landmark('garden-spring','Whispering Spring','discovery',12,13,'Beneath the water, an old stone bears the same lantern emblem as the memorial.'),
  passage('garden-hall','Hall of Seven Paths',12,2,'hall'),passage('garden-archive','Archive of Echoes',2,10,'archive'),passage('garden-crypt','Catacombs',22,10,'crypt'),
  passage('garden-cathedral','Cathedral of the Returned',6,2,'cathedral'),passage('garden-woodland','Memorial Woodland',18,2,'woodland'),
  landmark('district-exit','Lantern Square','district-exit',12,19,'Return to the original Lantern Square entrance.')
 ]},
 cathedral:{name:'Skellyville · Cathedral of the Returned',chapter:14,width:23,height:25,spawn:[11,21],style:'cathedral',blocks:[...Array.from({length:5},(_,i)=>[4,5+i*4]),...Array.from({length:5},(_,i)=>[18,5+i*4]),[10,4],[11,4],[12,4]],sites:[
  landmark('cathedral-cantor','The Cathedral Cantor','inhabitant',11,7,'Speak to the Cantor.',{color:1}),
  landmark('cathedral-warden','Votive Warden','inhabitant',7,16,'Speak to the Warden.',{color:0}),
  landmark('cathedral-vow','Unfinished Vow','discovery',11,5,'Seven candles have been carved in the stone; the eighth is unlit.'),
  landmark('cathedral-window','Memorial Window','discovery',20,9,'The window depicts a lantern carried through a night without stars.'),
  passage('cathedral-garden','Cloister Garden',11,22,'garden')
 ]},
 woodland:{name:'Skellyville · Memorial Woodland',chapter:15,width:33,height:29,spawn:[16,24],style:'woodland',outdoor:true,blocks:[...Array.from({length:6},(_,i)=>[5,4+i*4]),...Array.from({length:6},(_,i)=>[27,4+i*4]),[9,6],[11,9],[8,15],[11,20],[23,6],[21,9],[24,15],[21,20],[15,11],[16,11],[17,11],[15,12],[16,12],[17,12]],sites:[
  landmark('woodland-warden','Woodland Warden','inhabitant',12,22,'Speak to the Warden.',{color:0}),
  landmark('woodland-cartographer','Road Cartographer','inhabitant',21,18,'Speak to the Cartographer.',{color:2}),
  landmark('woodland-memorial','Forgotten Waystone','discovery',16,9,'A weathered stone points toward a road no longer visible among the trees.'),
  landmark('woodland-marker','Broken Lantern','discovery',8,20,'The lantern is cracked, but its glass still catches a trace of green light.'),
  passage('woodland-garden','Cloister Garden',16,26,'garden')
 ]}
};
// Provisional local dialogue; all transitions are server-owned. No private canon or rewards.
const quests=require('./city_quests.cjs');
const DIALOGUES={
 'cathedral-cantor':[
  {text:'The cathedral is a place to remember. What brings you beneath its vault?',choices:[['vows','Tell me about the vows',1],['music','Why is the choir silent?',2]]},
  {text:'The names belong to those who returned, and those who did not. Read the unfinished vow before you leave.',choices:[['remember','I will remember.',3]]},
  {text:'A silence can hold more than a song. Listen near the altar, and look for the candles.',choices:[['listen','I will listen.',3]]},
  {text:'May you return with a story worth telling.',choices:[]}
 ],
 'cathedral-warden':[
  {text:'The memorial window is not merely decoration. Have you come to study it?',choices:[['window','What does it depict?',1],['guard','What do you protect?',2]]},
  {text:'A lantern carried through a starless night. Look to the eastern aisle.',choices:[['inspect','I will inspect it.',3]]},
  {text:'A space for remembrance, not another trial. The garden is your way back.',choices:[['leave','Thank you.',3]]},
  {text:'Walk gently beneath the old stone.',choices:[]}
 ],
 'woodland-warden':[
  {text:'The roots have grown over many old roads. Stay on the lantern path.',choices:[['path','Where does the path lead?',1],['roots','What lies beneath the roots?',2]]},
  {text:'A forgotten waystone stands north of the glade. The garden remains behind you.',choices:[['search','I will find the stone.',3]]},
  {text:'Old memories, and no answers I can promise. Look for the broken lantern.',choices:[['look','I will look.',3]]},
  {text:'Return before the mist grows thick.',choices:[]}
 ],
 'woodland-cartographer':[
  {text:'I map the roads that remain. The others I leave blank.',choices:[['roads','What lies beyond the woodland?',1],['map','Can I help your map?',2]]},
  {text:'There are traces of distant paths, but none is open today. Do not mistake a sketch for a passage.',choices:[['understand','Understood.',3]]},
  {text:'Examine the old markers. A discovery is more useful than a guess.',choices:[['record','I will record them.',3]]},
  {text:'Safe travels, Returned.',choices:[]}
 ]
};
// Passage anchors are server-owned and leave existing street entrances untouched.
const entry=Object.fromEntries(Object.entries(REGIONS).filter(([k,r])=>r.entrance).map(([k,r])=>[r.entrance,k]));
const tileCache=new WeakMap();
function tiles(r){if(tileCache.has(r))return tileCache.get(r);const result=Array.from({length:r.width*r.height},(_,i)=>{const x=i%r.width,z=Math.floor(i/r.width);return +(x>0&&z>0&&x<r.width-1&&z<r.height-1&&!r.blocks.some(([a,b])=>a===x&&b===z));});tileCache.set(r,Object.freeze(result));return result;}
function clear(r,x,z){const t=tiles(r);return [-.18,.18].every(dx=>[-.18,.18].every(dz=>{const a=Math.round(x+dx),b=Math.round(z+dz);return a>=0&&b>=0&&a<r.width&&b<r.height&&t[b*r.width+a];}));}
function init(db){
 db.exec('CREATE TABLE IF NOT EXISTS city_region_v1(player INTEGER PRIMARY KEY REFERENCES players(id),region TEXT NOT NULL,x REAL NOT NULL,z REAL NOT NULL,ticks INTEGER NOT NULL CHECK(ticks>=0));');
 db.exec('CREATE TABLE IF NOT EXISTS city_journal_v1(player INTEGER NOT NULL REFERENCES players(id),site TEXT NOT NULL,PRIMARY KEY(player,site));');
 db.exec('CREATE TABLE IF NOT EXISTS city_conversation_v1(player INTEGER NOT NULL REFERENCES players(id),site TEXT NOT NULL,node INTEGER NOT NULL CHECK(node>=0),PRIMARY KEY(player,site));');
 const convoGet=db.prepare('SELECT node FROM city_conversation_v1 WHERE player=? AND site=?'),convoPut=db.prepare('INSERT INTO city_conversation_v1 VALUES (?,?,?) ON CONFLICT(player,site) DO UPDATE SET node=excluded.node');
 function conversation(id,n){const script=DIALOGUES[n?.id],row=script&&convoGet.get(id,n.id);if(!row)return null;const step=script[row.node];if(!step)throw Error('Invalid conversation checkpoint');return {site:n.id,name:n.name,node:row.node,text:step.text,choices:step.choices.map(([key,label])=>({key:n.id+':'+key,label})),complete:!step.choices.length};}
 const seen=db.prepare('SELECT site FROM city_journal_v1 WHERE player=? ORDER BY site'),remember=db.prepare('INSERT OR IGNORE INTO city_journal_v1 VALUES (?,?)');
 function journal(id){const known=new Set(seen.all(id).map(r=>r.site));return Object.values(REGIONS).flatMap(r=>r.sites.filter(n=>n.role==='discovery'&&known.has(n.id)).map(n=>({id:n.id,name:n.name,region:r.name,text:n.dialog})));}
 const questBook=quests.init(db);
 const completedTalks=db.prepare('SELECT site,node FROM city_conversation_v1 WHERE player=?');
 function facts(id){const known=new Set(seen.all(id).map(r=>r.site));for(const row of completedTalks.all(id))if(DIALOGUES[row.site]?.[row.node]?.choices.length===0)known.add(row.site);return known;}
 const get=id=>db.prepare('SELECT region,x,z,ticks FROM city_region_v1 WHERE player=?').get(id)||null;
 const put=(id,p)=>db.prepare('INSERT INTO city_region_v1 VALUES (?,?,?,?,?) ON CONFLICT(player) DO UPDATE SET region=excluded.region,x=excluded.x,z=excluded.z,ticks=excluded.ticks').run(id,p.region,p.x,p.z,p.ticks);
 function view(id,base){
  const p=get(id);if(!p)return {...base,district:null,door:entry[base.target]||null,journal:journal(id),quests:questBook.view(id,null,facts(id))};
  const r=REGIONS[p.region];if(!r||!clear(r,p.x,p.z)||!Number.isSafeInteger(p.ticks))throw Error('Invalid city region checkpoint');
  const target=r.sites.filter(n=>Math.hypot(p.x-n.x,p.z-n.z)<=1.15).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];
  return {...base,interior:true,district:p.region,districtName:r.name,chapter:r.chapter,width:r.width,height:r.height,tiles:tiles(r),buildings:[],sites:r.sites.map(n=>({...n,dialog:n.role==='discovery'?'Inspect this landmark to record its inscription.':n.role==='inhabitant'?'Speak to '+n.name+'.':n.dialog,available:true})),target:target?.id||'',x:p.x,z:p.z,spawn:r.spawn,districtTicks:p.ticks,door:null,outdoor:!!r.outdoor,journal:journal(id),quests:questBook.view(id,target?.id,facts(id)),conversation:conversation(id,target),message:target?(target.role==='inhabitant'?'Speak to '+target.name+'.':target.role==='discovery'?'Inspect '+target.name+'.':target.dialog):'Explore '+r.name};
 }
 function command(id,base,c){
  const p=get(id);
  if(!p){
   if(['dialogue','quest-accept','quest-turnin'].includes(c.op))return {applied:false,message:'Approach an inhabitant first.'};
   if(c.op!=='district-enter')return null;
   const k=!base.interior&&entry[base.target];if(!k)return {applied:false,message:'Approach a district entrance.'};
   const r=REGIONS[k];put(id,{region:k,x:r.spawn[0],z:r.spawn[1],ticks:0});return {applied:true,message:'Entered '+r.name};
  }
  const r=REGIONS[p.region],v=view(id,base);
  if(c.op==='quest-accept'||c.op==='quest-turnin')return questBook.command(id,v.target,facts(id),c.op,c.key);
  if(c.op==='district-exit'&&v.target==='district-exit'){db.prepare('DELETE FROM city_region_v1 WHERE player=?').run(id);return {applied:true,message:'Returned to Lantern Square.'};}
  if(c.op==='dialogue'){const n=r.sites.find(n=>n.id===v.target),active=conversation(id,n),script=DIALOGUES[n?.id],choice=active&&script[active.node].choices.find(([key])=>c.key===n.id+':'+key);if(!choice)return {applied:false,message:'Choose an available response while nearby.'};convoPut.run(id,n.id,choice[2]);return {applied:true,message:script[choice[2]].text};}
  if(c.op==='interact'){
   const n=r.sites.find(n=>n.id===v.target);if(n?.role==='district-passage'){
    const dest=REGIONS[n.to],back=dest.sites.find(a=>a.role==='district-passage'&&a.to===p.region);
    if(!back||!clear(dest,back.x,back.z))throw Error('Invalid passage destination');
    put(id,{region:n.to,x:back.x,z:back.z,ticks:0});return {applied:true,message:'Entered '+dest.name};
   }
   if(n?.role==='discovery'){const added=remember.run(id,n.id).changes;return {applied:true,message:(added?'Discovery recorded: ':'Already recorded: ')+n.dialog};}
   if(n?.role==='inhabitant'&&DIALOGUES[n.id]){if(!convoGet.get(id,n.id))convoPut.run(id,n.id,0);return {applied:true,message:conversation(id,n).text};}
   if(n?.role==='inhabitant')return {applied:true,message:n.name+': '+n.dialog};
  }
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
module.exports={REGIONS,tiles,clear,init,DIALOGUES};
