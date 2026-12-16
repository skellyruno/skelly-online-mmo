'use strict';
// Social layer for provisioned two-account legacy and opt-in four-account realms.
// No client-provided identity, position, reputation, time, or room is accepted.
const {performance}=require('node:perf_hooks');
const {randomUUID}=require('node:crypto'),{InterestGrid}=require('./realm_interest.cjs');
const REPORT_REASONS=['harassment','threat','spam','other'], REPORT_TTL=30*86400000, REPORT_DAY=86400000;
const FACTIONS=Object.freeze(['keepers','artisans','wardens']);
const SIGNALS=Object.freeze({greet:'Greetings, Returned.',help:'I could use a hand.',ready:'Ready to continue.',thanks:'Thank you.',rest:'Let us rest here.'});
const CYCLE=30*60*1000,LIMIT=2147483000;
function worldClock(epoch,now){const minute=(1320+Math.floor((Math.max(0,now-epoch)%CYCLE)*1440/CYCLE))%1440;return {minute,phase:minute<300||minute>=1200?'night':minute<420?'dawn':minute<1080?'day':'dusk',cycleMs:CYCLE};}
function reaction(n){return n>=40?'trusted':n>=20?'welcomed':'unproven';}
function init(db,town,{wall=Date.now,mono=()=>performance.now()}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS social_party_v1(singleton INTEGER PRIMARY KEY CHECK(singleton=1),leader INTEGER REFERENCES players(id),invite INTEGER REFERENCES players(id),member INTEGER REFERENCES players(id),CHECK((leader IS NULL AND invite IS NULL AND member IS NULL) OR (leader IS NOT NULL AND (invite IS NULL OR invite<>leader) AND (member IS NULL OR member<>leader) AND (invite IS NULL OR member IS NULL))));
 CREATE TABLE IF NOT EXISTS social_player_v1(player INTEGER PRIMARY KEY REFERENCES players(id),sequence INTEGER NOT NULL DEFAULT 0 CHECK(sequence BETWEEN 0 AND 2147483000),allegiance TEXT CHECK(allegiance IN ('keepers','artisans','wardens')));
 CREATE TABLE IF NOT EXISTS social_block_v1(player INTEGER PRIMARY KEY REFERENCES players(id));
 CREATE TABLE IF NOT EXISTS social_waystone_v1(player INTEGER PRIMARY KEY REFERENCES players(id));
 CREATE TABLE IF NOT EXISTS social_report_v1(receipt TEXT NOT NULL,reporter INTEGER NOT NULL REFERENCES players(id),sender INTEGER NOT NULL REFERENCES players(id),channel TEXT NOT NULL CHECK(channel IN ('local','party','faction','whisper')),message TEXT NOT NULL,reason TEXT NOT NULL CHECK(reason IN ('harassment','threat','spam','other')),created INTEGER NOT NULL,PRIMARY KEY(receipt,reporter),CHECK(reporter<>sender));
 CREATE TABLE IF NOT EXISTS social_clock_v1(singleton INTEGER PRIMARY KEY CHECK(singleton=1),epoch INTEGER NOT NULL CHECK(epoch>=0));`);
 db.prepare('INSERT OR IGNORE INTO social_party_v1 VALUES (1,NULL,NULL,NULL)').run();
 db.prepare('INSERT OR IGNORE INTO social_clock_v1 VALUES (1,?)').run(wall());
 const epoch=db.prepare('SELECT epoch FROM social_clock_v1 WHERE singleton=1').get().epoch;
 for(const p of db.prepare('SELECT id FROM players').all())db.prepare('INSERT OR IGNORE INTO social_player_v1(player) VALUES (?)').run(p.id);
 const accounts=db.prepare('SELECT id FROM players ORDER BY id').all().map(p=>p.id),expanded=accounts.length>2,interest=new InterestGrid();
 db.exec('CREATE TABLE IF NOT EXISTS social_squad_v1(singleton INTEGER PRIMARY KEY CHECK(singleton=1),data TEXT NOT NULL)');
 db.prepare('INSERT OR IGNORE INTO social_squad_v1 VALUES (1,?)').run(JSON.stringify({leader:null,invite:null,members:[]}));
 const party=()=>{if(expanded)return JSON.parse(db.prepare('SELECT data FROM social_squad_v1 WHERE singleton=1').get().data);const g=db.prepare('SELECT leader,invite,member FROM social_party_v1 WHERE singleton=1').get();return {...g,members:g.leader===null?[]:g.member===null?[g.leader]:[g.leader,g.member]};};
 const setSquad=(leader,invite,members)=>db.prepare('UPDATE social_squad_v1 SET data=? WHERE singleton=1').run(JSON.stringify({leader,invite,members}));
 const player=id=>db.prepare('SELECT sequence,allegiance FROM social_player_v1 WHERE player=?').get(id);
 const setParty=(leader,invite,member)=>db.prepare('UPDATE social_party_v1 SET leader=?,invite=?,member=? WHERE singleton=1').run(leader,invite,member);
 const contributions=()=>db.prepare('SELECT player FROM social_waystone_v1 ORDER BY player').all().map(p=>p.player);
 const seen=new Map(),rate=new Map();let signals=[],nextSignal=0,messages=[],nextMessage=0;const chatRate=new Map();
 const blocked=id=>!!db.prepare('SELECT player FROM social_block_v1 WHERE player=?').get(id);
 const pruneReports=()=>db.prepare('DELETE FROM social_report_v1 WHERE created<=?').run(wall()-REPORT_TTL);
 pruneReports();let lastPrune=wall();
 const channels=['local','party','faction','whisper'];
 function eligible(from,to,channel){if(from===to)return true;if(blocked(from)||blocked(to))return false;const g=party();switch(channel){case 'local':return location(from).room===location(to).room;case 'party':return g.members.length>1&&g.members.includes(from)&&g.members.includes(to);case 'faction':return player(from).allegiance!==null&&player(from).allegiance===player(to).allegiance;case 'whisper':return !expanded;default:return false;}}
 function location(id){const t=town.location?town.location(id):town.view(id);return {room:t.town.district?'district:'+t.town.district:t.town.interior?`workshop:${id}`:'lantern-square',x:t.town.x,z:t.town.z,standing:t.standing};}
 function visible(id,m,now){return now-m.at<300000&&m.recipients.includes(id)&&eligible(m.sender,id,m.channel)&&(m.channel!=='local'||m.room===location(id).room);}
 function population(){const now=mono();return accounts.filter(a=>seen.has(a)&&now-seen.get(a)<15000).length;}
 function view(id){if(wall()-lastPrune>=3600000){pruneReports();lastPrune=wall();}const now=mono();seen.set(id,now);signals=signals.filter(s=>now-s.at<30000);messages=messages.filter(m=>now-m.at<300000);const p=player(id),g=party(),loc=location(id),peer=1-id;let presence;if(expanded){for(const a of accounts){if(seen.has(a)&&now-seen.get(a)<15000)interest.upsert(a,a===id?loc:location(a));else interest.remove(a);}presence=interest.query(id);}else{const other=seen.has(peer)&&now-seen.get(peer)<15000?location(peer):null;presence=other&&other.room===loc.room?[{id:peer,x:other.x,z:other.z}]:[];}return {chat:{blocked:blocked(id),messages:messages.filter(m=>visible(id,m,now)).map(({id,sender,channel,text,receipt})=>({id,sender,channel,text,receipt}))},sequence:p.sequence,allegiance:p.allegiance,standing:loc.standing,reactions:Object.fromEntries(FACTIONS.map(f=>[f,reaction(loc.standing[f])])),party:{leader:g.leader,invite:g.invite,members:g.members},room:loc.room,presence,...(expanded?{realm:{capacity:accounts.length,online:population()}}:{}),signals:signals.filter(s=>s.room===loc.room&&s.recipients.includes(id)&&(s.sender===id||(!blocked(id)&&!blocked(s.sender)))).map(({id,sender,code})=>({id,sender,code,text:SIGNALS[code]})),sharedProject:{id:'waystone',contributors:contributions(),complete:contributions().length>=2,cost:{timber:2,stone:2,echo:1}},world:worldClock(epoch,wall())};}
 function command(id,c){
  if(!c||typeof c!=='object'||Array.isArray(c)||!Number.isSafeInteger(c.sequence)||c.sequence<1||c.sequence>LIMIT)return {status:400,error:'invalid sequence'};
  const keys=Object.keys(c).sort().join(','),simple=keys==='op,sequence'&&['invite','accept','decline','revoke','leave','transfer','renounce','contribute','block','unblock'].includes(c.op),keyed=keys==='key,op,sequence'&&typeof c.key==='string'&&((c.op==='pledge'&&FACTIONS.includes(c.key))||(c.op==='signal'&&Object.hasOwn(SIGNALS,c.key))||(expanded&&c.op==='invite'&&/^[0-5]$/.test(c.key)));
  const chatting=keys==='channel,op,sequence,text'&&c.op==='chat'&&channels.includes(c.channel)&&typeof c.text==='string'&&c.text.length<=480&&[...c.text.trim()].length<=240&&c.text.trim().length>0&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(c.text);
  const reporting=keys==='op,reason,receipt,sequence'&&c.op==='report'&&REPORT_REASONS.includes(c.reason)&&typeof c.receipt==='string'&&/^[0-9a-f-]{36}$/.test(c.receipt);
  if(!simple&&!keyed&&!chatting&&!reporting)return {status:400,error:'invalid social command'};
  const p=player(id);if(c.sequence!==p.sequence+1)return {status:409,error:'sequence mismatch',sequence:p.sequence};
  const now=mono();if(rate.has(id)&&now-rate.get(id)<250)return {status:429,error:'social rate limit'};
  if(chatting&&chatRate.has(id)&&now-chatRate.get(id)<800)return {status:429,error:'chat rate limit'};
  const g=party(),peer=1-id,live=a=>a!==id&&seen.has(a)&&now-seen.get(a)<15000;let applied=false,signal=null,message=null;
  db.exec('BEGIN IMMEDIATE');try{
   switch(c.op){
    case 'block': if(!blocked(id)){db.prepare('INSERT INTO social_block_v1 VALUES (?)').run(id);applied=true;}break;
    case 'unblock': if(blocked(id)){db.prepare('DELETE FROM social_block_v1 WHERE player=?').run(id);applied=true;}break;
    case 'report': {pruneReports();const m=messages.find(m=>m.receipt===c.receipt&&m.sender!==id&&visible(id,m,now));const count=db.prepare('SELECT count(*) AS n FROM social_report_v1 WHERE reporter=? AND created>?').get(id,wall()-REPORT_DAY).n;if(m&&count<20){const result=db.prepare('INSERT OR IGNORE INTO social_report_v1 VALUES (?,?,?,?,?,?,?)').run(m.receipt,id,m.sender,m.channel,m.text,c.reason,wall());applied=result.changes===1;}break;}
    case 'chat': {const recipients=accounts.filter(a=>live(a)&&eligible(id,a,c.channel));if(c.channel==='local'||recipients.length){message={id:++nextMessage,receipt:randomUUID(),sender:id,channel:c.channel,text:c.text.trim(),room:location(id).room,recipients:[id,...recipients],at:now};applied=true;}break;}
    case 'invite': if(expanded){const target=Number(c.key);if(accounts.includes(target)&&live(target)&&!g.members.includes(target)&&!blocked(id)&&!blocked(target)&&g.invite===null&&(g.leader===null||g.leader===id&&g.members.length<accounts.length)){setSquad(id,target,g.leader===null?[id]:g.members);applied=true;}}else if(g.leader===null){setParty(id,peer,null);applied=true;}break;
    case 'accept': if(g.invite===id){if(expanded)setSquad(g.leader,null,[...g.members,id]);else setParty(g.leader,null,id);applied=true;} break;
    case 'decline': if(g.invite===id){if(expanded&&g.members.length>1)setSquad(g.leader,null,g.members);else if(expanded)setSquad(null,null,[]);else setParty(null,null,null);applied=true;} break;
    case 'revoke': if(g.leader===id&&g.invite!==null){if(expanded&&g.members.length>1)setSquad(g.leader,null,g.members);else if(expanded)setSquad(null,null,[]);else setParty(null,null,null);applied=true;} break;
    case 'transfer': if(expanded&&g.leader===id&&g.members.length>1){const members=[...g.members.slice(1),id];setSquad(members[0],null,members);applied=true;}else if(!expanded&&g.leader===id&&g.member===peer){setParty(peer,null,id);applied=true;} break;
    case 'leave': if(g.members.includes(id)){if(expanded){const members=g.members.filter(a=>a!==id);setSquad(members.length>1?members[0]:null,null,members.length>1?members:[]);}else setParty(null,null,null);applied=true;} break;
    case 'contribute': if(g.members.length>=2&&g.members.includes(id)&&contributions().length<2&&!contributions().includes(id)&&town.contributeWaystone(id)){db.prepare('INSERT INTO social_waystone_v1 VALUES (?)').run(id);applied=true;} break;
    case 'pledge': if(p.allegiance===null&&location(id).standing[c.key]>=20){db.prepare('UPDATE social_player_v1 SET allegiance=? WHERE player=?').run(c.key,id);applied=true;} break;
    case 'renounce': if(p.allegiance!==null){db.prepare('UPDATE social_player_v1 SET allegiance=NULL WHERE player=?').run(id);applied=true;} break;
    case 'signal': {const loc=location(id),recipients=[id];for(const a of accounts)if(live(a)&&location(a).room===loc.room&&!blocked(id)&&!blocked(a))recipients.push(a);signal={id:++nextSignal,sender:id,code:c.key,room:loc.room,recipients,at:now};applied=true;break;}
   }
   db.prepare('UPDATE social_player_v1 SET sequence=? WHERE player=?').run(c.sequence,id);db.exec('COMMIT');
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
  if(c.op==='block'&&applied){messages=messages.filter(m=>!m.recipients.includes(id)||m.recipients.length<2);signals=signals.filter(m=>!m.recipients.includes(id)||m.recipients.length<2);}
  if(chatting)chatRate.set(id,now);if(message){messages.push(message);if(messages.length>64)messages.shift();}
  if(signal){signals.push(signal);if(signals.length>64)signals.shift();}rate.set(id,now);return {status:200,applied,...view(id)};
 }
 return {view,command,population};
}
module.exports={init,worldClock,reaction};
