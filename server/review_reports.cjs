'use strict';
// Local operator only. No HTTP endpoint, tokens, or unreported chat history.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const file=process.argv[2];
if(!file||process.argv.length!==3||!fs.existsSync(file)){console.error('Usage: node server/review_reports.cjs PATH_TO_EXISTING_WORLD_DB');process.exitCode=1;}
else {
 const db=new DatabaseSync(file,{readOnly:true});
 try{
  const exists=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='social_report_v1'").get();
  const rows=exists?db.prepare('SELECT receipt,reporter,sender,channel,message,reason,created FROM social_report_v1 WHERE created>? ORDER BY created DESC LIMIT 1200').all(Date.now()-30*86400000):[];
  // JSON escapes newlines and other control characters; keep output private.
  console.log(JSON.stringify({reports:rows},null,2));
 }finally{db.close();}
}
