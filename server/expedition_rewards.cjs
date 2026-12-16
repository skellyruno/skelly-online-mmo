'use strict';
// R29: a local operator pairs the two existing account slots with the two
// independent action-service slots. The client never supplies a URL, token,
// player ID, score or reward amount. A permanent first-clear trophy is cosmetic.
const http=require('node:http');
const ITEM='emblem:causeway';
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
function configuration(c){
 if(c==null)return null;
 if(!c||!Number.isInteger(c.port)||c.port<1024||c.port>65535||!Array.isArray(c.tokens)||c.tokens.length!==2||
    c.tokens.some(t=>typeof t!=='string'||!TOKEN.test(t))||c.tokens[0]===c.tokens[1])throw Error('Invalid private action trial configuration');
 return Object.freeze({port:c.port,tokens:Object.freeze([...c.tokens])});
}
function init(db){
 db.exec(`CREATE TABLE IF NOT EXISTS expedition_rewards_v1 (
 player INTEGER NOT NULL REFERENCES players(id),
 item TEXT NOT NULL CHECK(item='emblem:causeway'),
 PRIMARY KEY(player,item));`);
 const owned=db.prepare('SELECT 1 FROM expedition_rewards_v1 WHERE player=? AND item=?');
 const insert=db.prepare('INSERT OR IGNORE INTO expedition_rewards_v1 VALUES (?,?)');
 return {has:id=>!!owned.get(id,ITEM),grant:id=>insert.run(id,ITEM).changes===1};
}
function completed(v,id){
 const s=v?.state;
 if(v?.living?.continuous===true)return v.version===1&&v.self===id&&Array.isArray(s)&&s.length===37&&s.every(Number.isSafeInteger)&&s[0]===v.living.tick&&Number.isSafeInteger(v.living.clears)&&v.living.clears>0&&v.living.clears<=s[0]&&s[5]===2;
 return v?.version===1&&v.self===id&&Array.isArray(s)&&s.length===37&&s.every(Number.isSafeInteger)&&
   s[0]>0&&s[0]<=72000&&s[1]===1&&s[2]===0&&s[5]===2&&s[14+10*id]===1&&s[15+10*id]===1&&s[30]===0;
}
function snapshot(c,id){
 return new Promise((resolve,reject)=>{
  const req=http.get({hostname:'127.0.0.1',port:c.port,path:'/state',headers:{Authorization:'Bearer '+c.tokens[id]},agent:false},res=>{
   if(res.statusCode!==200){res.destroy();return reject(Error('Action service unavailable'));}
   let size=0;const chunks=[];
   res.on('data',b=>{size+=b.length;if(size>4096){res.destroy();req.destroy(Error('Oversized action state'));}else chunks.push(b);});
   res.on('error',reject);
   res.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch(e){reject(e);}});
  });
  const timer=setTimeout(()=>req.destroy(Error('Action service timeout')),2000);
  req.on('error',reject);req.on('close',()=>clearTimeout(timer));
 });
}
function service(db,config){
 const c=configuration(config),ledger=init(db),pending=new Set();
 const view=id=>({enabled:!!c,owned:ledger.has(id),item:ITEM,playUrl:c?'http://127.0.0.1:'+c.port+'/play':null});
 async function claim(id){
  if(ledger.has(id))return {status:200,result:'already_owned',...view(id)};
  if(!c)return {status:503,error:'Action trial not configured'};
  if(pending.has(id))return {status:429,error:'Claim already in progress'};
  pending.add(id);
  try{
   let v;try{v=await snapshot(c,id);}catch{return {status:503,error:'Action service unavailable'};}
   if(!completed(v,id))return {status:409,error:'Complete the trial and contribute to the victory first'};
   const granted=ledger.grant(id);
   return {status:200,result:granted?'awarded':'already_owned',...view(id)};
  }finally{pending.delete(id);}
 }
 return {view,claim};
}
module.exports={ITEM,configuration,init,completed,service};
