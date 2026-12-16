/* R25: optional same-origin client for the R23 authoritative settlement/social APIs.
 * No token persistence, offline import, client-predicted inventory, or simulated peers. */
// R57 original vector sigils, rendered as actual card artwork (no remote images).
function spellSigil(id,kind){
 const forms={"grave-host":"M20 56V31L32 18L44 31V56M26 39H38M32 18V8M15 58H49","sun-crown":"M32 8V19M32 45V56M8 32H19M45 32H56M15 15L23 23M41 41L49 49M15 49L23 41M41 23L49 15M32 19A13 13 0 1 1 31.99 19","void-serpent":"M12 49C54 51 54 17 27 19C8 20 12 40 38 36C57 34 54 14 45 9L54 9L49 19","storm-phoenix":"M32 53L26 37L7 16L27 24L32 12L37 24L57 16L38 37Z M32 53L20 58M32 53L44 58","iron-colossus":"M20 12H44L49 23L43 35L51 49L39 54L32 42L25 54L13 49L21 35L15 23Z M24 23H40M24 28H40","mirror-wraith":"M32 7L49 32L32 57L15 32Z M32 7V57M15 32H49M8 16L17 21M47 43L56 48","choir-of-echoes":"M14 45V23L20 15L26 23V45M26 48V18L32 9L38 18V48M38 45V23L44 15L50 23V45M9 53H55"};
 const fallback={attack:"M13 51L50 14M36 14H50V28M13 38L26 51",drain:"M32 8C15 27 14 35 18 43A15 15 0 0 0 46 43C50 35 49 27 32 8ZM32 23V46",heal:"M26 12H38V26H52V38H38V52H26V38H12V26H26Z",ward:"M32 9L51 17V35L32 55L13 35V17Z M32 18V45",bless:"M32 8L37 26L56 32L37 38L32 56L27 38L8 32L27 26Z",curse:"M12 12L52 52M52 12L12 52M32 8V56M8 32H56"};
 return forms[id]||fallback[kind]||fallback.attack;
}
// Original layered vector illustrations, rendered by the actual spell-card component.
function spellIllustration(id){return ({
 'pulse':'M11 51L17 43L22 46L42 19L40 10L55 7L56 22L48 20L27 50L31 54L26 60L20 54L15 57Z M11 19L15 12L19 19L15 27Z',
 'mend':'M12 49L18 28L23 22L26 32L29 35L29 14L32 7L35 14L35 35L39 31L42 22L47 29L52 49L43 56L36 47L32 58L28 47L21 56Z',
 'ward':'M32 6L51 14L49 36Q46 50 32 59Q18 50 15 36L13 14Z M32 15L21 20L22 34L32 48L42 34L43 20Z',
 'focus':'M32 7L40 23L56 32L40 41L32 57L24 41L8 32L24 23Z M32 18L26 32L32 46L38 32Z',
 'hex':'M32 6L43 16L48 31L43 43L36 48L36 57H28V48L21 43L16 31L21 16Z M24 25L28 31L22 34L20 29Z M40 25L44 29L42 34L36 31Z M32 33L28 39H36Z',
 'iron-palm':'M19 56L16 36L11 25L15 21L23 31L23 12L28 10L30 28L31 7L36 7L38 28L40 11L45 13L46 32L50 25L55 27L50 46L42 56Z',
 'iron-vow':'M32 5L52 15L49 39L32 59L15 39L12 15Z M32 13L21 19V35L32 48L43 35V19Z M26 26H38V34H26Z',

 'storm-phoenix':'M32 49 Q22 35 5 17 Q23 19 28 30 L32 12 L36 30 Q43 18 59 17 Q42 36 34 49 L44 58 L32 54 L20 58 Z',
 'iron-colossus':'M22 10H42L47 22L43 29L55 34L53 47L43 44L40 58H24L21 44L11 47L9 34L21 29L17 22Z',
 'void-serpent':'M11 53C10 39 52 43 44 25C41 16 22 17 22 28C22 33 29 36 33 32L25 39C10 37 10 17 27 12C52 5 62 29 45 41C33 49 22 45 11 53Z M42 11L56 5L54 23Z',
 'grave-host':'M11 54L14 32L20 23L27 32L25 54Z M24 56L23 24L32 8L41 24L40 56Z M39 54L37 32L44 23L50 32L53 54Z',
 'sun-crown':'M32 3L36 14L43 9L44 21L56 17L51 28L61 32L51 36L56 47L44 43L43 55L36 50L32 61L28 50L21 55L20 43L8 47L13 36L3 32L13 28L8 17L20 21L21 9L28 14Z',
 'mirror-wraith':'M32 5L43 20L42 39L32 57L22 39L21 20Z M7 15L18 26L10 45Z M57 15L46 26L54 45Z',
 'choir-of-echoes':'M9 50L13 23L19 16L25 23L28 50Z M23 55L25 17L32 6L39 17L41 55Z M36 50L39 23L45 16L51 23L55 50Z'
 })[id]||null;}
function installOnlineTown(api,transport=null){
 const noop={modalOpen:()=>false,refresh(){}};
 if(!transport&&(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||location.pathname!=='/play'))return noop;
 const $=id=>document.getElementById(id), el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const launch=el('button','Online');launch.id='onlineTownButton';document.querySelector('.toolbar').append(launch);
 const badge=el('div','Offline preview','online-status');badge.id='onlineStatus';document.querySelector('.quest').append(badge);
 const panel=el('dialog',undefined,'online-panel');panel.id='onlinePanel';panel.setAttribute('aria-labelledby','onlineTitle');const title=el('h2','Lantern Square · Online');title.id='onlineTitle';const close=el('button','Close');close.id='onlineClose';const head=el('div',undefined,'journal-header');head.append(title,close);panel.append(head);const contents=el('div',undefined,'online-contents');panel.append(contents);document.body.append(panel);
 const chatButton=el('button','Chat');chatButton.id='townChatButton';chatButton.hidden=true;document.querySelector('.toolbar').append(chatButton);
 const chatPanel=el('dialog',undefined,'online-panel town-chat');chatPanel.id='townChatPanel';chatPanel.setAttribute('aria-label','Player chat');const chatHead=el('div',undefined,'journal-header'),chatTitle=el('h2','Returned · Chat'),chatClose=el('button','Close');chatHead.append(chatTitle,chatClose);const chatLog=el('div',undefined,'chat-log');chatLog.id='townChatLog';chatLog.setAttribute('role','log');const chatForm=el('form'),channel=el('select'),draft=el('input'),send=el('button','Send'),block=el('button','Block other Returned'),chatStatus=el('p','', 'journal-note'),reportBox=el('div',undefined,'report-box');reportBox.hidden=true;reportBox.setAttribute('role','group');reportBox.setAttribute('aria-label','Report message');const reportReason=el('select');reportReason.setAttribute('aria-label','Report reason');for(const r of ['harassment','threat','spam','other']){const o=el('option',r[0].toUpperCase()+r.slice(1));o.value=r;reportReason.append(o);}const reportSend=el('button','Submit report'),reportCancel=el('button','Cancel');reportBox.append(el('p','Report this message? Its text and sender will be stored for operator review. Reports expire after 30 days.'),reportReason,reportSend,reportCancel);let reportReceipt=null,reportNotice='';channel.id='townChatChannel';channel.setAttribute('aria-label','Chat channel');for(const c of ['local','party','faction','whisper']){const opt=el('option',c[0].toUpperCase()+c.slice(1));opt.value=c;channel.append(opt);}draft.id='townChatInput';draft.maxLength=240;draft.placeholder='Message (240 characters max)';draft.setAttribute('aria-label','Chat message');draft.autocomplete='off';send.type='submit';block.type='button';chatForm.append(channel,draft,send);chatPanel.append(chatHead,chatLog,chatForm,block,reportBox,chatStatus);document.body.append(chatPanel);let chatKey='';
 let secret='',town=null,social=null,active=false,busy=false,socialBusy=false,pollBusy=false,connected=false,generation=0,revision=0,restore=null,poll=null,error='',renderKey='',lastMove=0,socialCooldown=0,cooldownTimer=null;
 let expedition=null,expeditionBusy=false,expeditionNotice='',wildernessFrame=null,wildernessPending=null,returning=false;
 const travel=el('dialog');travel.id='wildernessTravel';travel.setAttribute('aria-label','Hollowwood');
 Object.assign(travel.style,{width:'100vw',height:'100dvh',maxWidth:'none',maxHeight:'none',padding:'0',margin:'0',border:'0',background:'#111b1d'});
 const returnButton=el('button','Return to Lantern Square');Object.assign(returnButton.style,{position:'absolute',top:'5px',left:'50%',transform:'translateX(-50%)',zIndex:'2',padding:'8px 12px'});travel.append(returnButton);document.body.append(travel);
 async function closeWilderness(sync=true){
  const frame=wildernessFrame;if(!frame)return;
  wildernessFrame=null;frame.remove();if(travel.open)travel.close();
  if(sync&&active&&connected){
   const g=generation;returning=true;
   try{if(wildernessPending)await wildernessPending;if(g!==generation)return;const r=await request('/wilderness/sync',{action:'sync'});if(g===generation&&r.self===town.self){expedition={...expedition,progress:r.progress};wildernessEconomy=null;expeditionNotice='Wilderness progress synchronized.';}}
   catch(e){if(g===generation)expeditionNotice='Progress sync unavailable. Your wilderness journal remains intact.';}
   finally{if(g===generation){returning=false;if(!panel.open)panel.showModal();refresh();}}
  }
 }
 returnButton.onclick=()=>closeWilderness();
 travel.addEventListener('cancel',e=>{e.preventDefault();closeWilderness();});
 window.skellyWildernessRequest=async(source,path,body)=>{
  if(!wildernessFrame||source!==wildernessFrame.contentWindow||!active||!connected||!['/layout','/state','/input'].includes(path))return {status:403,data:{error:'Invalid travel session'}};
  if(wildernessPending)return {status:429,data:{error:'Wilderness request busy'}};
  const task=request('/wilderness'+path,body||null).then(v=>({status:200,data:v}),e=>({status:e.status||503,data:{error:'Wilderness unavailable'}}));
  wildernessPending=task;try{return await task;}finally{if(wildernessPending===task)wildernessPending=null;}
 };
 window.skellyWildernessReturn=source=>{if(wildernessFrame&&source===wildernessFrame.contentWindow)closeWilderness();};
 function enterWilderness(){
  if(transport||!active||!connected||!expedition?.bridge||wildernessFrame||returning||economyBusy)return;
  const frame=el('iframe');frame.title='Hollowwood';frame.src='/wilderness/play';Object.assign(frame.style,{width:'100%',height:'100%',border:'0',display:'block'});
  wildernessFrame=frame;panel.close();travel.append(frame);travel.showModal();
 }
 const status=t=>{error=t;refresh();};
 async function request(path,body,token=secret){const options={cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)};let status,v;if(transport){const r=await transport(path,body||null,token);status=r.status;v=r.data;}else{const res=await fetch(path,options);status=res.status;v=await res.json();}if(status<200||status>=300){const e=Error(v.error||'Request failed');e.status=status;throw e;}return v;}
 const validTown=v=>v&&Number.isInteger(v.self)&&v.self>=0&&v.self<6&&Number.isSafeInteger(v.sequence)&&v.town&&Number.isFinite(v.town.x)&&Number.isFinite(v.town.z)&&Array.isArray(v.town.tiles)&&v.town.tiles.length===v.town.width*v.town.height;
 const validSocial=v=>v&&v.self===town?.self&&Number.isSafeInteger(v.sequence)&&Array.isArray(v.presence)&&Array.isArray(v.party?.members)&&Array.isArray(v.signals)&&Number.isInteger(v.world?.minute)&&v.world.minute>=0&&v.world.minute<1440;
 async function expeditionRequest(claim=false){
  if(!active||!connected||expeditionBusy)return;
  const g=generation;expeditionBusy=true;expeditionNotice='';refresh();
  try{
   const v=await request('/expedition',claim?{action:'claim'}:null);
   if(g!==generation)return;
   if(v.self!==town.self||typeof v.enabled!=='boolean'||typeof v.owned!=='boolean'||v.item!=='emblem:causeway'||
      (v.enabled?!/^http:\/\/127\.0\.0\.1:[1-9][0-9]{3,4}\/play$/.test(v.playUrl):v.playUrl!==null))throw Error('Invalid expedition response');
   expedition=v;
   if(claim)expeditionNotice=v.owned?'Causeway emblem equipped · saved to your online profile.':'No reward awarded.';
  }catch(e){if(g===generation){expeditionNotice=e.status===409?'Complete the trial and contribute to victory before claiming.':e.status===503?'Action service unavailable · try again when the local trial is running.':'Could not verify expedition progress · refresh to retry.';}}
  finally{if(g===generation){expeditionBusy=false;refresh();}}
 }
 function currentSocial(){if(!social)return null;if(!connected)return {...social,presence:[],signals:[],chat:social.chat?{...social.chat,messages:[]}:undefined};if(social.room!==(town.town.district?'district:'+town.town.district:town.town.interior?'workshop:'+town.self:'lantern-square'))return social?{...social,presence:[],signals:[],chat:social.chat?{...social.chat,messages:social.chat.messages.filter(m=>m.channel!=='local')}:undefined}:null;return social;}
 const adapter={online:true,snapshot:()=>town.town,familiar:()=>{const l=ritualState?.loadout,id=l?.familiar,rank=l?.familiars?.find(f=>f.id===id)?.rank;return connected&&['bone-moth','lantern-wisp','grave-raven'].includes(id)&&Number.isInteger(rank)&&rank>=1&&rank<=5?{id,rank}:null;},academy:()=>{api.clear();renderKey='';if(!panel.open)panel.showModal();refresh();ritualRequest();},social:currentSocial,canLeave:()=>false,step(dx,dz,interact){if(interact&&active&&connected&&!busy&&!panel.open&&!chatPanel.open&&!travel.open&&town.town.door){command('district-enter');return;}if(interact&&active&&connected&&!busy&&!panel.open&&town.town.target==='district-exit'){command('district-exit');return;}if(interact&&active&&connected&&!busy&&!panel.open&&['academy','trial'].includes(town.town.sites.find(n=>n.id===town.town.target)?.role)){adapter.academy();return;}if(!active||!connected||busy||economyBusy||panel.open||chatPanel.open||travel.open||returning)return;const now=performance.now();if(now-lastMove<49)return;if(!dx&&!dz&&!interact&&!town.town.jobs.some(j=>j.status!=='ready')&&!town.town.sites.some(n=>n.role==='resource'&&!n.available))return;lastMove=now;command(interact?'interact':'step',undefined,dx,dz);},action(op,key){return command(op,key);}};
 async function syncTown(g){const v=await request('/settlement');if(g!==generation)return;if(!validTown(v)||v.self!==town.self)throw Error('Invalid settlement response');if(v.sequence>=town.sequence)town=v;}
 async function heartbeat(){if(!active||socialBusy||pollBusy||busy)return;const g=generation,rev=revision;pollBusy=true;try{if(!connected)await syncTown(g);if(g!==generation)return;const v=await request('/social');if(g!==generation||rev!==revision||socialBusy||busy||v.sequence<social.sequence)return;if(!validSocial(v))throw Error('Invalid social response');social=v;const recovered=!connected;connected=true;if(recovered)error='Connection restored · previous commands were not replayed';api.present();}catch(e){if(g===generation&&rev===revision){if(e.status===401){disconnect();status('Session expired · reconnect with your access token');return;}connected=false;error='Connection lost · resynchronizing';api.present();}}finally{if(g===generation){pollBusy=false;refresh();}}}
 async function command(op,key,dx=0,dz=0){if(!active||!connected||busy||socialBusy||economyBusy)return false;const g=generation;++revision;busy=true;try{const v=await request('/settlement',{sequence:town.sequence+1,op,...(op==='step'?{dx,dz}:['craft','claim','trade','furnish','dialogue','quest-accept','quest-turnin'].includes(op)?{key}:{})});if(g!==generation)return false;if(!validTown(v)||v.self!==town.self)throw Error('Invalid settlement response');town=v;error=v.applied?'':'Action unavailable here';api.present();return !!v.applied;}catch(e){if(g===generation){if(e.status!==429){connected=false;error='Action result uncertain · resynchronizing (not replayed)';api.present();}}return false;}finally{if(g===generation){busy=false;refresh();}}}
 async function socialCommand(op,key,extra={}){if(!active||!connected||socialBusy||busy||performance.now()<socialCooldown)return;const g=generation;++revision;socialBusy=true;refresh();try{const v=await request('/social',{sequence:social.sequence+1,op,...(key===undefined?{}:{key}),...extra});if(g!==generation)return;if(!validSocial(v))throw Error('Invalid social response');social=v;if(op==='contribute')await syncTown(g);if(g!==generation)return;error=v.applied?'':'Social action unavailable';api.present();return !!v.applied;}catch(e){if(g===generation){if(e.status!==429){connected=false;error='Social result uncertain · resynchronizing';api.present();}else error='Please wait briefly before sending another signal.';}}finally{if(g===generation){socialBusy=false;const delay=op==='chat'?850:300;socialCooldown=performance.now()+delay;clearTimeout(cooldownTimer);cooldownTimer=setTimeout(refresh,delay+10);refresh();}}}
 async function login(token){if(active||busy||!api.ready())return;token=token.trim();if(!/^[A-Za-z0-9_-]{43}$/.test(token)){status('Enter a provisioned 43-character access token.');return;}busy=true;const g=++generation;try{const v=await request('/settlement',null,token);if(g!==generation)return;if(!validTown(v))throw Error('Invalid settlement response');town=v;const s=await request('/social',null,token);if(g!==generation)return;if(!validSocial(s))throw Error('Invalid social response');secret=token;social=s;active=connected=true;restore=api.activate(adapter);if(!restore){active=connected=false;secret='';throw Error('Return to the expedition sanctuary before connecting.');}poll=setInterval(()=>{heartbeat();pollRitual();},1000);error='';panel.close();api.present();void ritualRequest();}catch(e){if(g===generation){active=connected=false;secret='';error=e.status===401?'Access token rejected.':e.message;}}finally{if(g===generation){busy=false;refresh();}}}
 function disconnect(){if(!active)return;disposeRitualScene();closeWilderness(false);ritualState=null;ritualBusy=false;ritualPolling=false;ritualPollTask=null;ritualSelection={room:null,friendly:null,enemy:null};ritualNotice='';returning=false;wildernessEconomy=null;economyBusy=false;economyNotice='';++generation;clearInterval(poll);clearTimeout(cooldownTimer);socialCooldown=0;poll=null;active=connected=busy=socialBusy=pollBusy=false;secret='';social=null;expedition=null;expeditionBusy=false;expeditionNotice='';if(chatPanel.open)chatPanel.close();draft.value='';reportReceipt=null;reportBox.hidden=true;reportNotice='';chatLog.replaceChildren();chatKey='';const old=restore;restore=null;old?.();town=null;error='Disconnected. Offline progress was not changed.';api.clear();refresh();}
 function line(k,v){const r=el('div',undefined,'journal-line');r.append(el('span',k),el('span',String(v)));contents.append(r);}
 function button(label,fn,disabled=false){const b=el('button',label,'town-command');b.disabled=disabled;b.onclick=fn;contents.append(b);return b;}
 function refresh(){const ss=active?currentSocial():null,clock=ss?.world,clockText=clock?`${String(Math.floor(clock.minute/60)).padStart(2,'0')}:${String(clock.minute%60).padStart(2,'0')} · ${clock.phase}`:'';badge.textContent=active?`${connected?'ONLINE · Returned '+(town.self+1):'RECONNECTING'}${clockText?' · '+clockText:''}${ss?.presence.length?' · '+ss.presence.length+' nearby':''}`:'Offline preview';badge.dataset.connected=String(active&&connected);launch.textContent=active?'Community':'Online';if(active&&error)$('townStatus').textContent=error;
  refreshChat();if(!panel.open)return;const cooling=performance.now()<socialCooldown;const key=JSON.stringify([active,connected,busy,socialBusy,cooling,error,ss&&{...ss,chat:undefined,world:undefined,presence:ss.presence.map(p=>p.id)},town?.standing,town?.regional,town?.town.target,town?.town.items,expedition,expeditionBusy,expeditionNotice]);if(key===renderKey){const time=$('onlineWorldTime');if(time)time.textContent=clockText;return;}renderKey=key;
  // Keep the password input alive while typing; only rebuild disconnected form on status changes.
  if(!ritualState?.encounter)disposeRitualScene();contents.replaceChildren();panel.classList.remove('sg-arena-panel');if(ritualKeys){panel.removeEventListener('keydown',ritualKeys);ritualKeys=null;}if(!active){panel.classList.remove('sgl-combat-panel');contents.append(el('p','Connect to your local provisioned settlement. Online and offline inventories are separate.'));const input=el('input');input.type='password';input.id='onlineToken';input.autocomplete='off';input.placeholder='Access token';input.setAttribute('aria-label','Access token');input.disabled=busy;contents.append(input);button(busy?'Connecting…':'Connect',()=>{const v=input.value;input.value='';login(v);},busy||!api.ready());if(error)contents.append(el('p',error,'online-error'));return;}
  const focused=!!ritualState?.encounter&&ritualFocus;panel.classList.toggle('sgl-combat-panel',focused);
  if(focused&&ritualState.encounter.status==='active'&&ritualUseSovereign&&globalThis.SkellSovereignArenaLive&&renderArenaFull())return;
  if(ritualState?.encounter){button(focused?'Community overview':'Focus active ritual',()=>{ritualFocus=!ritualFocus;renderKey='';refresh();});if(focused){renderRitual();return;}}
  line('Identity','Returned '+(town.self+1));line('Connection',connected?'Authenticated':'Reconnecting');if(ss.realm)line('Local realm',ss.realm.online+' / '+ss.realm.capacity+' active');line('World time',clockText);contents.lastElementChild.lastElementChild.id='onlineWorldTime';line('Nearby players',ss?.presence.map(p=>'Returned '+(p.id+1)).join(', ')||'None');line('Regional restorations',town.regional.restoredProperties);contents.append(el('h3','Party'));const g=ss.party,id=town.self;line('Members',g.members.map(n=>'Returned '+(n+1)).join(', ')||'None');line('Leader',g.leader===null?'None':'Returned '+(g.leader+1));const locked=!connected||socialBusy||busy||cooling;
  if(ss.realm?.capacity>2&&(g.leader===null||g.leader===id&&g.invite===null&&g.members.length<ss.realm.capacity)){for(const peer of ss.presence.filter(p=>!g.members.includes(p.id)))button('Invite Returned '+(peer.id+1),()=>socialCommand('invite',String(peer.id)),locked);}if(!ss.realm&&g.leader===null)button('Invite other Returned',()=>socialCommand('invite'),locked);else if(g.invite===id){button('Accept invitation',()=>socialCommand('accept'),locked);button('Decline invitation',()=>socialCommand('decline'),locked);}else if(g.leader===id&&g.invite!==null)button('Revoke invitation',()=>socialCommand('revoke'),locked);else if(g.members.includes(id)){if(g.leader===id&&g.members.length>1)button('Transfer leadership',()=>socialCommand('transfer'),locked);button('Leave party',()=>socialCommand('leave'),locked);}
  const project=ss.sharedProject;contents.append(el('h3','Shared waystone'));if(project){line('Construction',project.complete?'Restored':project.contributors.length+' / 2 contributions');line('Your contribution',project.contributors.includes(id)?'Delivered':'2 timber · 2 stone · 1 Echo');contents.append(el('p','Join a party and approach the Lantern Keeper. Each member contributes once.'));if(!project.complete&&!project.contributors.includes(id))button('Contribute to waystone',()=>socialCommand('contribute'),locked||g.members.length<2||town.town.target!=='guide'||!town.town.quest||Object.entries(project.cost).some(([k,n])=>town.town.items[k]<n));}
  contents.append(el('h3','Ruined Causeway'));
  if(!expedition)button(expeditionBusy?'Checking expedition…':'Check expedition access',()=>expeditionRequest(),!connected||expeditionBusy);
  else{
   line('First-clear trophy',expedition.owned?'Causeway emblem · equipped':'Not earned');
   if(expedition.enabled){
    if(expedition.bridge&&!transport){
     contents.append(el('p','Travel to Hollowwood using this account. Return here to synchronize earned progression.'));
     button('Travel to Hollowwood',enterWilderness,!connected||expeditionBusy||returning);
     button('Synchronize wilderness progression',async()=>{if(expeditionBusy)return;const g=generation;expeditionBusy=true;refresh();try{const r=await request('/wilderness/sync',{action:'sync'});if(g===generation&&r.self===town.self){expedition={...expedition,progress:r.progress};wildernessEconomy=null;expeditionNotice='Wilderness progress synchronized.';}}catch{if(g===generation)expeditionNotice='Could not synchronize; retry when the wilderness is available.';}finally{if(g===generation){expeditionBusy=false;refresh();}}},!connected||expeditionBusy);
     if(expedition.progress){const p=expedition.progress;line('Wilderness cultivation',p.level+' · '+p.xp+' XP');line('Guardian clears',p.clears);for(const [name,qty] of Object.entries(p.materials||{}))line(name+' · lifetime earned',qty);}
     renderWildernessEconomy();
    }else{
     contents.append(el('p','Enter the cooperative trial with your separately issued action token. Return here after victory to claim your permanent trophy.'));
     button('Open Causeway trial',()=>window.open(expedition.playUrl,'_blank','noopener,noreferrer'),!connected||expeditionBusy);
    }
    if(!expedition.owned)button(expeditionBusy?'Verifying victory…':'Claim first-clear trophy',()=>expeditionRequest(true),!connected||expeditionBusy);
   }else contents.append(el('p','No local action trial is configured.'));
   button('Refresh expedition',()=>expeditionRequest(),!connected||expeditionBusy);
  }
  if(expeditionNotice)contents.append(el('p',expeditionNotice,'journal-note'));
  renderRitual();
  contents.append(el('h3','Faction allegiance'));line('Pledge',ss.allegiance||'Unpledged');for(const f of ['keepers','artisans','wardens']){line(f[0].toUpperCase()+f.slice(1),`${ss.standing[f]} · ${ss.reactions[f]}`);if(!ss.allegiance)button('Pledge to '+f,()=>socialCommand('pledge',f),locked||ss.standing[f]<20);}if(ss.allegiance)button('Renounce allegiance',()=>socialCommand('renounce'),locked);
  contents.append(el('h3','Nearby signals'));for(const code of ['greet','help','ready','thanks','rest'])button(code[0].toUpperCase()+code.slice(1),()=>socialCommand('signal',code),locked);for(const s of ss.signals.slice(-5))contents.append(el('p',`Returned ${s.sender+1}: ${s.text}`));if(error)contents.append(el('p',error,'online-error'));const exit=button('Disconnect to offline preview',()=>{disconnect();panel.close();});exit.disabled=false;
 }
 let wildernessEconomy=null,economyBusy=false,economyNotice='';
 async function wildernessEconomyRequest(action,item){
  if(economyBusy||busy||socialBusy||!active||!connected)return;
  const g=generation;economyBusy=true;economyNotice='';renderKey='';refresh();
  try{
   const v=await request('/wilderness/economy',action?{action,item,sequence:wildernessEconomy.sequence+1}:null);
   if(g!==generation||v.self!==town.self)return;
   wildernessEconomy=v.economy;
   if(v.town&&validTown({...v.town,self:town.self})&&v.town.sequence>=town.sequence)town={...v.town,self:town.self};
   economyNotice=action?'Completed '+action+'.':'Inventory synchronized.';
   api.present();
  }catch(e){if(g===generation){economyNotice=e.message||'Economy request failed.';if(e.status===409||!e.status)wildernessEconomy=null;}}
  finally{if(g===generation){economyBusy=false;renderKey='';refresh();}}
 }
 function renderWildernessEconomy(){
  contents.append(el('h3','Hollowwood inventory & trade'));
  button('Refresh spendable inventory',()=>wildernessEconomyRequest(),!connected||economyBusy);
  if(!wildernessEconomy){contents.append(el('p',economyNotice||'Refresh to see your spendable materials.'));return;}
  const w=wildernessEconomy;
  for(const [name,qty] of Object.entries(w.materials))line(name,qty);
  const can=cost=>Object.entries(cost).every(([k,n])=>(w.materials[k]||0)>=n);
  const price=cost=>Object.entries(cost).map(([k,n])=>n+' '+k).join(', ');
  contents.append(el('p','Trade at the Road Trader. Craft at the Bellsmith. Accessories are cosmetic in this revision.'));
  for(const [id,r] of Object.entries(w.offers)){
   line(r.name,price(r.cost)+' → '+price(r.reward));
   button('Exchange',()=>wildernessEconomyRequest('exchange',id),economyBusy||!connected||town.town.target!=='market'||!can(r.cost));
  }
  for(const [id,r] of Object.entries(w.recipes)){
   line(r.name,w.equipment[r.slot]===id?'Equipped':w.owned.includes(id)?'Crafted':price(r.cost));
   if(w.owned.includes(id))button('Equip '+r.name,()=>wildernessEconomyRequest('equip',id),economyBusy||!connected||w.equipment[r.slot]===id);
   else button('Craft '+r.name,()=>wildernessEconomyRequest('craft',id),economyBusy||!connected||town.town.target!=='forge'||!can(r.cost));
  }
  if(economyNotice)contents.append(el('p',economyNotice,'journal-note'));
 }
 let ritualSelection={room:null,friendly:null,enemy:null},ritualUseSovereign=true,ritualFocus=true,ritualPollTask=null,ritualOverlay=null,ritualTactical=false,ritualKeys=null;
 let ritualState=null,ritualBusy=false,ritualNotice='',ritualPolling=false,ritualScene=null,ritualHost=null,ritualSceneId=null,lastRitualEvent='',ritualPlayUntil=0,ritualPlayTimer=null;
 function disposeRitualScene(){ritualOverlay=null;ritualTactical=false;api.stopRitualSound?.();clearTimeout(ritualPlayTimer);ritualPlayUntil=0;ritualScene?.dispose();ritualScene=null;ritualHost?.remove();ritualHost=null;ritualSceneId=null;lastRitualEvent='';}
 async function ritualRequest(action,extra={}){
  if(!active||!connected||ritualBusy)return;const g=generation,seq=ritualState?.character?.seq||0;ritualBusy=true;ritualNotice='';renderKey='';refresh();
  try{if(ritualPollTask)await ritualPollTask;if(g!==generation||!active||!connected)return;if(action&&(seq!==(ritualState?.character?.seq||0)||action==='cast'&&(ritualState?.encounter?.id!==extra.room||ritualState?.encounter?.round!==extra.round||ritualState?.encounter?.status!=='active')))throw Error('Ritual changed · choose again');const v=await request('/ritual',action?{action,sequence:seq+1,...extra}:null);if(g!==generation||v.self!==town.self)return;ritualState=v.ritual;api.present();}
  catch(e){if(g===generation){ritualNotice=e.message||'Ritual unavailable';try{const v=await request('/ritual');if(g===generation&&v.self===town.self)ritualState=v.ritual;}catch{if(g===generation)ritualState=null;}}}
  finally{if(g===generation){ritualBusy=false;renderKey='';refresh();}}
 }
 async function pollRitual(){
  if(!active||!connected||!panel.open||ritualBusy||ritualPolling||!ritualState)return;
  const r=ritualState.encounter;
  if(!r||!['waiting','active'].includes(r.status))return;
  const g=generation;ritualPolling=true;
  const task=(async()=>{try{const v=await request('/ritual');if(g!==generation||v.self!==town.self)return;if(JSON.stringify(v.ritual)!==JSON.stringify(ritualState)){ritualState=v.ritual;api.present();renderKey='';refresh();}}catch{}})();ritualPollTask=task;
  try{await task;}finally{if(g===generation){ritualPolling=false;if(ritualPollTask===task)ritualPollTask=null;}}
 }
 function ritualArena(r){
  if(ritualSceneId!==r.id)disposeRitualScene();
  try{
   if(!ritualScene){
    ritualHost=el('div',undefined,'sg-arena-scene');const canvas=el('canvas');canvas.setAttribute('aria-label','Three-dimensional ritual battle');
    Object.assign(canvas.style,{width:'100%',height:'clamp(240px,48vh,470px)',display:'block',border:'1px solid #526b5b',borderRadius:'10px',background:'#101918'});
    ritualHost.append(canvas);contents.append(ritualHost);
    ritualScene=createResilientWorld3D(canvas,assets,{});ritualSceneId=r.id;ritualScene.setView('cinematic');const viewToggle=el('button','Tactical view','town-command');viewToggle.type='button';viewToggle.setAttribute('aria-pressed','false');viewToggle.onclick=()=>{const tactical=viewToggle.getAttribute('aria-pressed')!=='true';viewToggle.setAttribute('aria-pressed',String(tactical));viewToggle.textContent=tactical?'Cinematic view':'Tactical view';ritualScene?.setView(tactical?'overview':'cinematic');};ritualHost.append(viewToggle);
   }else contents.append(ritualHost);
   ritualScene.update({chapter:9,ritual:r,expedition:true,resonant:false,width:13,height:11,tiles:Array(143).fill(1),x:6,z:7.3,ex:6,ez:2.5,enemyHp:r.enemy.hp,mask:7,target:-1,guards:[],markers:[],peers:[],worldClock:{minute:1320,phase:'night',weather:'clear'}});
   const key=r.id+':'+r.round+':'+r.status;
   if(r.events.length&&key!==lastRitualEvent&&!matchMedia('(prefers-reduced-motion: reduce)').matches){api.ritualSound?.(r.events.filter(e=>!['reinforcement','support'].includes(e.type)));ritualScene.animate(7);ritualPlayUntil=performance.now()+r.events.filter(e=>!['pass','reinforcement','support'].includes(e.type)) .length*2200;clearTimeout(ritualPlayTimer);ritualPlayTimer=setTimeout(()=>{renderKey='';refresh();},Math.max(0,ritualPlayUntil-performance.now())+20);}
   lastRitualEvent=key;
  }catch{disposeRitualScene();contents.append(el('p','3D rendering unavailable. Battle controls remain usable.'));}
  if(ritualUseSovereign&&r.status==='active'&&globalThis.SkellSovereignLive&&globalThis.SkellSovereignHud?.buildSovereignCard)return;
  if(r.directorVersion===2){const roster=[r.enemy,...(r.adds||[])],alive=roster.filter(f=>f.hp>0),reserve=roster.filter(f=>f.reserve).length;line('Encounter',`Wave ${r.waveIndex+1} of ${r.waveCount} · ${alive.length} active · ${reserve} remaining in reserve`);if(r.bossPhase)line('Boss phase',r.bossPhase+' / 3');if(r.hazard)line('Danger · round '+r.hazard.round,'Ward '+r.hazard.targets.map(id=>'Returned '+(id+1)).join(', '));for(const f of alive)line(f.name,f.hp+' / '+f.maxHp+' vitality · '+(f.role||'striker'));}else{line(r.enemy.name,r.enemy.hp+' / '+r.enemy.maxHp+' vitality');if(r.add)line(r.add.name,r.add.hp+' / '+r.add.maxHp+' vitality');for(const f of r.adds||[])line(f.name,f.reserve?'Reinforcement approaching':f.hp+' / '+f.maxHp+' vitality · '+(f.role||'striker'));}
 }
 function renderArenaFull(){
  const v=ritualState,r=v.encounter,playing=performance.now()<ritualPlayUntil;
  if(!r.players.some(a=>a.id===town.self))return false;
  panel.classList.add('sg-arena-panel');ritualArena(r);
  if(!ritualHost){panel.classList.remove('sg-arena-panel');contents.replaceChildren();return false;}
  if(ritualSelection.room!==r.id){ritualSelection={room:r.id,friendly:null,enemy:null};ritualOverlay=null;}
  const redraw=()=>{renderKey='';refresh();};
  const result=SkellSovereignArenaLive.render(contents,v,town.self,{selection:ritualSelection,busy:ritualBusy||!connected,playing:performance.now()<ritualPlayUntil,notice:ritualNotice,overlay:ritualOverlay,spellSigilFn:spellSigil,spellIllustrationFn:spellIllustration,onChange:redraw,onOverlay:kind=>{ritualOverlay=kind;redraw();},onCast:command=>ritualRequest('cast',command),onView:()=>{ritualTactical=!ritualTactical;ritualScene?.setView(ritualTactical?'overview':'cinematic');},onLeave:()=>ritualRequest('leave'),onClassic:()=>{ritualOverlay=null;ritualUseSovereign=false;redraw();},onClose:()=>panel.close()});
  if(!result){panel.classList.remove('sg-arena-panel');return false;}
  ritualKeys=result.keys;panel.addEventListener('keydown',ritualKeys);return true;
 }
 function renderRitual(){
  contents.append(el('h3','Temple of Cultivation · Ethereal Trials'));
  button('Refresh ritual',()=>ritualRequest(),ritualBusy||!connected);
  if(ritualNotice)contents.append(el('p',ritualNotice,'journal-note'));
  if(!ritualState)return;
  const v=ritualState,p=v.character,r=v.encounter,locked=ritualBusy||!connected;
  if(!p||!p.academy&&!r){
   contents.append(el('p',p?'Existing Returned: enroll without losing your path or mastery.':'Approach the Academy of the Returned to enroll.'));
   const name=el('input');name.placeholder='Character name';name.maxLength=20;name.setAttribute('aria-label','Character name');const robe=el('select');robe.setAttribute('aria-label','Robe color');for(const color of v.academy.robes){const o=el('option',color);o.value=color;robe.append(o);}contents.append(name,robe);
   if(p)button('Enroll existing character',()=>ritualRequest('adopt',{name:name.value.trim(),robe:robe.value}),locked||!['academy','hall-registrar'].includes(town.town.target));else for(const [id,title] of Object.entries(v.paths))button(title,()=>ritualRequest('enroll',{path:id,name:name.value.trim(),robe:robe.value}),locked||!['academy','hall-registrar'].includes(town.town.target));
   if(!p)return;
  }
  if(p.academy){line('Returned',p.academy.name+' · '+p.academy.robe);line('Quest',v.academy.objective?.text||'');if(p.academy.lesson<2){contents.append(el('p',p.academy.lesson===0?v.academy.master:'Select six arts, then prepare to face the First Echo.'));button('Complete lesson',()=>ritualRequest('lesson'),locked||!(town.town.target===v.academy.objective.site||town.town.target===(p.academy.lesson===0?'master-'+p.path:'archive-librarian')));return;}if(p.stage>=3&&!p.academy.graduated&&!r){button('Graduate from the academy',()=>ritualRequest('graduate'),locked||!['academy','hall-registrar'].includes(town.town.target));return;}if(p.academy.graduated)line('Title','Academy Graduate');}
  if(v.codex){const book=el('details');book.append(el('summary','Creature Codex · '+v.codex.mastered+'/'+v.codex.total));for(const n of v.codex.entries){const entry=el('p',n.name+(n.defeated?' · Defeated':n.known?' · Discovered':' · Locked'),'journal-note');if(n.known)entry.append(document.createTextNode(' · '+n.family+' · '+n.vitality+' vitality'));if(n.lore)entry.append(document.createTextNode(' — '+n.lore));book.append(entry);}contents.append(book);}
  line('Cultivation path',v.paths[p.path]);line('Trial mastery',p.stage+'/'+v.stages.length+' · '+p.xp+' XP');if(p.academy?.graduated&&p.stage<6)contents.append(el('p','The Buried Bells · A new story arc','journal-note'));
  if(!r){
   if(v.loadout){const l=v.loadout;contents.append(el('h4','Equipment and familiars'));line('Combat bonuses','+'+l.stats.hp+' vitality · +'+l.stats.attack+'% power · '+l.stats.resist+'% resistance');for(const slot of ['ring','mantle','focus']){const owned=l.owned.filter(g=>g.slot===slot);if(!owned.length)continue;const select=el('select');select.setAttribute('aria-label',slot+' equipment');const empty=el('option','Unequipped');empty.value='';select.append(empty);for(const g of owned){const o=el('option',g.name+' · +'+g.hp+' HP / +'+g.attack+'% power / '+g.resist+'% resist');o.value=g.id;o.selected=l.equipped[slot]===g.id;select.append(o);}contents.append(select);button('Equip '+slot,()=>ritualRequest('equip',{slot,item:select.value||null}),locked);}if(l.familiars.length){const select=el('select');select.setAttribute('aria-label','Familiar');const empty=el('option','No familiar');empty.value='';select.append(empty);for(const f of l.familiars){const o=el('option',f.name+' · Rank '+f.rank+' · '+f.talent+' · Bond '+f.bond+'/20');o.value=f.id;o.selected=l.familiar===f.id;select.append(o);}contents.append(select);button('Bind familiar',()=>ritualRequest('familiar',{item:select.value||null}),locked);}const storage=el('details');storage.append(el('summary','Equipment storage · '+(l.stored?.length||0)+' stored'));const saved=Array.isArray(l.stored)?l.stored:[],protectedIds=new Set(l.locked||[]);for(const g of [...l.owned,...saved]){const stored=saved.some(x=>x.id===g.id),equipped=Object.values(l.equipped).includes(g.id),protectedItem=protectedIds.has(g.id),row=el('div');row.append(el('p',g.name+(equipped?' · Equipped':stored?' · Stored':'')+(protectedItem?' · Protected':'')));for(const [label,action,disabled] of [[protectedItem?'Unprotect':'Protect',protectedItem?'gear-unlock':'gear-lock',false],[stored?'Restore to gear':'Store gear',stored?'gear-restore':'gear-store',!stored&&(equipped||protectedItem)]]){const b=el('button',label,'town-command');b.type='button';b.disabled=locked||disabled;b.onclick=()=>ritualRequest(action,{item:g.id});row.append(b);}storage.append(row);}contents.append(storage);const gates=['first-echo','lantern-trial','ossuary-gate','sealed-folio','bell-gate','nameless-gate'];if(l.lastDrop)line('Last reward',[...l.owned,...(l.stored||[])].find(g=>g.id===l.lastDrop)?.name||l.lastDrop);for(let i=0;i<p.stage;i++){const off=locked||!!p.academy&&town.town.target!==gates[i];button('Replay '+v.stages[i].name+' · '+l.replays[i]+' clears',()=>ritualRequest('replay',{stage:i}),off);if(p.stage>=2)button('Twin challenge · '+v.stages[i].name+' · gear reward',()=>ritualRequest('challenge',{stage:i}),off);}}
   const complete=p.stage>=v.stages.length||p.stage>=3&&!p.academy?.graduated;
   if(!complete)line('Next trial',v.stages[p.stage].name);
   const selection=el('fieldset');selection.append(el('legend','Art collection · select 6–'+v.deckLimit+', including Pulse'));
   const checks=[];
   for(const id of v.unlocked){const a=v.arts[id],label=el('label'),check=el('input');check.type='checkbox';check.checked=p.deck.includes(id);check.disabled=locked||id==='pulse';label.append(check,document.createTextNode(a.name+' · '+a.cost+' resonance'));selection.append(label,el('br'));checks.push([id,check]);}
   contents.append(selection);
   button('Save art collection',()=>ritualRequest('deck',{deck:checks.filter(([,c])=>c.checked).map(([id])=>id)}),locked);if(globalThis.SkellSovereignArenaLive)button('Open Grimoire',()=>{const book=el('dialog',undefined,'sg-book-dialog');document.body.append(book);book.addEventListener('close',()=>book.remove(),{once:true});SkellSovereignArenaLive.book(book,v,{spellSigilFn:spellSigil,spellIllustrationFn:spellIllustration,onClose:()=>book.close(),onSave:deck=>{book.close();ritualRequest('deck',{deck});}},false);book.showModal();},locked);
   if(complete){contents.append(el('p',p.stage>=v.stages.length?'Campaign complete. Return to defeated trial gates to replay or challenge them.':'Return to the academy to begin the next story arc.'));return;}
   button('Enter solo trial',()=>ritualRequest('start',{mode:'solo'}),locked||!!p.academy&&town.town.target!==v.academy.objective.site);
   button('Invite other Returned',()=>ritualRequest('start',{mode:'duo'}),locked||!!p.academy&&town.town.target!==v.academy.objective.site);if(v.capabilities?.adaptive!==false)button('Open adaptive ritual · 1–'+(social?.realm?.capacity||2)+' players',()=>ritualRequest('start',{mode:'adaptive'}),locked||!!p.academy&&town.town.target!==v.academy.objective.site);
   if(v.invite)button('Join cooperative trial',()=>ritualRequest('join',{room:v.invite.id}),locked||!!p.academy&&town.town.target!==v.academy.objective.site);
   return;
  }
  line('Ritual',v.stages[r.stage].name+(r.replay?' · Replay':'')+' · '+r.status);ritualArena(r);
  const me=r.players.find(a=>a.id===town.self),playing=performance.now()<ritualPlayUntil;
  if(ritualSelection.room!==r.id)ritualSelection={room:r.id,friendly:null,enemy:null};
  const sovereignAvailable=!!(globalThis.SkellSovereignLive&&globalThis.SkellSovereignHud?.buildSovereignCard);
  if(sovereignAvailable&&r.status==='active'){
   const toggle=button(ritualUseSovereign?'Classic combat layout':'Sovereign combat layout',()=>{ritualUseSovereign=!ritualUseSovereign;renderKey='';refresh();});toggle.classList.add('sgl-switch');
   if(ritualUseSovereign){SkellSovereignLive.render(contents,v,town.self,{selection:ritualSelection,busy:locked,playing,spellSigilFn:spellSigil,spellIllustrationFn:spellIllustration,onCast:command=>ritualRequest('cast',command)});button('Abandon trial',()=>ritualRequest('leave'),locked||playing);return;}
  }
  if(r.status==='active'&&!me){contents.append(el('p','No local combat participant. Refresh ritual to recover.'));button('Return from trial',()=>ritualRequest('leave'),locked);return;}
  for(const a of r.players)line('Returned '+(a.id+1),a.hp+' / '+a.maxHp+' HP · '+a.resonance+' resonance (+'+(a.regen||1)+'/round)'+(a.ready?' · Ready':''));
  for(const e of r.events)contents.append(el('p',(e.art||'Pass')+(e.amount===undefined?'':' · '+e.amount)+(e.splash?.length?' · '+e.splash.length+' splash targets':'')+(e.combo?' · '+e.combo:''),'journal-note'));
  if(r.status==='active'){
   if(playing)contents.append(el('p','Resolving the last round…','journal-note'));
   line('Round',r.round+' · '+(r.round%3===0?'Heavy enemy attack incoming':'Enemy preparing'));
   const target=el('select');target.setAttribute('aria-label','Friendly art target');for(const a of r.players.filter(a=>a.hp>0)){const o=el('option','Returned '+(a.id+1));o.value=a.id;o.selected=a.id===(ritualSelection.friendly??town.self);target.append(o);}target.onchange=()=>{ritualSelection.friendly=Number(target.value);};contents.append(target);
   const enemyTarget=el('select');enemyTarget.setAttribute('aria-label','Enemy art target');for(const [id,enemy] of [[-1,r.enemy],...(r.add?[[-2,r.add]]:(r.adds||[]).map((f,i)=>[-2-i,f]))])if(enemy.hp>0&&!enemy.reserve){const option=el('option',enemy.name);option.value=id;option.selected=id===ritualSelection.enemy;enemyTarget.append(option);}enemyTarget.onchange=()=>{ritualSelection.enemy=Number(enemyTarget.value);};contents.append(enemyTarget);
   const hand=el('div');Object.assign(hand.style,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,120px),1fr))',gap:'8px',margin:'12px 0'});const palette={attack:'#cc8c70',drain:'#a3cda1',heal:'#e0c386',ward:'#8eadd0',bless:'#c5b2df',curse:'#bb95cd'};for(const id of me.hand||[]){const a=v.arts[id],b=el('button',undefined,'town-command');b.type='button';b.disabled=locked||playing||me.ready||!me.hp||me.resonance<a.cost;b.onclick=()=>ritualRequest('cast',{art:id,room:r.id,round:r.round,target:['heal','ward','bless'].includes(a.kind)?Number(target.value):Number(enemyTarget.value)});b.setAttribute('aria-label',a.name+', '+a.cost+' resonance, '+a.kind+' '+a.power);const color=palette[a.kind]||'#a2b5ac';Object.assign(b.style,{display:'grid',gap:'6px',minHeight:'176px',border:'1px solid '+color,borderRadius:'7px',padding:'10px',textAlign:'left',background:'linear-gradient(155deg,#263832,#101b19)',color:'#e1e9dd',opacity:b.disabled?.55:1});const cost=el('span','◇ '+a.cost+' resonance');cost.style.color=color;const title=el('strong',a.name),power=el('span',a.kind.toUpperCase()+' · '+a.power);power.style.color=color;const art=document.createElementNS('http://www.w3.org/2000/svg','svg');art.setAttribute('viewBox','0 0 64 64');art.setAttribute('aria-hidden','true');Object.assign(art.style,{width:'100%',height:'92px',color,background:'radial-gradient(ellipse at 50% 30%,#455047,#202e2b 46%,#101716 78%)',borderRadius:'4px'});const circle=document.createElementNS(art.namespaceURI,'circle');circle.setAttribute('cx','32');circle.setAttribute('cy','32');circle.setAttribute('r','28');circle.setAttribute('fill','none');circle.setAttribute('stroke','currentColor');circle.setAttribute('stroke-opacity','.36');const mark=document.createElementNS(art.namespaceURI,'path');mark.setAttribute('d',spellSigil(id,a.kind));mark.setAttribute('fill','none');mark.setAttribute('stroke','currentColor');mark.setAttribute('stroke-width','2.2');mark.setAttribute('stroke-linecap','round');mark.setAttribute('stroke-linejoin','round');const silhouette=spellIllustration(id);if(silhouette){const backing=document.createElementNS(art.namespaceURI,'path');backing.setAttribute('d',silhouette);backing.setAttribute('fill','currentColor');backing.setAttribute('fill-opacity','.44');backing.setAttribute('stroke','currentColor');backing.setAttribute('stroke-width','.65');art.append(circle,backing,mark);}else art.append(circle,mark);b.append(cost,art,title,power);hand.append(b);}contents.append(hand);
   button('Pass turn',()=>ritualRequest('cast',{art:'pass',room:r.id,round:r.round,target:-1}),locked||playing||me.ready||!me.hp);
  }
  if(r.status==='waiting'){contents.append(el('p',r.mode==='adaptive'?r.players.length+' ready to enter · the encounter director scales the threat to the group, not the enemy count.':'Other Returned must choose the same trial and accept the invitation.'));if(r.mode==='adaptive'&&r.players[0].id===town.self){const formation=el('select');formation.setAttribute('aria-label','Encounter formation');for(const [value,label] of [['auto','Story encounter · varies by chapter'],['ambush','Ambush · multiple attackers'],['cohort','Mixed enemy squad'],['boss','Elite boss'],['waves','Reinforcement waves'],['horde','Horde · successive waves, up to 12 total'],['balanced','Matched opponents']]){const o=el('option',label);o.value=value;formation.append(o);}contents.append(formation);button('Begin adaptive ritual',()=>ritualRequest('begin',{formation:formation.value}),locked);}}
  button(['active','waiting'].includes(r.status)?'Abandon trial':'Return from trial',()=>ritualRequest('leave'),locked||playing);
 }
 function refreshChat(){chatButton.hidden=!active;if(!chatPanel.open||!social)return;const ss=currentSocial(),c=ss.chat||{messages:[],blocked:false};for(const o of chatPanel.querySelectorAll('option'))if(o.value==='whisper'){o.disabled=ss.realm?.capacity>2;if(o.disabled&&o.selected)o.parentElement.value='local';}const locked=!connected||socialBusy||busy||performance.now()<socialCooldown;send.disabled=locked;block.disabled=locked;block.textContent=c.blocked?'Unblock other Returned':'Block other Returned';reportSend.disabled=locked;chatStatus.textContent=reportNotice||error||'Last 5 minutes · up to 64 messages · only reported messages saved';const rows=c.messages.filter(m=>m.channel!=='local'||ss.room===social.room);const key=JSON.stringify(rows);if(key!==chatKey){const nearEnd=chatLog.scrollHeight-chatLog.clientHeight-chatLog.scrollTop<35;chatKey=key;chatLog.replaceChildren(...rows.map(m=>{const r=el('p');r.append(el('strong',`[${m.channel}] Returned ${m.sender+1}: `),document.createTextNode(m.text));if(m.sender!==town.self&&m.receipt){const b=el('button','Report','chat-report');b.type='button';b.setAttribute('aria-label','Report message from Returned '+(m.sender+1));b.onclick=()=>{reportReceipt=m.receipt;reportNotice='';reportBox.hidden=false;reportReason.focus();};r.append(b);}return r;}));if(nearEnd)chatLog.scrollTop=chatLog.scrollHeight;}if(reportReceipt&&!rows.some(m=>m.receipt===reportReceipt)){reportReceipt=null;reportBox.hidden=true;}}
 reportCancel.onclick=()=>{reportReceipt=null;reportBox.hidden=true;};reportSend.onclick=async()=>{if(!reportReceipt||reportSend.disabled)return;const ok=await socialCommand('report',undefined,{receipt:reportReceipt,reason:reportReason.value});reportNotice=ok?'Report saved for operator review.':'Report not saved · message may be expired or already reported.';reportReceipt=null;reportBox.hidden=true;refreshChat();};
 chatButton.onclick=()=>{api.clear();chatPanel.showModal();refreshChat();draft.focus();};chatClose.onclick=()=>chatPanel.close();chatPanel.addEventListener('close',api.clear);chatForm.onsubmit=async e=>{e.preventDefault();reportNotice='';const value=draft.value;if(!value.trim()||send.disabled)return;const ok=await socialCommand('chat',undefined,{channel:channel.value,text:value});if(ok&&draft.value===value)draft.value='';draft.focus();};block.onclick=()=>socialCommand(social.chat?.blocked?'unblock':'block');
 launch.onclick=()=>{api.clear();renderKey='';panel.showModal();refresh();};close.onclick=()=>panel.close();panel.addEventListener('close',()=>{disposeRitualScene();renderKey='';api.clear();});refresh();return {modalOpen:()=>panel.open||chatPanel.open||travel.open,refresh};
}
