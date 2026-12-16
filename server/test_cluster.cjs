'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{spawn}=require('node:child_process'),{once}=require('node:events');
const {start,provision}=require('./zone.cjs'),{startCluster}=require('./cluster.cjs'),{cultivation}=require('./profile.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skelly-cluster-'));const wasmPath=process.argv[2];let cluster,child,checks=0;
 const check=(v,m)=>{assert.ok(v,m);++checks;};const parties=[],keys=[];
 const req=async(p,id,route='/state',body,token=keys[p][id])=>{const res=await fetch(`http://127.0.0.1:${cluster.ports['party'+p]}${route}`,{headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})});return {status:res.status,data:await res.json()};};
 try{
  for(let i=0;i<8;i++){const dbPath=path.join(dir,`party${i}.db`),db=new DatabaseSync(dbPath);keys.push(provision(db));db.close();parties.push({id:'party'+i,dbPath});}
  cluster=await startCluster({parties,wasmPath,tickMs:20,realTime:false});
  check(new Set(Object.values(cluster.ports)).size===8,'unique listeners');
  await assert.rejects(start({dbPath:parties[0].dbPath,wasmPath}),/already has a writer/);++checks;
  // Cross-process writer protection must not depend on a JS in-memory mutex.
  const attempt=spawn(process.execPath,[path.join(__dirname,'zone.cjs'),'serve',parties[0].dbPath,wasmPath,'0'],{stdio:['ignore','pipe','pipe']});let errors='';attempt.stderr.on('data',b=>errors+=b);const [code]=await once(attempt,'exit');check(code!==0&&errors.includes('already has a writer'),'cross-process database reservation');
  const all=await Promise.all(parties.flatMap((_,p)=>[0,1].map(i=>req(p,i))));check(all.every((r,i)=>r.status===200&&r.data.self===i%2&&r.data.tick===0),'all sixteen identities');
  for(let p=0;p<8;p++)check((await req(p,0,'/state',undefined,keys[(p+1)%8][0])).status===401,'party token isolation');
  const seq=Array.from({length:8},()=>[0,0]);
  const command=(p,id,action,note=0)=>req(p,id,'/action',{action,note,sequence:++seq[p][id]});
  const profile=(p,id,action,item)=>req(p,id,'/profile',{action,item});
  const pair=async(p,a,b=a,n=0)=>{const out=await Promise.all([command(p,0,a,n),command(p,1,b,n)]);check(out.every(x=>x.status===200),'pair');return (await req(p,0)).data;};
  check((await profile(0,0,'craft','mask:lantern')).data.result==='locked','locked recipe');
  check((await profile(0,0,'equip','mask:lantern')).data.result==='not_owned','equip requires ownership');
  check((await profile(0,0,'craft','__proto__')).data.result==='invalid_item','prototype pollution name denied');
  check((await req(0,0,'/profile',{action:'craft',item:'mask:lantern',cost:0})).status===400,'client price rejected');
  // All eight zones run concurrently; only party zero progresses into combat.
  const batch=await Promise.all(parties.map((_,p)=>pair(p,5)));check(batch.every(s=>s.players.every(x=>x.stage===1)),'all parties start');
  for(let i=0;i<20;i++){const states=await Promise.all(parties.slice(1).map((_,p)=>pair(p+1,i%2===0?4:3)));check(states.every(s=>s.players.every(x=>x.stage===1&&x.x===(i%2===0?2:1))),'parallel party movement');}
  let last=(await req(0,0)).data;check(last.tick===1&&last.players.every(x=>x.x===1),'no cross-zone mutation');
  const dist=(p,g)=>Math.abs(p.x-g[0])+Math.abs(p.y-g[1]);
  function route(p,g){let q=[[p.x,p.y,[]]],seen=new Set([p.x+','+p.y]);for(let [x,y,a] of q){if(x===g[0]&&y===g[1])return a[0]||0;for(let [dx,dy,d] of [[1,0,4],[-1,0,3],[0,1,2],[0,-1,1]]){const k=(x+dx)+','+(y+dy);if(last.map[y+dy]?.[x+dx]&&!seen.has(k)){seen.add(k);q.push([x+dx,y+dy,[...a,d]]);}}}throw Error('route');}
  async function go(g){for(let i=0;i<50&&!last.players.every(p=>dist(p,g)===0);i++)last=await pair(0,...last.players.map(p=>route(p,g)));check(last.players.every(p=>dist(p,g)===0),'arrived');}
  for(let c=0;c<3;c++){
   if(c)last=await pair(0,5);
   for(let i=0;i<3;i++){await go(last.markers[i]);if(c&&i===2){for(const n of [0,c===1?4:3,7])last=await pair(0,7,7,n);}last=await pair(0,5);}
   for(let i=0;i<180&&last.enemy.hp>0;i++){
    const g=[last.enemy.x,last.enemy.y];last=await pair(0,...last.players.map((p,id)=>!p.hp?9:last.enemy.target===id?8:dist(p,g)<=2?6:route(p,g)));
   }
   check(last.enemy.hp===0&&last.players.every(p=>p.stage===3),'guardian cleared');await go([1,1]);last=await pair(0,5);
   const item=['mask:lantern','cloak:chapel','emblem:vault'][c];
   const crafted=await Promise.all(Array.from({length:8},()=>profile(0,0,'craft',item)));check(crafted.filter(r=>r.data.result==='crafted').length===1&&crafted.filter(r=>r.data.result==='already_owned').length===7,'idempotent simultaneous crafting');
   check((await profile(0,0,'equip',item)).data.result==='equipped','equip crafted');
   check((await profile(0,1,'equip',item)).data.result==='not_owned','other player cannot equip');
   const s=(await req(0,0)).data;check(s.profile.credits===[1,1,0][c]&&s.profile.crafted.length===c+1,'server-owned wallet');
   check(s.profile.cultivation.realm===1,'trial gates realm transition');
   last=await pair(0,5);
  }
  const before=(await req(0,0)).data;check(before.complete&&before.profile.cultivation.level===10&&before.profile.cultivation.realm===2&&before.profile.cultivation.trialCleared,'completed trial unlocks next realm');
  check(before.profile.crafted.length===3&&Object.keys(before.profile.equipment).length===3,'all three cosmetics');
  check((await req(0,1)).data.profile.credits===9,'separate credits');
  check((await req(1,0)).data.profile.crafted.length===0,'separate zone inventory');
  check(cultivation(100000,2,false).level===9&&cultivation(100000,3,true).level===18,'future trials cannot be skipped');
  await cluster.close();cluster=null;cluster=await startCluster({parties,wasmPath,tickMs:20,realTime:false});check(JSON.stringify((await req(0,0)).data)===JSON.stringify(before),'all campaign/profile state survives restart');
  await cluster.close();cluster=null;
  // A killed process releases its writer lock without manual stale-file removal.
  child=spawn(process.execPath,[path.join(__dirname,'zone.cjs'),'serve',parties[0].dbPath,wasmPath,'0'],{stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('child start timeout')),5000);child.stdout.on('data',b=>{if(String(b).includes('Loopback zone listening')){clearTimeout(timer);resolve();}});child.once('exit',()=>{clearTimeout(timer);reject(Error('child exited'));});});
  const exited=once(child,'exit');child.kill('SIGKILL');await exited;child=null;
  cluster=await startCluster({parties,wasmPath,tickMs:20,realTime:false});check(JSON.stringify((await req(0,0)).data)===JSON.stringify(before),'crash releases writer reservation and preserves state');
  console.log(`${checks} assertions passed; eight isolated parties / sixteen authenticated clients; three dungeon chapters; cosmetic crafting/equipment, trial gate, concurrent claims and crash recovery`);
 }finally{if(child)child.kill('SIGKILL');if(cluster)await cluster.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
