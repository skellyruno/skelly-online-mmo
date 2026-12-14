'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs'),{init}=require('./social.cjs');
(async()=>{
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};let mono=1000,wall=1800000000000;
 const db=new DatabaseSync(':memory:');provision(db);const states=[{interior:false,x:1,z:1},{interior:false,x:2,z:1}];const town={view:id=>({town:states[id],standing:{keepers:40,artisans:0,wardens:0}})};
 let s=init(db,town,{mono:()=>mono,wall:()=>wall});const send=(id,op,extra={})=>{mono+=1000;return s.command(id,{op,sequence:s.view(id).sequence+1,...extra})};
 const chat=(text,channel='local')=>{s.view(1);eq(send(0,'chat',{channel,text}).applied,true);return s.view(0).chat.messages.at(-1).receipt;};
 const report=(id,receipt,reason='spam')=>send(id,'report',{receipt,reason});const rows=()=>db.prepare('SELECT * FROM social_report_v1 ORDER BY created,receipt').all();
 let receipt=chat('original evidence');eq(s.view(1).chat.messages[0].receipt,receipt);eq(report(0,receipt).applied,false);eq(report(1,'00000000-0000-0000-0000-000000000000').applied,false);eq(report(1,receipt,'bad').status,400);
 eq(send(1,'report',{receipt,reason:'spam',text:'forged'}).status,400);eq(report(1,receipt).applied,true);eq(report(1,receipt).applied,false);eq(rows().length,1);eq(rows()[0].message,'original evidence');eq(rows()[0].reporter,1);eq(rows()[0].sender,0);eq(rows()[0].reason,'spam');eq(Object.hasOwn(s.view(0).chat,'reports'),false);
 states[1].interior=true;receipt=chat('room private');eq(report(1,receipt).applied,false);states[1].interior=false;eq(report(1,receipt).applied,false);
 receipt=chat('expires');mono+=300001;eq(report(1,receipt).applied,false);eq(rows().length,1);
 for(let i=0;i<19;i++)eq(report(1,chat('evidence '+i)).applied,true);eq(rows().length,20);eq(report(1,chat('limit')).applied,false);
 wall+=86400001;eq(report(1,chat('next day')).applied,true);eq(rows().length,21);
 s=init(db,town,{mono:()=>mono,wall:()=>wall});eq(s.view(1).chat.messages.length,0);eq(rows().length,21);eq(report(1,receipt).applied,false);
 wall+=30*86400000+1;s.view(1);eq(rows().length,0);db.close();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skelly-reports-'));let zone;try{const dbPath=path.join(dir,'world.db'),d=new DatabaseSync(dbPath),tokens=provision(d);d.close();zone=await start({dbPath,wasmPath:process.argv[2],realTime:false});const req=async(id,body,token=tokens[id])=>{const r=await fetch(`http://127.0.0.1:${zone.port}/social`,{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()}};
 await req(1);const m=(await req(0,{op:'chat',channel:'local',text:'HTTP evidence',sequence:1})).data.chat.messages[0];eq(m.text,'HTTP evidence');const body={op:'report',receipt:m.receipt,reason:'harassment',sequence:1};eq((await req(1,body,'x'.repeat(43))).status,401);eq((await req(1,body)).data.applied,true);eq((await req(1,body)).status,409);eq((await req(0)).data.chat.messages[0].text,'HTTP evidence');await zone.close();zone=null;
 const review=JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'review_reports.cjs'),dbPath],{encoding:'utf8'}));eq(review.reports.length,1);eq(review.reports[0].message,'HTTP evidence');zone=await start({dbPath,wasmPath:process.argv[2],realTime:false});eq((await req(1)).data.chat.messages.length,0);eq((await req(1,{...body,sequence:2})).data.applied,false);
 console.log(`${checks} reporting checks passed: provenance, consent, scope, expiry, quota, deduplication, authentication, replay, restart and operator review.`);
 }finally{if(zone)await zone.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
