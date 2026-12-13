'use strict';
// Multiple isolated two-player campaigns on one host. Each zone has separate auth,
// WASM instance, SQLite journal, writer lock, and loopback listener. No public binding.
const {start}=require('./zone.cjs'),fs=require('node:fs');
async function startCluster({parties,wasmPath,tickMs=450,realTime=true}){
 if(!Array.isArray(parties)||!parties.length||parties.length>32)throw Error('Expected 1–32 configured parties');
 const ids=new Set(),paths=new Set(),zones=new Map();
 for(const p of parties){
  if(!p||typeof p.id!=='string'||!/^[a-z0-9_-]{1,40}$/.test(p.id)||ids.has(p.id))throw Error('Invalid/duplicate party ID');
  const file=fs.realpathSync(p.dbPath);if(paths.has(file))throw Error('Duplicate database');ids.add(p.id);paths.add(file);
 }
 try{
  for(const p of parties)zones.set(p.id,await start({dbPath:p.dbPath,wasmPath,port:p.port||0,tickMs,realTime}));
 }catch(e){await Promise.allSettled([...zones.values()].map(z=>z.close()));throw e;}
 return {ports:Object.fromEntries([...zones].map(([id,z])=>[id,z.port])),async close(){await Promise.all([...zones.values()].map(z=>z.close()));}};
}
module.exports={startCluster};
if(require.main===module){
 const [config,wasmPath]=process.argv.slice(2);
 if(!config||!wasmPath)throw Error('Usage: node server/cluster.cjs parties.json zone.wasm');
 startCluster({parties:JSON.parse(fs.readFileSync(config,'utf8')),wasmPath}).then(c=>{console.log(JSON.stringify(c.ports));for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>c.close().catch(e=>{console.error(e);process.exitCode=1;}));}).catch(e=>{console.error(e.message);process.exitCode=1;});
}
