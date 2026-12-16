'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const {DatabaseSync}=require('node:sqlite');const {start,provision}=require('./zone.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skelly-zone-'));const dbPath=path.join(dir,'zone.db');const wasmPath=process.argv[2];let z, checks=0;
 function check(v,m){assert.ok(v,m);++checks;}
 try{const db=new DatabaseSync(dbPath),keys=provision(db);db.close();z=await start({dbPath,wasmPath,tickMs:35,realTime:false});
  let seq=[0,0], last;
  async function req(id,route,body,key=keys[id]){const r=await fetch(`http://127.0.0.1:${z.port}${route}`,{headers:{Authorization:'Bearer '+key,...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{method:'POST',body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
  async function pair(a,b=a,n=0){const result=await Promise.all([req(0,'/action',{action:a,note:n,sequence:++seq[0]}),req(1,'/action',{action:b,note:n,sequence:++seq[1]})]);check(result.every(r=>r.status===200),'both clients accepted');last=(await req(0,'/state')).data;return result;}
  async function restart(){const saved=last;await z.close();z=null;z=await start({dbPath,wasmPath,tickMs:35,realTime:false});check(JSON.stringify((await req(0,'/state')).data)===JSON.stringify(saved),'durable state after restart');}
  check((await req(0,'/state',undefined,'x'.repeat(43))).status===401,'invalid token');
  check((await req(0,'/action',{action:5,note:0,sequence:1,id:1})).status===400,'spoof rejected');
  check((await req(0,'/action',{action:5,note:0,sequence:1,hp:9000})).status===400,'client HP rejected');
  check((await req(0,'/state')).data.self===0&&(await req(1,'/state')).data.self===1,'separate identities');
  const dist=(p,g)=>Math.abs(p.x-g[0])+Math.abs(p.y-g[1]);
  function route(p,g){let q=[[p.x,p.y,[]]],seen=new Set([p.x+','+p.y]);for(let [x,y,a] of q){if(x===g[0]&&y===g[1])return a[0]||0;for(let [dx,dy,d] of [[1,0,4],[-1,0,3],[0,1,2],[0,-1,1]]){let k=(x+dx)+','+(y+dy);if(last.map[y+dy]?.[x+dx]&&!seen.has(k)){seen.add(k);q.push([x+dx,y+dy,[...a,d]]);}}}throw Error('route');}
  async function go(g){for(let i=0;i<50&&!last.players.every(p=>dist(p,g)===0);i++)await pair(...last.players.map(p=>route(p,g)));check(last.players.every(p=>dist(p,g)===0),'both reached '+g);}
  for(let c=0;c<3;c++){
   await pair(5);check(last.chapter===c&&last.players.every(p=>p.stage===1),'quest both chapter '+c);
   if(c===0){const before=last.tick;check((await req(0,'/action',{action:4,note:0,sequence:1})).status===409,'replay');check((await req(0,'/state')).data.tick===before,'replay no tick');await pair(4,0);check(last.players[0].x===2&&last.players[1].x===1,'independent player movement');}
   for(let i=0;i<3;i++){
    await go(last.markers[i]);
    if(c&&i===2){await pair(5);check(last.players.every(p=>p.shards===3),'seal locked');for(let n of [0,c===1?3:4,7])await pair(7,7,n);check(last.players.every(p=>!p.seal),'wrong chord denied');for(let n of [0,c===1?4:3,7])await pair(7,7,n);check(last.players.every(p=>p.seal),'seal open');}
    await pair(5);check(last.players.every(p=>p.shards===(1<<(i+1))-1),'shards both');
   }
   check(last.players.every(p=>p.stage===2),'guardian both');await restart();
   if(c===0){
    const startTick=last.tick, startHP=last.players.reduce((n,p)=>n+p.hp,0);
    await z.close();z=null;z=await start({dbPath,wasmPath,tickMs:40,realTime:true});
    for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,40));last=(await req(0,'/state')).data;if(last.players.reduce((n,p)=>n+p.hp,0)<startHP)break;}
    check(last.tick>startTick&&last.players.reduce((n,p)=>n+p.hp,0)<startHP,'autonomous real-time enemy attack without client commands');
    await z.close();z=null;z=await start({dbPath,wasmPath,tickMs:35,realTime:false});last=(await req(0,'/state')).data;check(last.tick>startTick,'autonomous ticks persist');
   }
   for(let i=0;i<180&&last.enemy.hp>0;i++){
    const g=[last.enemy.x,last.enemy.y];const acts=last.players.map((p,id)=>{if(!p.hp)return 9;if(last.enemy.target===id)return 8;if(dist(p,g)<=2)return 6;return route(p,g);});const result=await pair(...acts);
    // If a wall blocks a spell, take a shortest step around it rather than spam.
    if(result.some(r=>r.data.result===4))await pair(...result.map((r,id)=>r.data.result===4?route(last.players[id],[last.enemy.x,last.enemy.y]):0));
   }
   check(last.enemy.hp===0&&last.players.every(p=>p.stage===3&&p.xp===c*150+50),'cooperative kill and credit chapter '+c);
   await go([1,1]);await pair(5);check(last.players.every(p=>p.stage===4&&p.xp===(c+1)*150&&p.relics===c+1),'both earn relics');
   await pair(5,0);check(last.chapter===c&&!last.complete&&last.players[0].ready===1,'one vote cannot advance');await restart();await pair(0,5);
   check(last.chapter===Math.min(c+1,2),'chapter advance');
  }
  check(last.complete&&last.inventory.length===3&&last.players.every(p=>p.xp===450&&p.relics===3),'complete campaign');await pair(5);check(last.players.every(p=>p.xp===450&&p.relics===3),'duplicate rewards denied');await restart();check((await req(1,'/state')).data.inventory.length===3,'second client inventory persists');
  console.log(`${checks} assertions passed; two authenticated HTTP clients; ${last.tick} durable shared ticks; three chapters, two dungeons, both players XP 450, three relics after restart`);
 }finally{if(z)await z.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
