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
  const sites=[{id:'guide',name:'The Lantern Keeper',role:'guide',x:11,z:9,dialog:'The road is open, but the town has lost its light. Bring stone and timber to the forge. Restore the beacon together.'},{id:'market',name:'The Road Trader',role:'merchant',x:5,z:8,dialog:'Nothing here is wasted. Exchange timber for marks, or buy stone.'},{id:'forge',name:'The Bellsmith',role:'craft',x:17,z:8,dialog:'A beacon needs a frame and a resonant core. Queue the two parts; the oldest order is forged first.'},{id:'wood',name:'Fallen timber',role:'resource',x:3,z:9,item:'timber'},{id:'stone',name:'Stone cache',role:'resource',x:20,z:9,item:'stone'},{id:'echo',name:'Echo deposit',role:'resource',x:14,z:13,item:'echo'},{id:'beacon',name:'Silent beacon',role:'build',x:11,z:6,dialog:'Fit a crafted frame and core to relight the square.'},{id:'gate',name:'Passage of Echoes',role:'gate',x:gate[0],z:gate[1]}];
  const recipes=[{key:'frame',name:'Beacon frame',cost:{timber:2,stone:2},duration:60},{key:'core',name:'Resonant core',cost:{echo:2,stone:1},duration:90}];
  const offers=[{itemKey:'sellTimber',cost:{timber:1},reward:{marks:3},name:'Sell timber · +3 marks'},{itemKey:'buyStone',cost:{marks:2},reward:{stone:1},name:'Buy stone · 2 marks'}];
  let x=spawn[0],z=spawn[1],ticks=0,seq=0,lit=false,quest=false,message='Find the Lantern Keeper.',items={timber:0,stone:0,echo:0,marks:0,frame:0,core:0},jobs=[],cooldowns={wood:0,stone:0,echo:0};
  const near=s=>Math.hypot(x-s.x,z-s.z)<=1.25;
  function target(){return sites.filter(near).sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0]||null;}
  function clear(a,b){if(sites.some(n=>['guide','merchant','craft','build'].includes(n.role)&&Math.hypot(a-n.x,b-n.z)<(n.role==='build'?.55:.48)))return false;return [-.18,.18].every(dx=>[-.18,.18].every(dz=>{let ix=Math.round(a+dx),iz=Math.round(b+dz);return ix>=0&&iz>=0&&ix<width&&iz<height&&tiles[iz*width+ix];}));}
  const has=cost=>Object.entries(cost).every(([k,n])=>items[k]>=n);
  function transact(cost,reward){if(!has(cost)||Object.entries(reward).some(([k,n])=>items[k]-(cost[k]||0)+n>99))return false;for(const [k,n] of Object.entries(cost))items[k]-=n;for(const [k,n] of Object.entries(reward))items[k]+=n;return true;}
  // Adapted oldest-queued selection and state transition from BitCraft's passive craft state.
  function processOldestQueued(){if(jobs.some(j=>j.status==='processing'))return;const job=jobs.filter(j=>j.status==='queued').sort((a,b)=>a.timestamp-b.timestamp||a.id-b.id)[0];if(job){job.status='processing';job.finish=ticks+job.duration;}}
  function advance(){for(const j of jobs)if(j.status==='processing'&&ticks>=j.finish){j.status='ready';message=j.name+' is ready at the forge.';}processOldestQueued();}
  // Adapted Reldens' key-based offer selection: only trusted catalog rows are actionable.
  function exchangeEntry(key){if(typeof key!=='string')return null;const result=Object.create(null);for(const entry of offers){if(key!==entry.itemKey)continue;result[entry.itemKey]=entry;}return result[key]||null;}
  function action(op,key=''){
    const s=target();if(!s){message='Move closer to a town landmark.';return false;}
    if(op==='interact'){
      if(s.role==='guide'){quest=true;message=s.dialog;return true;}
      if(s.role==='resource'){if(cooldowns[s.id]>ticks){message='Recovering · '+Math.ceil((cooldowns[s.id]-ticks)/20)+'s';return false;}if(!transact({}, {[s.item]:2})){message='Satchel full.';return false;}cooldowns[s.id]=ticks+100;message='Gathered 2 '+s.item+'.';return true;}
      if(s.role==='build'){if(lit){message='The beacon burns again.';return false;}if(!quest||!transact({frame:1,core:1},{})){message='Speak to the Keeper; bring a crafted frame and core.';return false;}lit=true;message='The beacon is restored. The square has light again.';return true;}
      if(s.role==='gate'){message='Use Enter expedition to return.';return true;}
      message=s.dialog;return true;
    }
    if(op==='craft'&&s.role==='craft'){const r=recipes.find(a=>a.key===key);if(!r||jobs.length>=4||!transact(r.cost,{})){message='Missing materials or queue full.';return false;}jobs.push({...r,id:++seq,timestamp:ticks,status:'queued',finish:0});processOldestQueued();message='Queued '+r.name+'.';return true;}
    if(op==='claim'&&s.role==='craft'){const j=jobs.find(a=>a.id===key&&a.status==='ready');if(!j||!transact({}, {[j.key]:1})){message='No ready order or satchel full.';return false;}jobs=jobs.filter(a=>a!==j);message='Collected '+j.name+'.';return true;}
    if(op==='trade'&&s.role==='merchant'){const offer=exchangeEntry(key);if(!offer||!transact(offer.cost,offer.reward)){message='Cannot complete exchange.';return false;}message='Exchange completed.';return true;}
    message='That action is not available here.';return false;
  }
  function step(dx=0,dz=0,interact=false){if(![-1,0,1].includes(dx)||![-1,0,1].includes(dz))return false;++ticks;const speed=dx&&dz?.065:.09;if(clear(x+dx*speed,z))x+=dx*speed;if(clear(x,z+dz*speed))z+=dz*speed;advance();if(interact)action('interact');return true;}
  return {step,action,canLeave:()=>target()?.role==='gate',snapshot:()=>({width,height,spawn:[...spawn],tiles:[...tiles],buildings:buildings.map(b=>({...b})),sites:sites.map(s=>({...s,available:!cooldowns[s.id]||cooldowns[s.id]<=ticks})),x,z,ticks,lit,quest,items:{...items},jobs:jobs.map(j=>({...j,cost:{...j.cost}})),target:target()?.id||'',message,recipes:recipes.map(r=>({...r,cost:{...r.cost}})),offers:offers.map(o=>({...o,cost:{...o.cost},reward:{...o.reward}}))})};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSettlement};
