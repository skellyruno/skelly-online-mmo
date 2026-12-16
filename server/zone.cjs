'use strict';
// Local opt-in two-account legacy campaign or four-account settlement/ritual realm. No public binding.
// Every accepted batch is durable before clients see its result. Never accept client time/HP/XP.
const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const profile=require('./profile.cjs'), settlement=require('./settlement.cjs'), social=require('./social.cjs');
const expedition=require('./expedition_rewards.cjs'),wilderness=require('./wilderness_gateway.cjs'),economy=require('./wilderness_economy.cjs'),ritual=require('./ritual_combat.cjs');
const MAX_TICKS=10000, MAX_BODY=512, VERSION=2;
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const token=()=>crypto.randomBytes(32).toString('base64url');
function provision(db,count=2){
  if(![2,4,6].includes(count))throw Error("Provision exactly two, four or six accounts");
  db.exec(`CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY CHECK(id>=0 AND id<${count}), token_hash TEXT NOT NULL UNIQUE); CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL); CREATE TABLE IF NOT EXISTS ticks(id INTEGER PRIMARY KEY, actions TEXT NOT NULL);`);
  const old=db.prepare('SELECT count(*) AS n FROM players').get().n;
  if(old)throw Error('Already provisioned; preserve existing identities.');
  const tokens=Array.from({length:count},token);db.exec('BEGIN IMMEDIATE');
  try {tokens.forEach((t,i)=>db.prepare('INSERT INTO players VALUES (?,?)').run(i,hash(t)));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  return tokens;
}
async function start({dbPath,wasmPath,port=0,tickMs=450,realTime=true,previewPath=null,actionTrial=null,allowLargePreview=false}){
  // Separate SQLite lock database holds a writer reservation for the entire process lifetime.
  // Unlike a PID file, the OS releases the lock on a crash. Canonicalize symlink aliases.
  if(!Number.isInteger(tickMs)||tickMs<10||tickMs>60000)throw Error('Invalid tick cadence');
  const cap=allowLargePreview===true?128*1024*1024:8_000_000;
  if(previewPath!==null&&fs.statSync(previewPath).size>cap)throw Error('Preview exceeds size limit');
  const preview=previewPath===null?null:fs.readFileSync(previewPath);
  if(preview&&preview.length>cap)throw Error('Preview exceeds size limit');
  const canonical=fs.realpathSync(dbPath);
  if(fs.statSync(canonical).nlink!==1)throw Error('Hard-linked databases are not supported');
  const lock=new DatabaseSync(canonical+'.writer-lock');
  let db,server,timer,closed=false,closing=false,closePromise;
  function release(){if(closed)return;closed=true;clearInterval(timer);try{if(db)db.close();}finally{try{lock.close();}catch{}}}
  try{
  lock.exec('PRAGMA busy_timeout=0;');
  try{lock.exec('BEGIN IMMEDIATE');}catch(e){throw Error('Party database already has a writer: '+e.message);}
  db=new DatabaseSync(canonical);db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON;');
  const ids=db.prepare('SELECT id FROM players ORDER BY id').all().map(p=>p.id);const capacity=ids.length;if(![2,4,6].includes(capacity)||ids.some((id,i)=>id!==i))throw Error('Provision two, four or six contiguous accounts before starting.');if(capacity>2&&actionTrial)throw Error('Expanded realm does not support the legacy action bridge.');
  profile.init(db);economy.init(db);
  const town=settlement.init(db), community=social.init(db,town), trials=expedition.service(db,actionTrial),wild=wilderness.service(db,actionTrial),rites=ritual.init(db,town);
  const bytes=fs.readFileSync(wasmPath), signature=VERSION+':'+hash(bytes);
  db.prepare('INSERT OR IGNORE INTO meta VALUES (?,?)').run('rules',signature);
  if(db.prepare('SELECT v FROM meta WHERE k=?').get('rules').v!==signature)throw Error('Rules changed: explicit save migration required.');
  const {instance}=await WebAssembly.instantiate(bytes), e=instance.exports;e.__wasm_call_ctors();e.zone_reset();
  let ticks=0, halted=false;const pending=new Map();
  function validateBatch(actions){
    if(!Array.isArray(actions)||actions.length>2)throw Error('Invalid journal batch');
    let previous=-1;
    for(const a of actions){
      if(!Array.isArray(a)||a.length!==4||!a.every(Number.isSafeInteger))throw Error('Invalid journal action');
      const [id,seq,action,note]=a;
      if(id<0||id>1||id<=previous||seq<1||seq>2147483647||seq<=e.zone_state(id,8)||action<0||action>10||note<0||note>11)throw Error('Invalid journal command');
      previous=id;
    }
  }
  function apply(actions){validateBatch(actions);const results=actions.map(a=>e.zone_action(...a));e.zone_step();return results;}
  for(const row of db.prepare('SELECT id,actions FROM ticks ORDER BY id').iterate()){
    if(row.id!==ticks+1||row.id>MAX_TICKS)throw Error('Invalid journal order');apply(JSON.parse(row.actions));ticks=row.id;
  }
  const names=['x','y','hp','mana','xp','relics','stage','shards','sequence','downs','seal','ready'];
  function snapshot(id){const players=[0,1].map(i=>Object.fromEntries(names.map((k,j)=>[k,e.zone_state(i,j)])));const items=['relic:lantern','relic:chapel','relic:vault'];return {self:id,tick:ticks,chapter:e.zone_info(7),complete:!!e.zone_info(8),inventory:items.slice(0,players[id].relics),profile:{...profile.read(db,id,players[id].xp,players[id].relics,!!e.zone_info(8)),ritual:rites.view(id).character},map:Array.from({length:9},(_,y)=>Array.from({length:13},(_,x)=>e.zone_tile(x,y))),markers:Array.from({length:3},(_,i)=>[e.zone_marker(i,0),e.zone_marker(i,1)]),players,enemy:{x:e.zone_info(1),y:e.zone_info(2),hp:e.zone_info(3),target:e.zone_info(4),strikeX:e.zone_info(5),strikeY:e.zone_info(6)}};}
  const send=(res,status,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}};
  const fail=(res,status,error)=>send(res,status,{error});
  function advance(){
    if(halted||closing||capacity>2)return;
    const inCombat=e.zone_info(3)>0&&[0,1].some(i=>e.zone_state(i,6)===2&&e.zone_state(i,2)>0);
    if(!pending.size&&!(realTime&&inCombat))return;
    const batch=[...pending.values()].sort((a,b)=>a.args[0]-b.args[0]);pending.clear();
    if(ticks>=MAX_TICKS){for(const a of batch)fail(a.res,507,'journal limit; migration required');return;}
    // Record the batch first. If execution fails after commit, stop and recover by replay.
    try {const actions=batch.map(a=>a.args);db.prepare('INSERT INTO ticks VALUES (?,?)').run(ticks+1,JSON.stringify(actions));const results=apply(actions);++ticks;batch.forEach((a,i)=>send(a.res,200,{result:results[i],...snapshot(a.args[0])}));}
    catch(err){halted=true;console.error('Zone halted:',err.message);batch.forEach(a=>fail(a.res,503,'zone halted; restart required'));}
  }
  server=http.createServer(async(req,res)=>{
    try{
      if(halted||closing)return fail(res,503,'zone unavailable');
      const localOrigin='http://127.0.0.1:'+server.address().port;
      if(req.headers.origin&&req.headers.origin!==localOrigin)return fail(res,403,'origin not allowed');
      if(req.method==='GET'&&req.url==='/play'&&preview){if(req.headers.host!==localOrigin.slice(7))return fail(res,403,'loopback host required');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});return res.end(preview);}
      if(req.method==='GET'&&req.url==='/wilderness/play'&&wild.enabled){
        if(req.headers.host!==localOrigin.slice(7))return fail(res,403,'loopback host required');
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"});return res.end(wild.preview);
      }
      const m=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization||'');
      const player=m&&db.prepare('SELECT id FROM players WHERE token_hash=?').get(hash(m[1]));
      if(!player)return fail(res,401,'unauthorized');const id=player.id;
      if(capacity>2&&['/state','/action','/profile'].includes(req.url))return fail(res,409,'Legacy action campaign requires a two-account realm');
      if(req.method==='GET'&&req.url==='/realm')return send(res,200,{capacity,online:community.population(),legacyAction:capacity===2});
      if(req.method==='GET'&&req.url==='/ritual')return send(res,200,{self:id,ritual:rites.view(id)});
      if(req.method==='GET'&&req.url==='/social')return send(res,200,{self:id,...community.view(id)});
      if(req.method==='GET'&&req.url==='/settlement')return send(res,200,{self:id,...town.view(id)});
      if(req.method==='GET'&&req.url==='/wilderness/economy')return send(res,200,{self:id,economy:economy.view(db,id)});
      if(req.method==='GET'&&req.url==='/expedition')return send(res,200,{self:id,...trials.view(id),bridge:wild.enabled,progress:wild.view(id)});
      if(req.method==='GET'&&['/wilderness/layout','/wilderness/state'].includes(req.url)){
        if(req.headers.host!==localOrigin.slice(7))return fail(res,403,'loopback host required');
        const r=await wild.request(id,req.url.slice(11));return send(res,r.status,r.data);
      }
      if(req.method==='GET'&&req.url==='/state')return send(res,200,snapshot(id));
      if(req.method!=='POST'||!['/action','/profile','/settlement','/social','/expedition','/wilderness/input','/wilderness/sync','/wilderness/economy','/ritual'].includes(req.url))return fail(res,404,'unknown route');
      if(req.headers['content-type']!=='application/json')return fail(res,415,'JSON required');
      let size=0,buf=[];for await(const chunk of req){size+=chunk.length;if(size>(req.url==='/social'?2048:MAX_BODY)){fail(res,413,'body too large');return;}buf.push(chunk);}
      if(closing||halted)return fail(res,503,'zone unavailable');
      let cmd;try{cmd=JSON.parse(Buffer.concat(buf).toString('utf8'));}catch{return fail(res,400,'invalid JSON');}
      if(req.url==='/ritual'){const {status,...result}=rites.command(id,cmd);return send(res,status,{self:id,...result});}
      if(req.url==='/wilderness/economy'){
        if(req.headers.host!==localOrigin.slice(7))return fail(res,403,'loopback host required');
        const {status,...result}=economy.command(db,town,id,cmd);return send(res,status,{self:id,...result});
      }
      if(req.url==='/wilderness/sync'){
        if(req.headers.host!==localOrigin.slice(7))return fail(res,403,'loopback host required');
        if(!cmd||Object.keys(cmd).join(',')!=='action'||cmd.action!=='sync')return fail(res,400,'invalid wilderness sync');
        const r=await wild.request(id,'/sync');return send(res,r.status,r.data);
      }
      if(req.url==='/wilderness/input'){
        if(req.headers.host!==localOrigin.slice(7))return fail(res,403,'loopback host required');
        const r=await wild.request(id,'/input',cmd);return send(res,r.status,r.data);
      }
      if(req.url==='/expedition'){
        if(!cmd||Object.keys(cmd).join(',')!=='action'||cmd.action!=='claim')return fail(res,400,'invalid expedition command');
        const {status,...result}=await trials.claim(id);return send(res,status,{self:id,...result,bridge:wild.enabled,progress:wild.view(id)});
      }
      if(req.url==='/social'){const {status,...result}=community.command(id,cmd);return send(res,status,{self:id,...result});}
      if(req.url==='/settlement'){const {status,...result}=town.command(id,cmd);return send(res,status,{self:id,...result});}
      if(req.url==='/profile'){
        if(!cmd||Object.keys(cmd).sort().join(',')!=='action,item'||!['craft','equip'].includes(cmd.action)||typeof cmd.item!=='string'||cmd.item.length>64)return fail(res,400,'invalid profile command');
        const result=profile.mutate(db,id,cmd,e.zone_state(id,4),e.zone_state(id,5),!!e.zone_info(8));
        return send(res,200,{result,...snapshot(id)});
      }
      if(!cmd||Object.keys(cmd).sort().join(',')!=='action,note,sequence'||![cmd.action,cmd.note,cmd.sequence].every(Number.isSafeInteger)||cmd.action<0||cmd.action>10||cmd.note<0||cmd.note>11||cmd.sequence<1||cmd.sequence>2147483647)return fail(res,400,'invalid command');
      if(cmd.sequence<=e.zone_state(id,8))return fail(res,409,'replayed sequence');
      if(pending.has(id))return fail(res,429,'one action per tick');
      pending.set(id,{args:[id,cmd.sequence,cmd.action,cmd.note],res});
    }catch(err){console.error('request failed:',err.message);fail(res,500,'request failed');}
  });server.requestTimeout=5000;server.headersTimeout=5000;server.maxConnections=32;
  timer=setInterval(advance,tickMs);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {port:server.address().port,close(){if(closePromise)return closePromise;closing=true;clearInterval(timer);for(const a of pending.values())fail(a.res,503,'shutting down');pending.clear();closePromise=new Promise(r=>server.close(r)).finally(release);return closePromise;}};
  }catch(err){if(server&&server.listening)await new Promise(r=>server.close(r));release();throw err;}
}
module.exports={start,provision};
if(require.main===module){const [mode,dbPath,wasmPath,port,previewPath]=process.argv.slice(2);if(!dbPath)throw Error('Usage: node server/zone.cjs provision DB [2|4|6] | serve DB WASM [PORT]');if(mode==='provision'){const db=new DatabaseSync(dbPath);try{console.log(JSON.stringify({tokens:provision(db,wasmPath===undefined?2:Number(wasmPath))}));}finally{db.close();}}else if(mode==='serve'){start({dbPath,wasmPath,port:Number(port||8787),previewPath:previewPath||null}).then(z=>console.log('Loopback zone listening on '+z.port)).catch(e=>{console.error(e);process.exitCode=1;});}else throw Error('unknown mode');}
