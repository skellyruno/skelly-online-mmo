/* R19 presentation only. All displayed values come from the existing game. */
function installGothicHud(api,art){
  const $=id=>document.getElementById(id),journal=$('journal'),body=$('journalContent');
  let tab='Map',previous=null;
  const names=['Map','Quests','Inventory','Skills','Rituals','Codex','Archive'];
  function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  const para=t=>body.append(node('p',t)),heading=t=>body.append(node('h3',t));
  function line(k,v){const r=node('div',undefined,'journal-line');r.append(node('span',k),node('span',String(v)));body.append(r);}
  function artwork(key,label){if(!art[key])return;const img=node('img',undefined,'journal-art');img.src=art[key];img.alt=label;body.append(img,node('p','Supplied concept artwork · not live 3D geometry','journal-note'));}
  function render(){body.replaceChildren();const t=api.town(),s=api.state(),v=s?.state||[],r=s?.resonance; $('journalTitle').textContent=tab.toUpperCase();for(const el of journal.querySelectorAll('[data-journal-tab]'))el.setAttribute('aria-selected',String(el.dataset.journalTab===tab));
    if(tab==='Map'){heading(api.inTown()?'Lantern Square':$('zone').textContent);const c=node('canvas',undefined,'journal-map'),src=$('map');c.width=src.width;c.height=src.height;c.getContext('2d').drawImage(src,0,0);body.append(c);para($('objective').textContent);artwork('lantern_woods','Moonlit woodland concept');}
    if(tab==='Quests'){heading($('questTitle').textContent);para($('objective').textContent);if(api.inTown()&&t){line('Lantern Keeper',t.quest?'Spoken to':'Find the Keeper');line('Beacon',t.lit?'Restored':'Awaiting frame and core');line('Workshop',t.house?'Restored':'Not restored');}else for(let i=0;i<3;i++)line(['Ash','Veil','Archive'][i]+' fragment',v[10]&(1<<i)?'Recovered':'Outstanding');}
    if(tab==='Inventory'){heading('Satchel');if(t){for(const [k,val] of Object.entries(t.items))line(api.labels[k]||k,val);line('Workshop',t.house?'Owned':'Not restored');}else para('Visit Lantern Square to begin collecting materials.');line('Expedition fragments',[1,2,4].filter(x=>(v[10]||0)&x).length+' / 3');para('Local development inventory. No online rewards are granted.');}
    if(tab==='Skills'){heading('Cultivation & professions');line('Awakening',v[1]?'Trial complete':'Step '+(1+[1,2,4].filter(x=>(v[10]||0)&x).length));if(t){line('Gathering',1+Math.floor(t.skills.gathering/10)+' · '+t.skills.gathering+' XP');line('Smithing',1+Math.floor(t.skills.smithing/10)+' · '+t.skills.smithing+' XP');}para('Recover fragments in order to unlock new arts.');}
    if(tab==='Rituals'){heading('Resonance arts');for(const [i,n] of ['Echo Strike','Anchor Ward','Runa'].entries())line(n,!(i===1&&!(v[10]&1)||i===2&&(v[10]&3)!==3)?['1 · 2 · 3','2 · 3 · 2','3 · 1 · 4'][i]:'Locked');if(r)line('Resonance',r[0]);para('Play notes 1–4 during combat; arts use Resonance and cooldowns.');}
    if(tab==='Codex'){heading('The Returned');para('Recover the altar fragments, restore the passage and help rebuild Lantern Square. These are provisional expedition and settlement stories.');artwork('skybox_vista','Moonlit cathedral vista concept');}
    if(tab==='Archive'){heading('Local checkpoints');para('Use Save and Load inside Lantern Square to preserve inventory, professions, queued crafts and restored buildings. Expedition combat starts fresh when reloading the game.');line('Connection','Offline development preview');line('Renderer',$('world').dataset.renderer||'Initializing');}
  }
  function open(name,trigger){if(!names.includes(name))name='Map';tab=name;api.clear();previous=trigger||document.activeElement;render();if(!journal.open)journal.showModal();$('journalClose').focus();}
  for(const b of document.querySelectorAll('[data-journal-open]'))b.addEventListener('click',()=>open(b.dataset.journalOpen,b));for(const b of journal.querySelectorAll('[data-journal-tab]'))b.addEventListener('click',()=>{tab=b.dataset.journalTab;render();});$('journalClose').onclick=()=>journal.close();journal.addEventListener('close',()=>{api.clear();previous?.focus();});
  if(art.skel_portrait&&art.keeper_portrait){$('playerPortrait').src=art.skel_portrait;$('townPortrait').src=art.skel_portrait;$('keeperPortrait').src=art.keeper_portrait;document.body.classList.add('has-art');}
  return {open,active:()=>journal.open};
}
