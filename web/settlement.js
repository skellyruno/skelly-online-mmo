/* Original offline settlement. No online rewards or trusted client persistence.
 * Queue adapted from Clockwork Labs BitCraftPublic passive_craft_state.rs
 * (Apache-2.0, 2b54b028216a4b479997bfbbf9c2b66edec2551c).
 * Offer lookup adapted from Reldens TradeItemRenderer.fetchExchangeEntriesByKey
 * (MIT, 02fbb2139dcf51264139142cc4a9c103b5479a86).
 * See THIRD_PARTY notices. Adventure Land role data is reference only.
 */
function createSettlement(){
  const width=23,height=17,spawn=[11,12],gate=[11,3];
  const buildings=[{x:5,z:5,w:5,d:4,kind:'market'},{x:17,z:5,w:5,d:4,kind:'forge'},{x:4,z:12,w:3,d:2,kind:'ruin'},{x:19,z:12,w:3,d:2,kind:'ruin'}];
  const tiles=Array.from({length:width*height},(_,i)=>{let x=i%width,z=Math.floor(i/width);return +(x>0&&z>0&&x<width-1&&z<height-1&&!buildings.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2));});
  const sites=[{id:'guide',name:'The Lantern Keeper',role:'guide',x:11,z:9,dialog:'The road is open, but the town has lost its light. Bring stone and timber to the forge. Restore the beacon together.'},{id:'market',name:'The Road Trader',role:'merchant',x:5,z:8,dialog:'Nothing here is wasted. Exchange timber for marks, or buy stone.'},{id:'forge',name:'The Bellsmith',role:'craft',x:17,z:8,dialog:'A beacon needs a frame and a resonant core. Queue the two parts; the oldest order is forged first.'},{id:'wood',name:'Fallen timber',role:'resource',x:3,z:9,item:'timber'},{id:'stone',name:'Stone cache',role:'resource',x:20,z:9,item:'stone'},{id:'echo',name:'Echo deposit',role:'resource',x:14,z:13,item:'echo'},{id:'beacon',name:'Silent beacon',role:'build',x:11,z:6,dialog:'Fit a crafted frame and core to relight the square.'},{id:'house',name:'Abandoned workshop',role:'housing',x:4,z:13.2,dialog:'Restore this workshop after the beacon. Requires 4 timber and 3 stone.'},{id:'gate',name:'Passage of Echoes',role:'gate',x:gate[0],z:gate[1]},{id:'watchtower',name:'Fallen watchtower',role:'project',x:19,z:13.2},{id:'spire',name:'Resonance spire foundations',role:'project',x:5,z:1.2},{id:'hall',name:'Sanctuary hall foundations',role:'project',x:17,z:1.2}];
  // Local reconstruction sequence, adapted from R20 project recipes. No online faction entitlements.
  const projectsCatalog=[{id:'watchtower',name:'Moonlit watchtower',cost:{timber:6,stone:8,echo:2}},{id:'spire',name:'Resonance spire',cost:{timber:4,stone:10,echo:8}},{id:'hall',name:'Sanctuary hall',cost:{timber:12,stone:14,echo:10}}];
  let projects={watchtower:false,spire:false,hall:false};
  // An owned workshop is a separate walkable region, never a fake exterior portal.
  const roomWidth=9,roomHeight=9,roomSpawn=[4,6.2],roomSites=[
    {id:'door',name:'Workshop door',role:'exit',x:4,z:7,dialog:'Return to Lantern Square.'},
    {id:'hearth',name:'Lantern alcove',role:'furniture',x:2,z:3,dialog:'Install a lantern rack for 2 timber.'},
    {id:'altar',name:'Resonance alcove',role:'furniture',x:6,z:3,dialog:'Install a resonance shrine for 2 Echo shards.'},
    {id:'bench',name:'Personal workbench',role:'craft',x:4,z:3,dialog:'Forge your beacon parts here.'}];
  const roomTiles=Array.from({length:81},(_,i)=>{const a=i%9,b=Math.floor(i/9);return +(a>0&&a<8&&b>0&&b<8&&!(b===2&&[2,4,6].includes(a)));});
  let interior=false,furnishings={hearth:false,altar:false};
  const activeSites=()=>interior?roomSites:sites;
  const recipes=[{key:'frame',name:'Beacon frame',cost:{timber:2,stone:2},duration:60},{key:'core',name:'Resonant core',cost:{echo:2,stone:1},duration:90}];
  const offers=[{itemKey:'sellTimber',cost:{timber:1},reward:{marks:3},name:'Sell timber · +3 marks'},{itemKey:'buyStone',cost:{marks:2},reward:{stone:1},name:'Buy stone · 2 marks'}];
  let x=spawn[0],z=spawn[1],ticks=0,seq=0,lit=false,quest=false,house=false,skills={gathering:0,smithing:0},message='Find the Lantern Keeper.',items={timber:0,stone:0,echo:0,marks:0,frame:0,core:0},jobs=[],cooldowns={wood:0,stone:0,echo:0};
  const near=s=>Math.hypot(x-s.x,z-s.z)<=1.25;
  function target(){return activeSites().filter(near).sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0]||null;}
  function clear(a,b,inside=interior){const w=inside?roomWidth:width,h=inside?roomHeight:height,map=inside?roomTiles:tiles,ns=inside?roomSites:sites;if(ns.some(n=>['guide','merchant','craft','build'].includes(n.role)&&Math.hypot(a-n.x,b-n.z)<(n.role==='build'?.55:.48)))return false;return [-.18,.18].every(dx=>[-.18,.18].every(dz=>{let ix=Math.round(a+dx),iz=Math.round(b+dz);return ix>=0&&iz>=0&&ix<w&&iz<h&&map[iz*w+ix];}));}
  const has=cost=>Object.entries(cost).every(([k,n])=>items[k]>=n);
  function transact(cost,reward){if(!has(cost)||Object.entries(reward).some(([k,n])=>items[k]-(cost[k]||0)+n>99))return false;for(const [k,n] of Object.entries(cost))items[k]-=n;for(const [k,n] of Object.entries(reward))items[k]+=n;return true;}
  // Adapted oldest-queued selection and state transition from BitCraft's passive craft state.
  function processOldestQueued(){if(jobs.some(j=>j.status==='processing'))return;const job=jobs.filter(j=>j.status==='queued').sort((a,b)=>a.timestamp-b.timestamp||a.id-b.id)[0];if(job){job.status='processing';job.finish=ticks+job.duration;}}
  function advance(){for(const j of jobs)if(j.status==='processing'&&ticks>=j.finish){j.status='ready';message=j.name+' is ready at the forge.';}processOldestQueued();}
  // Adapted Reldens' key-based offer selection: only trusted catalog rows are actionable.
  function exchangeEntry(key){if(typeof key!=='string')return null;const result=Object.create(null);for(const entry of offers){if(key!==entry.itemKey)continue;result[entry.itemKey]=entry;}return result[key]||null;}
  function action(op,key=''){
    const s=target();if(!s){message='Move closer to a town landmark.';return false;}
    if(op==='enter'&&s.role==='housing'&&house&&!interior){interior=true;[x,z]=roomSpawn;message='Your own workshop. Make it yours.';return true;}
    if(op==='exit'&&s.role==='exit'&&interior){interior=false;x=4;z=13.2;message='Returned to Lantern Square.';return true;}
    if(op==='furnish'&&interior&&s.role==='furniture'&&key===s.id){if(furnishings[key]){message='Already installed.';return false;}if(!transact(key==='hearth'?{timber:2}:{echo:2},{})){message='Missing materials.';return false;}furnishings[key]=true;message=s.name+' completed.';return true;}
    if(op==='interact'){
      if(s.role==='guide'){quest=true;message=s.dialog;return true;}
      if(s.role==='resource'){if(cooldowns[s.id]>ticks){message='Recovering · '+Math.ceil((cooldowns[s.id]-ticks)/20)+'s';return false;}if(!transact({}, {[s.item]:2})){message='Satchel full.';return false;}cooldowns[s.id]=ticks+Math.max(60,100-5*Math.floor(skills.gathering/10));skills.gathering=Math.min(1000,skills.gathering+2);message='Gathered 2 '+s.item+'.';return true;}
      if(s.role==='build'){if(lit){message='The beacon burns again.';return false;}if(!quest||!transact({frame:1,core:1},{})){message='Speak to the Keeper; bring a crafted frame and core.';return false;}lit=true;message='The beacon is restored. The square has light again.';return true;}
      if(s.role==='housing'){if(house){message='Your workshop is restored.';return false;}if(!lit||!transact({timber:4,stone:3},{})){message='Restore the beacon first; bring 4 timber and 3 stone.';return false;}house=true;message='Workshop restored. A home for your craft.';return true;}
      if(s.role==='project'){const i=projectsCatalog.findIndex(p=>p.id===s.id),p=projectsCatalog[i];if(projects[s.id]){message=p.name+' already restored.';return false;}if(!house||i>0&&!projects[projectsCatalog[i-1].id]){message='Restore the preceding building first.';return false;}if(!transact(p.cost,{})){message='Bring '+Object.entries(p.cost).map(([k,n])=>n+' '+k).join(', ')+'.';return false;}projects[s.id]=true;message=p.name+' restored. Lantern Square grows stronger.';return true;}
      if(s.role==='gate'){message='Use Enter expedition to return.';return true;}
      message=s.dialog;return true;
    }
    if(op==='craft'&&s.role==='craft'){const r=recipes.find(a=>a.key===key);if(!r||jobs.length>=4||!transact(r.cost,{})){message='Missing materials or queue full.';return false;}jobs.push({...r,id:++seq,timestamp:ticks,status:'queued',finish:0});processOldestQueued();message='Queued '+r.name+'.';return true;}
    if(op==='claim'&&s.role==='craft'){const j=jobs.find(a=>a.id===key&&a.status==='ready');if(!j||!transact({}, {[j.key]:1})){message='No ready order or satchel full.';return false;}jobs=jobs.filter(a=>a!==j);skills.smithing=Math.min(1000,skills.smithing+5);message='Collected '+j.name+'.';return true;}
    if(op==='trade'&&s.role==='merchant'){const offer=exchangeEntry(key);if(!offer||!transact(offer.cost,offer.reward)){message='Cannot complete exchange.';return false;}message='Exchange completed.';return true;}
    message='That action is not available here.';return false;
  }
  function step(dx=0,dz=0,interact=false){if(![-1,0,1].includes(dx)||![-1,0,1].includes(dz))return false;if(ticks>=2147483000)return false;++ticks;const speed=dx&&dz?.065:.09;if(clear(x+dx*speed,z))x+=dx*speed;if(clear(x,z+dz*speed))z+=dz*speed;advance();if(interact)action('interact');return true;}
  // Local-only portable checkpoint. Do not treat any imported state as a server entitlement.
  const fields=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
  const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  function checkpoint(){const extended=interior||Object.values(furnishings).some(Boolean);return {version:extended?3:2,x,z,ticks,seq,lit,quest,house,projects:{...projects},skills:{...skills},items:{...items},cooldowns:{...cooldowns},jobs:jobs.map(j=>({id:j.id,key:j.key,timestamp:j.timestamp,status:j.status,finish:j.finish})),...(extended?{interior,furnishings:{...furnishings}}:{})};}
  function restore(v){
    const keys=['version','x','z','ticks','seq','lit','quest','house','skills','items','cooldowns','jobs'];
    if(!v||![1,2,3].includes(v.version)||!fields(v,v.version===1?keys:v.version===2?[...keys,'projects']:[...keys,'projects','interior','furnishings'])||!Number.isFinite(v.x)||!Number.isFinite(v.z)||!clear(v.x,v.z,v.version===3&&v.interior===true)||!integer(v.ticks,0,2147483000)||!integer(v.seq,0,v.ticks+4)||!['lit','quest','house'].every(k=>typeof v[k]==='boolean')||v.lit&&!v.quest||v.house&&!v.lit)return false;
    const nextInterior=v.version===3?v.interior:false,nextFurniture=v.version===3?v.furnishings:{hearth:false,altar:false};
    if(typeof nextInterior!=='boolean'||!fields(nextFurniture,['hearth','altar'])||!Object.values(nextFurniture).every(b=>typeof b==='boolean')||(!v.house&&(nextInterior||Object.values(nextFurniture).some(Boolean))))return false;
    const nextProjects=v.version===1?{watchtower:false,spire:false,hall:false}:v.projects;
    if(!fields(nextProjects,Object.keys(projects))||!Object.values(nextProjects).every(b=>typeof b==='boolean')||nextProjects.watchtower&&!v.house||nextProjects.spire&&!nextProjects.watchtower||nextProjects.hall&&!nextProjects.spire)return false;
    if(!fields(v.items,Object.keys(items))||!Object.values(v.items).every(n=>integer(n,0,99))||!fields(v.skills,Object.keys(skills))||!Object.values(v.skills).every(n=>integer(n,0,1000))||!fields(v.cooldowns,Object.keys(cooldowns))||!Object.values(v.cooldowns).every(n=>integer(n,0,v.ticks+100)))return false;
    if(!Array.isArray(v.jobs)||v.jobs.length>4)return false;let loaded=[],ids=new Set();
    for(const j of v.jobs){if(!fields(j,['id','key','timestamp','status','finish'])||!integer(j.id,1,v.seq)||ids.has(j.id)||!integer(j.timestamp,0,v.ticks)||!['queued','processing','ready'].includes(j.status))return false;const r=recipes.find(r=>r.key===j.key);if(!r||!integer(j.finish,0,v.ticks+r.duration)||j.status==='queued'&&j.finish!==0||j.status==='processing'&&j.finish<=v.ticks||j.status==='ready'&&(j.finish<=j.timestamp||j.finish>v.ticks))return false;ids.add(j.id);loaded.push({...r,...j});}
    if(loaded.filter(j=>j.status==='processing').length>1||loaded.some(j=>j.status==='queued')&&!loaded.some(j=>j.status==='processing'))return false;
    ({x,z,ticks,seq,lit,quest,house}=v);interior=nextInterior;furnishings={...nextFurniture};projects={...nextProjects};skills={...v.skills};items={...v.items};cooldowns={...v.cooldowns};jobs=loaded;message='Local checkpoint restored.';return true;
  }
  return {step,action,checkpoint,restore,canLeave:()=>target()?.role==='gate',snapshot:()=>({width:interior?roomWidth:width,height:interior?roomHeight:height,spawn:[...(interior?roomSpawn:spawn)],tiles:[...(interior?roomTiles:tiles)],buildings:interior?[]:buildings.map(b=>({...b})),interior,furnishings:{...furnishings},sites:activeSites().map(s=>({...s,...(s.role==='project'?{name:projects[s.id]?projectsCatalog.find(p=>p.id===s.id).name:s.name,dialog:projects[s.id]?'Restored. The settlement is growing.':'Rebuild after the preceding project. Requires '+Object.entries(projectsCatalog.find(p=>p.id===s.id).cost).map(([k,n])=>n+' '+k).join(', ')+'.'}:{}),...(s.id==='house'&&house?{name:'Restored workshop',dialog:'Your workshop is restored. The lanterns are burning again.'}:{}),available:!cooldowns[s.id]||cooldowns[s.id]<=ticks})),x,z,ticks,lit,quest,house,projects:{...projects},projectsCatalog:projectsCatalog.map(p=>({...p,cost:{...p.cost}})),skills:{...skills},items:{...items},jobs:jobs.map(j=>({...j,cost:{...j.cost}})),target:target()?.id||'',message,recipes:recipes.map(r=>({...r,cost:{...r.cost}})),offers:offers.map(o=>({...o,cost:{...o.cost},reward:{...o.reward}}))})};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSettlement};
