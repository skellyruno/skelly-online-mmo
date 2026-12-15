'use strict';
// Authoritative turn-based prototype. Original art names and mechanics.
// All commands are validated against server-owned decks, resonance and turn state.
const crypto=require('node:crypto'),academy=require('./academy.cjs'),codex=require('./ritual_codex.cjs'),loadout=require('./ritual_loadout.cjs');
const PATHS={
 necromancy:{name:'Necromancy',arts:[['bone-harvest','Bone Harvest',2,'drain',30],['grave-curse','Grave Curse',1,'curse',40],['ossuary','Ossuary Host',4,'attack',72]]},
 celestial:{name:'Celestial',arts:[['dawn-ray','Dawn Ray',2,'attack',36],['sanctuary','Sanctuary',2,'heal',36],['judgment','Astral Judgment',4,'attack',76]]},
 abyssal:{name:'Abyssal',arts:[['void-lance','Void Lance',2,'attack',44],['dark-oath','Dark Oath',1,'bless',50],['abyss-mouth','Mouth of the Abyss',4,'attack',84]]},
 elemental:{name:'Elemental',arts:[['ember','Ember Coil',2,'attack',40],['frost','Frost Mantle',1,'ward',45],['tempest','Ash Tempest',4,'attack',78]]},
 martial:{name:'Martial',arts:[['iron-palm','Iron Palm',1,'attack',25],['iron-vow','Iron Vow',2,'ward',65],['mountain','Mountain Breaker',4,'attack',76]]},
 illusion:{name:'Illusion',arts:[['phantom','Phantom Cut',2,'attack',38],['mirror','Mirror Veil',1,'ward',45],['nightmare','Nightmare Chorus',4,'drain',66]]},
 resonance:{name:'Resonance',arts:[['echo-strike','Echo Strike',2,'attack',38],['harmony','Restoring Harmony',2,'heal',32],['requiem','Ancient Requiem',4,'attack',80]]}
};
const COMMON=[['pulse','Pulse',0,'attack',14],['mend','Mend',1,'heal',22],['ward','Ward',1,'ward',35],['focus','Focus',1,'bless',30],['hex','Hex',1,'curse',30]];
const ARTS=Object.fromEntries([...COMMON,...Object.values(PATHS).flatMap(p=>p.arts)].map(([id,name,cost,kind,power])=>[id,{id,name,cost,kind,power}]));
const STAGES=[{name:'The First Echo',enemy:'Hollow Initiate',hp:100,damage:14,xp:50},{name:'The Lantern Trial',enemy:'Veiled Sentinel',hp:155,damage:19,xp:80},{name:'The Ossuary Gate',enemy:'Keeper of the Threshold',hp:225,damage:24,xp:120},{name:'The Missing Folio',enemy:'Inkbound Revenant',hp:220,damage:22,xp:160},{name:'The Bell Below',enemy:'Buried Bellkeeper',hp:270,damage:25,xp:200},{name:'The Nameless Reliquary',enemy:'Nameless Reliquary Guardian',hp:320,damage:28,xp:260}];
const ADVANCED={necromancy:['grave-host','Grave Host',3,'drain',70],celestial:['sun-crown','Crown of Dawn',3,'attack',74],abyssal:['void-serpent','Void Serpent',3,'attack',84],elemental:['storm-phoenix','Storm Phoenix',3,'attack',78],martial:['iron-colossus','Iron Colossus',3,'attack',72],illusion:['mirror-wraith','Mirror Wraith',3,'drain',62],resonance:['choir-of-echoes','Choir of Echoes',3,'attack',76]};
for(const [id,name,cost,kind,power] of Object.values(ADVANCED))ARTS[id]={id,name,cost,kind,power};
const EXTRA=[['soul-renewal','Soul Renewal',3,'heal',44,2],['bone-aegis','Bone Aegis',2,'ward',60,2],['resonant-sigil','Resonant Sigil',2,'bless',65,3]];
for(const [id,name,cost,kind,power] of EXTRA)ARTS[id]={id,name,cost,kind,power};
const deckLimit=p=>p.academy?.graduated?10:p.stage>=2?8:6;
const allowed=p=>[...COMMON.map(a=>a[0]),...PATHS[p.path].arts.filter((_,i)=>i<2||p.stage>=1).map(a=>a[0]),...(p.academy?.graduated?[ADVANCED[p.path][0]]:[]),...EXTRA.filter(a=>p.stage>=a[5]&&(a[5]<3||p.academy?.graduated)).map(a=>a[0])];
const fresh=(id,path)=>({id,path,stage:0,xp:0,deck:['pulse','mend','ward','focus',...PATHS[path].arts.slice(0,2).map(a=>a[0])],room:null,seq:0});
function actor(p){const l=loadout.view(p),base=p.academy?[120,155,190,230,270,310][Math.min(5,p.stage)]:120,hp=base+l.stats.hp;return {id:p.id,path:p.path,name:p.academy?.name||'Returned '+(p.id+1),robe:p.academy?.robe||'ash',hp,maxHp:hp,attack:l.stats.attack,resist:l.stats.resist,familiar:l.familiar,familiarRank:l.familiars.find(f=>f.id===l.familiar)?.rank||1,regen:p.academy&&p.stage>=1?2:1,resonance:2,ward:0,bless:0,deck:[...p.deck],hand:p.deck.slice(0,4),draw:p.deck.slice(4),choice:null,casts:0};}
function encounter(p,mode,stage=p.stage,replay=false){
 const e=STAGES[stage];return {replay,id:crypto.randomUUID(),mode,stage,status:mode==='solo'?'active':'waiting',round:1,players:[actor(p)],enemy:{name:e.enemy,hp:e.hp,maxHp:e.hp,curse:0},events:[],rewarded:false};
}
function resolve(r){
 const log=[];
 const capture=()=>({enemy:r.enemy.hp,...(r.add?{add:r.add.hp}:{}),players:r.players.map(a=>({id:a.id,hp:a.hp}))});const before=capture();
 for(const a of r.players){
  const choice=a.choice;a.choice=null;if(!a.hp||!choice)continue;
  if(choice.art==='pass'){log.push({type:'pass',actor:a.id,vitality:capture()});continue;}
  const art=ARTS[choice.art];a.casts=(a.casts||0)+1;a.resonance-=art.cost;
  const idx=a.hand.indexOf(art.id);a.hand.splice(idx,1);a.draw.push(art.id);a.hand.push(a.draw.shift());
  const target=r.players.find(p=>p.id===choice.target)||a;
  const selected=choice.target===-2&&r.add?r.add:r.enemy,foe=selected.hp?selected:r.enemy.hp?r.enemy:r.add||r.enemy,enemyTarget=foe===r.add?-2:-1;
  if(art.kind==='heal'){
   const n=Math.min(target.maxHp-target.hp,art.power);target.hp+=n;log.push({type:'heal',actor:a.id,target:target.id,art:art.name,artId:art.id,amount:n});
  }else if(art.kind==='ward'||art.kind==='bless'){
   target[art.kind]=Math.max(target[art.kind],art.power);log.push({type:art.kind,actor:a.id,target:target.id,art:art.name,artId:art.id,amount:art.power});
  }else if(art.kind==='curse'){
   foe.curse=Math.max(foe.curse,art.power);log.push({type:'curse',actor:a.id,enemyTarget,art:art.name,artId:art.id,amount:art.power});
  }else{
   const n=Math.floor(art.power*(100+a.bless+foe.curse+(a.attack||0))/100);a.bless=0;foe.curse=0;
   const hit=Math.min(foe.hp,n);foe.hp-=hit;
   if(art.kind==='drain')a.hp=Math.min(a.maxHp,a.hp+Math.floor(hit/2));
   log.push({type:art.kind,actor:a.id,enemyTarget,art:art.name,artId:art.id,amount:hit});
  }
  log.at(-1).vitality=capture();
 }
 if(!r.enemy.hp&&!r.add?.hp)r.status='victory';
 else{
  for(const [foe,index] of [[r.enemy,-1],...(r.add?[[r.add,-2]]:[])]){
   const alive=r.players.filter(a=>a.hp>0);if(!foe.hp||!alive.length)continue;
   const target=alive[(r.round-1+(index===-2?1:0))%alive.length],heavy=r.round%3===0;
   const raw0=STAGES[r.stage].damage+(heavy?12:0)+(r.players.length-1)*3,raw=r.add?Math.max(1,Math.floor(raw0*(index===-1?.72:.44))):raw0;
   const hit=Math.floor(raw*(100-target.ward)/100*(100-(target.resist||0))/100);target.ward=0;target.hp=Math.max(0,target.hp-hit);
   log.push({type:'enemy',enemyTarget:index,target:target.id,art:index===-2?'Echo Strike':heavy?'Threshold Judgment':'Hollow Strike',amount:hit,vitality:capture()});
  }
  if(!r.players.some(a=>a.hp>0)||r.round>=60)r.status='defeat';
 }
 r.playback={round:r.round,before,after:capture()};r.events=log;if(r.status==='active'){r.round++;for(const a of r.players)if(a.hp)a.resonance=Math.min(7,a.resonance+(a.regen||1));}
}
function init(db,town=null){
 db.exec(`CREATE TABLE IF NOT EXISTS ritual_characters_v1(player INTEGER PRIMARY KEY REFERENCES players(id),data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ritual_rooms_v1(id TEXT PRIMARY KEY,data TEXT NOT NULL);`);
 const get=id=>{const r=db.prepare('SELECT data FROM ritual_characters_v1 WHERE player=?').get(id);return r?JSON.parse(r.data):null;};
 const put=p=>db.prepare('INSERT INTO ritual_characters_v1 VALUES (?,?) ON CONFLICT(player) DO UPDATE SET data=excluded.data').run(p.id,JSON.stringify(p));
 const room=id=>{const r=db.prepare('SELECT data FROM ritual_rooms_v1 WHERE id=?').get(id);return r?JSON.parse(r.data):null;};
 const save=r=>db.prepare('INSERT INTO ritual_rooms_v1 VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(r.id,JSON.stringify(r));
 function view(id){
  const p=get(id),r=p?.room?room(p.room):null,invite=p&&!r?db.prepare('SELECT data FROM ritual_rooms_v1 ORDER BY id').all().map(row=>JSON.parse(row.data)).find(n=>n.status==='waiting'&&n.stage===p.stage&&n.players.every(a=>a.id!==id)):null;
  const visible=r?{...r,players:r.players.map(a=>a.id===id?{...a,deck:undefined,draw:undefined,choice:undefined,ready:!!a.choice}:{id:a.id,path:a.path,name:a.name,robe:a.robe,hp:a.hp,maxHp:a.maxHp,familiar:a.familiar||null,familiarRank:a.familiarRank||1,attack:a.attack||0,resist:a.resist||0,regen:a.regen||1,resonance:a.resonance,ready:!!a.choice})}:null;
  return {character:p,deckLimit:p?deckLimit(p):6,loadout:loadout.view(p),codex:codex.view(p,STAGES),academy:{sites:academy.SITES,robes:academy.ROBES,objective:academy.objective(p),master:p?academy.MASTERS[p.path]:null},paths:Object.fromEntries(Object.entries(PATHS).map(([k,v])=>[k,v.name])),arts:ARTS,unlocked:p?allowed(p):[],stages:STAGES,encounter:visible,invite:invite?{id:invite.id,stage:invite.stage}:null};
 }
 function command(id,c){
  if(!c||typeof c!=='object'||!Number.isSafeInteger(c.sequence)||c.sequence<1||c.sequence>2147483647)return {status:400,error:'Invalid ritual sequence'};
  const shape={'gear-store':'action,item,sequence','gear-restore':'action,item,sequence','gear-lock':'action,item,sequence','gear-unlock':'action,item,sequence',challenge:'action,sequence,stage',equip:'action,item,sequence,slot',familiar:'action,item,sequence',replay:'action,sequence,stage',enroll:'action,name,path,robe,sequence',adopt:'action,name,robe,sequence',lesson:'action,sequence',graduate:'action,sequence',create:'action,path,sequence',deck:'action,deck,sequence',start:'action,mode,sequence',join:'action,room,sequence',cast:'action,art,room,round,sequence,target',leave:'action,sequence'};
  if(typeof c.action!=='string'||!Object.hasOwn(shape,c.action)||Object.keys(c).sort().join(',')!==shape[c.action])return {status:400,error:'Invalid ritual command'};
  db.exec('BEGIN IMMEDIATE');
  try{
   let p=get(id);
   const reject=(status,error)=>{db.exec('ROLLBACK');return {status,error};};
   if(c.sequence!==(p?.seq||0)+1)return reject(409,'Refresh ritual state');
   const at=site=>{const s=town?.view(id).town;return !!s&&(!s.interior||s.district)&&s.target===site;};
   const atAcademy=()=>at('academy')||at('hall-registrar');
   if(c.action==='enroll'){
    if(p||!atAcademy()||typeof c.path!=='string'||!Object.hasOwn(PATHS,c.path)||!academy.appearance(c.name,c.robe))return reject(409,'Visit the academy and choose a valid name, path and robe');
    p=fresh(id,c.path);p.academy={name:c.name,robe:c.robe,lesson:0,graduated:false};
   }else if(c.action==='create'){
    if(p||typeof c.path!=='string'||!Object.hasOwn(PATHS,c.path))return reject(409,'Invalid or already chosen path');
    p=fresh(id,c.path);
   }else{
    if(!p)return reject(409,'Choose a cultivation path first');
    const r=p.room?room(p.room):null;
    if(c.action==='adopt'){
     if(r||p.academy||!atAcademy()||!academy.appearance(c.name,c.robe))return reject(409,'Visit the academy outside combat');
     p.academy={name:c.name,robe:c.robe,lesson:0,graduated:false};
    }else if(c.action==='lesson'){
     if(r||!p.academy||p.academy.lesson>=2||!(p.academy.lesson===0?(at('path-master')||at('master-'+p.path)):(at('art-archive')||at('archive-librarian'))))return reject(409,'Visit the next academy landmark');
     p.academy.lesson++;
    }else if(c.action==='graduate'){
     if(r||!p.academy||p.academy.lesson!==2||p.academy.graduated||p.stage!==3||!atAcademy())return reject(409,'Complete all lessons and trials, then return to the academy');
     p.academy.graduated=true;
    }else if(['gear-store','gear-restore','gear-lock','gear-unlock'].includes(c.action)){
     if(r||!loadout.manage(p,c.action,c.item))return reject(409,'Item action unavailable outside combat');
    }else if(c.action==='equip'){
     if(r||!loadout.equip(p,c.slot,c.item))return reject(409,'Equip an earned item outside combat');
    }else if(c.action==='familiar'){
     if(r||!loadout.bind(p,c.item))return reject(409,'Choose an earned familiar outside combat');
    }else if(c.action==='replay'||c.action==='challenge'){
     if(r||!Number.isInteger(c.stage)||c.stage<0||c.stage>=p.stage||c.stage>=STAGES.length||(p.academy&&(p.academy.lesson!==2||!at(academy.GATES[c.stage]))))return reject(409,'Visit a completed trial gate to challenge it again');
     const n=encounter(p,'solo',c.stage,true);if(c.action==='challenge'){if(p.stage<2)return reject(409,'Complete two trials before a twin encounter');n.add={name:'Bound Echo',hp:Math.ceil(n.enemy.maxHp*.52),maxHp:Math.ceil(n.enemy.maxHp*.52),curse:0};n.challenge=true;}p.room=n.id;save(n);
    }else if(c.action==='deck'){
     if(r||!Array.isArray(c.deck)||c.deck.length<6||c.deck.length>deckLimit(p)||new Set(c.deck).size!==c.deck.length||!c.deck.every(a=>typeof a==='string'&&allowed(p).includes(a))||!c.deck.includes('pulse'))return reject(409,'Choose 6 to your current deck limit distinct unlocked arts including Pulse, outside combat');
     p.deck=[...c.deck];
    }else if(c.action==='start'){
     if(r||p.stage>=STAGES.length||p.stage>=3&&!p.academy?.graduated||!['solo','duo','squad'].includes(c.mode)||(c.mode==='squad'&&db.prepare('SELECT COUNT(*) n FROM players').get().n<4)||(p.academy&&(p.academy.lesson!==2||!at(academy.GATES[p.stage]))))return reject(409,'Cannot enter this trial');
     const n=encounter(p,c.mode);p.room=n.id;save(n);
    }else if(c.action==='join'){
     const n=typeof c.room==='string'&&c.room.length===36?room(c.room):null;
     if(r||!n||n.status!=='waiting'||n.players.length>=(n.mode==='squad'?4:2)||n.players.some(a=>a.id===id)||n.stage!==p.stage||p.stage>=3&&!p.academy?.graduated||(p.academy&&(p.academy.lesson!==2||!at(academy.GATES[p.stage]))))return reject(409,'Trial invitation unavailable');
     n.players.push(actor(p));if(n.players.length===(n.mode==='squad'?4:2)){n.enemy.hp=n.enemy.maxHp=Math.floor(STAGES[n.stage].hp*(n.mode==='squad'?2.9:1.7));n.status='active';}p.room=n.id;save(n);
    }else if(c.action==='cast'){
     const a=r?.players.find(a=>a.id===id),art=typeof c.art==='string'&&Object.hasOwn(ARTS,c.art)?ARTS[c.art]:null;
     if(!r||r.id!==c.room||r.status!=='active'||c.round!==r.round||!a||!a.hp||a.choice||!Number.isInteger(c.target))return reject(409,'Turn no longer available');
     if(c.art!=='pass'&&(!art||!a.hand.includes(c.art)||a.resonance<art.cost))return reject(409,'Art unavailable');
     const friendly=art&&['heal','ward','bless'].includes(art.kind);
     if(friendly?!r.players.some(b=>b.id===c.target&&b.hp>0):c.art==='pass'?c.target!==-1:!(c.target===-1&&r.enemy.hp>0||c.target===-2&&r.add?.hp>0))return reject(400,'Invalid target');
     a.choice={art:c.art,target:c.target};
     if(r.players.every(b=>!b.hp||b.choice)){
      resolve(r);
      if(r.status==='victory'&&!r.rewarded){
       for(const b of r.players){const q=b.id===id?p:get(b.id);if(q?.room!==r.id||(r.replay?q.stage<=r.stage:q.stage!==r.stage))throw Error('Invalid ritual participant');if(b.casts>0){if(!r.replay){q.stage++;q.xp+=STAGES[r.stage].xp;}loadout.reward(q,r.stage,!!r.replay,!!r.challenge,r.id);}put(q);}
       r.rewarded=true;
      }
     }
     save(r);
    }else if(c.action==='leave'){
     if(!r)return reject(409,'No ritual to leave');
     if(r.status==='active'||r.status==='waiting'){r.status='abandoned';save(r);}
     p.room=null;
     if(r.players.every(a=>a.id===id||get(a.id)?.room!==r.id))db.prepare('DELETE FROM ritual_rooms_v1 WHERE id=?').run(r.id);
    }
   }
   p.seq=c.sequence;put(p);db.exec('COMMIT');return {status:200,ritual:view(id)};
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
 }
 return {view,command};
}
module.exports={init,PATHS,ARTS,STAGES,resolve};
