'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');const readline=require('node:readline');
const {DatabaseSync}=require('node:sqlite');const {start,provision}=require('./zone.cjs');
async function main(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skelly-native-view-')),dbPath=path.join(dir,'party.db');let zone,children=[];let checks=0;
 const check=(v,m)=>{assert.ok(v,m);++checks;};
 function driver(){const c=spawn(process.argv[3],[],{stdio:['pipe','pipe','inherit']});children.push(c);const iter=readline.createInterface({input:c.stdout})[Symbol.asyncIterator]();return async values=>{c.stdin.write(values.join(' ')+'\n');const r=await iter.next();if(r.done)throw Error('driver terminated');return Number(r.value);};}
 function flat(s){return [0,s.self,s.tick,s.chapter,s.result??-1,+s.complete,s.enemy.x,s.enemy.y,s.enemy.hp,s.enemy.target,s.enemy.strikeX,s.enemy.strikeY,...s.players.flatMap(p=>[p.x,p.y,p.hp,p.mana,p.xp,p.relics,p.stage,p.shards,p.sequence,p.downs,p.seal,p.ready]),...s.map.flat(),...s.markers.flat()];}
 try{const db=new DatabaseSync(dbPath),keys=provision(db);db.close();zone=await start({dbPath,wasmPath:process.argv[2],tickMs:25,realTime:false});const clients=[driver(),driver()];
  async function request(id,cmd){const r=await fetch(`http://127.0.0.1:${zone.port}/${cmd?'action':'state'}`,{headers:{Authorization:'Bearer '+keys[id],...(cmd?{'Content-Type':'application/json'}:{})},...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})});assert.equal(r.status,200);return r.json();}
  async function sync(id){check(await clients[id]([3])===1,'poll accepted');const s=await request(id);check(await clients[id](flat(s))===1,'actual snapshot accepted');return s;}
  await Promise.all([sync(0),sync(1)]);
  for(const action of [5,4,4,5])await Promise.all(clients.map(async(c,i)=>{const sequence=await c([1]);check(sequence>0,'next sequence allocated');const s=await request(i,{sequence,action,note:0});check(await c(flat(s))===1,'action snapshot accepted');}));
  // Simulate response loss after the server commits the action. Never retry the stale command.
  const seq=await clients[0]([1]);const committed=await request(0,{sequence:seq,action:4,note:0});check(await clients[0]([2])===1,'ambiguous response requires sync');check(await clients[0]([1])===0,'blocks further action');const recovered=await sync(0);check(recovered.players[0].sequence===seq,'server sequence recovered');check(recovered.players[0].x===committed.players[0].x,'no duplicate move');check(await clients[0]([1])===seq+1,'next sequence after recovery');check(await clients[0]([2])===1,'clear test in-flight');
  check(await clients[1](flat(recovered))===0,'wrong player snapshot rejected');await sync(1);
  await zone.close();zone=null;zone=await start({dbPath,wasmPath:process.argv[2],tickMs:25,realTime:false});const after=await sync(0);check(after.tick===recovered.tick,'durable snapshot survives restart');check(after.players[0].sequence===seq,'durable sequence survives restart');
  console.log(`${checks} checks: live server snapshots through native C++ session; two identities, lost response and restart`);
 }finally{if(zone)await zone.close();for(const c of children){c.stdin.end();c.kill();}fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
