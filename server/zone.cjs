'use strict';
// Local, opt-in two-player zone. No public account signup, no external binding.
// Every accepted batch is durable before clients see its result. Never accept client time/HP/XP.
const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const MAX_TICKS=10000, MAX_BODY=512, VERSION=2;
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const token=()=>crypto.randomBytes(32).toString('base64url');
function provision(db){
  db.exec('CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY CHECK(id IN (0,1)), token_hash TEXT NOT NULL UNIQUE); CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL); CREATE TABLE IF NOT EXISTS ticks(id INTEGER PRIMARY KEY, actions TEXT NOT NULL);');
  const old=db.prepare('SELECT count(*) AS n FROM players').get().n;
  if(old)throw Error('Already provisioned; preserve existing identities.');
  const tokens=[token(),token()];db.exec('BEGIN IMMEDIATE');
  try {tokens.forEach((t,i)=>db.prepare('INSERT INTO players VALUES (?,?)').run(i,hash(t)));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  return tokens;
}
async function start({dbPath,wasmPath,port=0,tickMs=450,realTime=true}){
  const db=new DatabaseSync(dbPath);db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000;');
  if(db.prepare('SELECT count(*) AS n FROM players').get().n!==2)throw Error('Provision two players before starting.');
  const bytes=fs.readFileSync(wasmPath), signature=VERSION+':'+hash(bytes);
  db.prepare('INSERT OR IGNORE INTO meta VALUES (?,?)').run('rules',signature);
  if(db.prepare('SELECT v FROM meta WHERE k=?').get('rules').v!==signature)throw Error('Rules changed: explicit save migration required.');
  const {instance}=await WebAssembly.instantiate(bytes), e=instance.exports;e.__wasm_call_ctors();e.zone_reset();
  let ticks=0, halted=false;const pending=new Map();
  function apply(actions){const results=actions.map(a=>e.zone_action(...a));e.zone_step();return results;}
  for(const row of db.prepare('SELECT id,actions FROM ticks ORDER BY id').iterate()){
    if(row.id!==ticks+1||row.id>MAX_TICKS)throw Error('Invalid journal order');apply(JSON.parse(row.actions));ticks=row.id;
  }
  const names=['x','y','hp','mana','xp','relics','stage','shards','sequence','downs','seal','ready'];
  function snapshot(id){const players=[0,1].map(i=>Object.fromEntries(names.map((k,j)=>[k,e.zone_state(i,j)])));const items=['relic:lantern','relic:chapel','relic:vault'];return {self:id,tick:ticks,chapter:e.zone_info(7),complete:!!e.zone_info(8),inventory:items.slice(0,players[id].relics),map:Array.from({length:9},(_,y)=>Array.from({length:13},(_,x)=>e.zone_tile(x,y))),markers:Array.from({length:3},(_,i)=>[e.zone_marker(i,0),e.zone_marker(i,1)]),players,enemy:{x:e.zone_info(1),y:e.zone_info(2),hp:e.zone_info(3),target:e.zone_info(4),strikeX:e.zone_info(5),strikeY:e.zone_info(6)}};}
  const send=(res,status,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}};
  const fail=(res,status,error)=>send(res,status,{error});
  function advance(){
    if(halted)return;
    const inCombat=e.zone_info(3)>0&&[0,1].some(i=>e.zone_state(i,6)===2&&e.zone_state(i,2)>0);
    if(!pending.size&&!(realTime&&inCombat))return;
    const batch=[...pending.values()].sort((a,b)=>a.args[0]-b.args[0]);pending.clear();
    if(ticks>=MAX_TICKS){for(const a of batch)fail(a.res,507,'journal limit; migration required');return;}
    // Record the batch first. If execution fails after commit, stop and recover by replay.
    try {const actions=batch.map(a=>a.args);db.prepare('INSERT INTO ticks VALUES (?,?)').run(ticks+1,JSON.stringify(actions));const results=apply(actions);++ticks;batch.forEach((a,i)=>send(a.res,200,{result:results[i],...snapshot(a.args[0])}));}
    catch(err){halted=true;console.error('Zone halted:',err.message);batch.forEach(a=>fail(a.res,503,'zone halted; restart required'));}
  }
  const server=http.createServer(async(req,res)=>{
    try{
      if(halted)return fail(res,503,'zone halted');
      const m=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization||'');
      const player=m&&db.prepare('SELECT id FROM players WHERE token_hash=?').get(hash(m[1]));
      if(!player)return fail(res,401,'unauthorized');const id=player.id;
      if(req.method==='GET'&&req.url==='/state')return send(res,200,snapshot(id));
      if(req.method!=='POST'||req.url!=='/action')return fail(res,404,'unknown route');
      if(req.headers['content-type']!=='application/json')return fail(res,415,'JSON required');
      let size=0,buf=[];for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY){fail(res,413,'body too large');return;}buf.push(chunk);}
      let cmd;try{cmd=JSON.parse(Buffer.concat(buf).toString('utf8'));}catch{return fail(res,400,'invalid JSON');}
      if(!cmd||Object.keys(cmd).sort().join(',')!=='action,note,sequence'||![cmd.action,cmd.note,cmd.sequence].every(Number.isSafeInteger)||cmd.action<0||cmd.action>10||cmd.note<0||cmd.note>11||cmd.sequence<1||cmd.sequence>2147483647)return fail(res,400,'invalid command');
      if(cmd.sequence<=e.zone_state(id,8))return fail(res,409,'replayed sequence');
      if(pending.has(id))return fail(res,429,'one action per tick');
      pending.set(id,{args:[id,cmd.sequence,cmd.action,cmd.note],res});
    }catch(err){console.error('request failed:',err.message);fail(res,500,'request failed');}
  });server.requestTimeout=5000;server.headersTimeout=5000;server.maxConnections=32;
  const timer=setInterval(advance,tickMs);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);}).catch(err=>{clearInterval(timer);db.close();throw err;});
  return {port:server.address().port,async close(){clearInterval(timer);for(const a of pending.values())fail(a.res,503,'shutting down');pending.clear();await new Promise(r=>server.close(r));db.close();}};
}
module.exports={start,provision};
if(require.main===module){const [mode,dbPath,wasmPath,port]=process.argv.slice(2);if(!dbPath)throw Error('Usage: node server/zone.cjs provision DB | serve DB WASM [PORT]');if(mode==='provision'){const db=new DatabaseSync(dbPath);try{console.log(JSON.stringify({tokens:provision(db)}));}finally{db.close();}}else if(mode==='serve'){start({dbPath,wasmPath,port:Number(port||8787)}).then(z=>console.log('Loopback zone listening on '+z.port)).catch(e=>{console.error(e);process.exitCode=1;});}else throw Error('unknown mode');}
