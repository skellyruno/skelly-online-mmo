/* R70 live combat interface. All gameplay values originate from /ritual. No fixture data. */
(function(g){'use strict';
 const friendlyKinds=new Set(['heal','ward','bless']);
 const validActor=a=>a&&Number.isInteger(a.id)&&Number.isFinite(a.hp)&&a.hp>0;
 function targetOptions(r){
  const allies=(r.players||[]).filter(validActor).map(a=>({id:a.id,name:a.name||`Returned ${a.id+1}`,hp:a.hp,maxHp:a.maxHp}));
  const foes=[[-1,r.enemy],...(r.add?[[-2,r.add]]:(r.adds||[]).map((a,i)=>[-2-i,a]))].filter(([,a])=>a&&!a.reserve&&Number.isFinite(a.hp)&&a.hp>0).map(([id,a])=>({id,name:a.name,hp:a.hp,maxHp:a.maxHp,role:a.role}));
  return {allies,foes};
 }
 function choose(options,id,fallback){return options.some(x=>x.id===id)?id:options.some(x=>x.id===fallback)?fallback:options[0]?.id??null;}
 function derive(v,self,selection={},busy=false,playing=false){
  const r=v?.encounter;if(!r)return null;
  const me=(r.players||[]).find(x=>x.id===self),{allies,foes}=targetOptions(r),friendly=choose(allies,selection.friendly,self),enemy=choose(foes,selection.enemy,-1);
  const canAct=r.status==='active'&&validActor(me)&&!me.ready&&!busy&&!playing;
  const cards=(me?.hand||[]).map(id=>v.arts?.[id]).filter(Boolean).map(a=>{const target=friendlyKinds.has(a.kind)?friendly:enemy;return {...a,target,disabled:!canAct||!Number.isFinite(me.resonance)||me.resonance<a.cost||target===null};});
  return {r,me,allies,foes,friendly,enemy,canAct,cards,stage:v.stages?.[r.stage]?.name||'Ritual',status:r.status!=='active'?r.status:playing?'Resolving last round':busy?'Synchronizing':!me?'Spectating':!me.hp?'Defeated':me.ready?'Waiting for allies':'Choose an art'};
 }
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;};
 function meter(name,hp,max,detail){const wrap=el('div',undefined,'sgl-actor');const row=el('div',undefined,'sgl-actor-title');row.append(el('strong',name),el('span',`${hp} / ${max} HP`));const m=el('progress');m.max=Number.isFinite(max)&&max>0?max:1;m.value=Number.isFinite(hp)?Math.max(0,Math.min(m.max,hp)):0;m.setAttribute('aria-label',`${name} vitality`);wrap.append(row,m);if(detail)wrap.append(el('small',detail));return wrap;}
 function render(mount,v,self,opts){
  const d=derive(v,self,opts.selection,opts.busy,opts.playing);if(!d)return;
  const {r,me}=d;const root=el('section',undefined,'sgl-live');root.setAttribute('aria-label','Live Sovereign combat');root.dataset.room=r.id;
  const heading=el('header',undefined,'sgl-heading');heading.append(el('div','ETHEREAL TRIALS','sgl-eyebrow'),el('h3',d.stage),el('p',`Round ${r.round} · ${d.status}`,'sgl-status'));root.append(heading);
  if(r.directorVersion===2){const reserve=(r.adds||[]).filter(a=>a.reserve).length;root.append(el('p',`Wave ${r.waveIndex+1} / ${r.waveCount} · ${d.foes.length} active · ${reserve} in reserve`,'sgl-status'));if(r.bossPhase)root.append(el('p',`Boss phase ${r.bossPhase} / 3`,'sgl-status'));if(r.hazard?.round===r.round){const warn=el('p',`Ward marked allies: ${r.hazard.targets.map(i=>r.players.find(a=>a.id===i)?.name||`Returned ${i+1}`).join(', ')}`,'sgl-warning');warn.setAttribute('role','status');root.append(warn);}}
  const roster=el('div',undefined,'sgl-roster'),team=el('div'),opponents=el('div');team.append(el('h4','Returned'));opponents.append(el('h4','Opponents'));
  for(const a of r.players||[])team.append(meter(a.name||`Returned ${a.id+1}`,a.hp,a.maxHp,`${a.resonance} resonance${a.ready?' · Ready':''}${a.id===self?' · You':''}${a.ward?` · Ward ${a.ward}%`:''}${a.bless?` · Bless ${a.bless}%`:''}`));
  for(const f of d.foes)opponents.append(meter(f.name,f.hp,f.maxHp,f.role||''));if(!d.foes.length)opponents.append(el('p','No active opponents'));roster.append(team,opponents);root.append(roster);
  if(r.status==='active'&&me){
   const targetRow=el('div',undefined,'sgl-targets');const selects={};
   for(const [kind,items,selected,label] of [['friendly',d.allies,d.friendly,'Friendly art target'],['enemy',d.foes,d.enemy,'Enemy art target']]){
    const l=el('label',label),s=el('select');s.setAttribute('aria-label',label);s.disabled=!d.canAct||!items.length;
    for(const x of items){const o=el('option',x.name);o.value=String(x.id);s.append(o);}if(selected!==null)s.value=String(selected);s.onchange=()=>{opts.selection[kind]=Number(s.value);};opts.selection[kind]=selected;selects[kind]=s;l.append(s);targetRow.append(l);
   }root.append(targetRow);
   const hand=el('div',undefined,'sgl-hand');hand.setAttribute('aria-label','Available arts');
   for(const a of d.cards){const fire=()=>{if(a.disabled)return;const kind=friendlyKinds.has(a.kind)?'friendly':'enemy',target=Number(selects[kind].value),allowed=kind==='friendly'?d.allies:d.foes;if(allowed.some(x=>x.id===target))opts.onCast({art:a.id,room:r.id,round:r.round,target});};const card=g.SkellSovereignHud.buildSovereignCard(a,a.id,{live:true,disabled:a.disabled,selected:false,resonance:me.resonance,spellSigilFn:opts.spellSigilFn,spellIllustrationFn:opts.spellIllustrationFn,onCast:fire});card.classList.add('sg-live-card');hand.append(card);}
   root.append(hand);const pass=el('button','Pass turn','town-command sgl-pass');pass.type='button';pass.disabled=!d.canAct;pass.onclick=()=>{if(d.canAct)opts.onCast({art:'pass',room:r.id,round:r.round,target:-1});};root.append(pass);
  }
  if(r.events?.length){const log=el('details');log.append(el('summary','Last round events'));for(const e of r.events)log.append(el('p',`${e.art||e.type||'Event'}${e.amount===undefined?'':' · '+e.amount}`));root.append(log);}
  mount.append(root);return root;
 }
 g.SkellSovereignLive={derive,render,targetOptions};if(typeof module!=='undefined'&&module.exports)module.exports=g.SkellSovereignLive;
})(globalThis);
