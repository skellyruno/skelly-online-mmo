'use strict';
// Local-only playtest convenience launcher. Never provisions public accounts or persists tokens in HTML.
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),{provision,start}=require('./zone.cjs');
(async()=>{
 const [dataArg,wasmArg,previewArg,portArg,trialArg]=process.argv.slice(2);if(!dataArg||!wasmArg||!previewArg)throw Error('Usage: node server/start_local.cjs DATA_DIR ZONE_WASM PREVIEW_HTML [PORT] [PRIVATE_ACTION_CONFIG]');
 const port=portArg===undefined?8787:Number(portArg);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Use a port in 1024–65535');
 const data=path.resolve(dataArg),wasm=path.resolve(wasmArg),preview=path.resolve(previewArg);if(!fs.statSync(wasm).isFile()||!fs.statSync(preview).isFile())throw Error('Missing runtime files');
 fs.mkdirSync(data,{recursive:true,mode:0o700});const dbPath=path.join(data,'world.db'),accounts=path.join(data,'accounts.json');
 const hasDb=fs.existsSync(dbPath),hasAccounts=fs.existsSync(accounts);if(hasDb!==hasAccounts)throw Error('Existing data is incomplete. Preserve the database and recover its original account tokens; do not overwrite.');
 if(!hasDb){const db=new DatabaseSync(dbPath);try{const tokens=provision(db,process.env.SKELL_REALM_ACCOUNTS===undefined?2:Number(process.env.SKELL_REALM_ACCOUNTS));fs.writeFileSync(accounts,JSON.stringify({tokens},null,2),{mode:0o600,flag:'wx'});}finally{db.close();}}
 const expected=process.env.SKELL_REALM_ACCOUNTS===undefined?null:Number(process.env.SKELL_REALM_ACCOUNTS);if(expected!==null){const check=new DatabaseSync(dbPath,{readOnly:true});try{if(check.prepare('SELECT count(*) n FROM players').get().n!==expected)throw Error('Existing realm capacity does not match requested mode; use a separate data directory.');}finally{check.close();}}
 const actionTrial=trialArg?JSON.parse(fs.readFileSync(trialArg,'utf8')):null;
 const z=await start({dbPath,wasmPath:wasm,previewPath:preview,port,actionTrial,allowLargePreview:process.env.SKELL_LARGE_PREVIEW==='1'});let stopping=false;const stop=async()=>{if(stopping)return;stopping=true;await z.close();};process.on('SIGINT',stop);process.on('SIGTERM',stop);
 console.log('Skelly Online local playtest: http://127.0.0.1:'+z.port+'/play');console.log('Use Online and paste one token from '+accounts+' in each browser profile. Keep this file private.');console.log('Leave this console open; Ctrl+C stops the server. This is a local development server, not public hosting.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
