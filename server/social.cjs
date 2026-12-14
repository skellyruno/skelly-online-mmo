'use strict';
// Original social layer for the existing provisioned two-account settlement zone.
// No client-provided identity, position, reputation, time, or room is accepted.
const {performance}=require('node:perf_hooks');
const FACTIONS=Object.freeze(['keepers','artisans','wardens']);
const SIGNALS=Object.freeze({greet:'Greetings, Returned.',help:'I could use a hand.',ready:'Ready to continue.',thanks:'Thank you.',rest:'Let us rest here.'});
const CYCLE=30*60*1000,LIMIT=2147483000;
function worldClock(epoch,now){const minute=(1320+Math.floor((Math.max(0,now-epoch)%CYCLE)*1440/CYCLE))%1440;return {minute,phase:minute<300||minute>=1200?'night':minute<420?'dawn':minute<1080?'day':'dusk',cycleMs:CYCLE};}
function reaction(n){return n>=40?'trusted':n>=20?'welcomed':'unproven';}
function init(db,town,{wall=Date.now,mono=()=>performance.now()}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS social_party_v1(singleton INTEGER PRIMARY KEY CHECK(singleton=1),leader INTEGER REFERENCES players(id),invite INTEGER REFERENCES players(id),member INTEGER REFERENCES players(id),CHECK((leader IS NULL AND invite IS NULL AND member IS NULL) OR (leader IS NOT NULL AND (invite IS NULL OR invite<>leader) AND (member IS NULL OR member<>leader) AND (invite IS NULL OR member IS NULL))));
 CREATE TABLE IF NOT EXISTS social_player_v1(player INTEGER PRIMARY KEY REFERENCES players(id),sequence INTEGER NOT NULL DEFAULT 0 CHECK(sequence BETWEEN 0 AND 2147483000),allegiance TEXT CHECK(allegiance IN ('keepers','artisans','wardens')));
 CREATE TABLE IF NOT EXISTS social_clock_v1(singleton INTEGER PRIMARY KEY CHECK(singleton=1),epoch INTEGER NOT NULL CHECK(epoch>=0));`);
 db.prepare('INSERT OR IGNORE INTO social_party_v1 VALUES (1,NULL,NULL,NULL)').run();
 db.prepare('INSERT OR IGNORE INTO social_clock_v1 VALUES (1,?)').run(wall());
 const epoch=db.prepare('SELECT epoch FROM social_clock_v1 WHERE singleton=1').get().epoch;
 for(const p of db.prepare('SELECT id FROM players').all())db.prepare('INSERT OR IGNORE INTO social_player_v1(player) VALUES (?)').run(p.id);
 const party=()=>db.prepare('SELECT leader,invite,member FROM social_party_v1 WHERE singleton=1').get();
 const player=id=>db.prepare('SELECT sequence,allegiance FROM social_player_v1 WHERE player=?').get(id);
 const setParty=(leader,invite,member)=>db.prepare('UPDATE social_party_v1 SET leader=?,invite=?,member=? WHERE singleton=1').run(leader,invite,member);
 const seen=new Map(),rate=new Map();let signals=[],nextSignal=0;
 function location(id){const t=town.view(id);return {room:t.town.interior?`workshop:${id}`:'lantern-square',x:t.town.x,z:t.town.z,standing:t.standing};}
 function view(id){const now=mono();seen.set(id,now);signals=signals.filter(s=>now-s.at<30000);const p=player(id),g=party(),loc=location(id),peer=1-id;const other=seen.has(peer)&&now-seen.get(peer)<15000?location(peer):null;return {sequence:p.sequence,allegiance:p.allegiance,standing:loc.standing,reactions:Object.fromEntries(FACTIONS.map(f=>[f,reaction(loc.standing[f])])),party:{leader:g.leader,invite:g.invite,members:g.leader===null?[]:g.member===null?[g.leader]:[g.leader,g.member]},room:loc.room,presence:other&&other.room===loc.room?[{id:peer,x:other.x,z:other.z}]:[],signals:signals.filter(s=>s.room===loc.room&&s.recipients.includes(id)).map(({id,sender,code})=>({id,sender,code,text:SIGNALS[code]})),world:worldClock(epoch,wall())};}
 function command(id,c){
  if(!c||typeof c!=='object'||Array.isArray(c)||!Number.isSafeInteger(c.sequence)||c.sequence<1||c.sequence>LIMIT)return {status:400,error:'invalid sequence'};
  const keys=Object.keys(c).sort().join(','),simple=keys==='op,sequence'&&['invite','accept','decline','revoke','leave','transfer','renounce'].includes(c.op),keyed=keys==='key,op,sequence'&&typeof c.key==='string'&&((c.op==='pledge'&&FACTIONS.includes(c.key))||(c.op==='signal'&&Object.hasOwn(SIGNALS,c.key)));
  if(!simple&&!keyed)return {status:400,error:'invalid social command'};
  const p=player(id);if(c.sequence!==p.sequence+1)return {status:409,error:'sequence mismatch',sequence:p.sequence};
  const now=mono();if(rate.has(id)&&now-rate.get(id)<250)return {status:429,error:'social rate limit'};
  const g=party(),peer=1-id;let applied=false,signal=null;
  db.exec('BEGIN IMMEDIATE');try{
   switch(c.op){
    case 'invite': if(g.leader===null){setParty(id,peer,null);applied=true;} break;
    case 'accept': if(g.invite===id){setParty(g.leader,null,id);applied=true;} break;
    case 'decline': if(g.invite===id){setParty(null,null,null);applied=true;} break;
    case 'revoke': if(g.leader===id&&g.invite!==null){setParty(null,null,null);applied=true;} break;
    case 'transfer': if(g.leader===id&&g.member===peer){setParty(peer,null,id);applied=true;} break;
    case 'leave': if(g.leader===id||g.member===id){setParty(null,null,null);applied=true;} break;
    case 'pledge': if(p.allegiance===null&&location(id).standing[c.key]>=20){db.prepare('UPDATE social_player_v1 SET allegiance=? WHERE player=?').run(c.key,id);applied=true;} break;
    case 'renounce': if(p.allegiance!==null){db.prepare('UPDATE social_player_v1 SET allegiance=NULL WHERE player=?').run(id);applied=true;} break;
    case 'signal': {const loc=location(id),recipients=[id];if(seen.has(peer)&&now-seen.get(peer)<15000&&location(peer).room===loc.room)recipients.push(peer);signal={id:++nextSignal,sender:id,code:c.key,room:loc.room,recipients,at:now};applied=true;break;}
   }
   db.prepare('UPDATE social_player_v1 SET sequence=? WHERE player=?').run(c.sequence,id);db.exec('COMMIT');
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
  if(signal){signals.push(signal);if(signals.length>64)signals.shift();}rate.set(id,now);return {status:200,applied,...view(id)};
 }
 return {view,command};
}
module.exports={init,worldClock,reaction};
