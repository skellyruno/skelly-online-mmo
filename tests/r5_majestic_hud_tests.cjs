'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.style={setProperty:(k,v)=>this.style[k]=v};this.classList={add:c=>this.className+=' '+c};this.events={};}
 append(...nodes){for(const n of nodes){if(n.parent){n.parent.children=n.parent.children.filter(x=>x!==n);}n.parent=this;this.children.push(n);}}
 setAttribute(k,v){this.attrs[k]=String(v);}
 addEventListener(k,v){this.events[k]=v;}
 querySelector(s){return this.all(s.slice(1))[0]||null;}
 all(c){return this.children.flatMap(n=>[...(String(n.className||'').split(' ').includes(c)?[n]:[]),...n.all(c)]);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
 get firstChild(){return this.children[0];}
}
global.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
const {renderSovereignHud}=require('../web/sovereign_hud.js');
const mount=new Node('main'),ui={};let calls=[];
const state={stage:0,round:2,formationLabel:'2 v 1',status:'Choose an art',boss:{name:'Warden',hp:86,maxHp:100},selfId:0,selfHp:50,selfMaxHp:100,resonance:3,regen:1,canAct:true,ui,players:[{id:0,name:'Self',hp:50,maxHp:100},{id:1,name:'Ally',hp:70,maxHp:100}],turnOrder:[],chronicle:[],activeBuffs:[],hand:[{id:'pulse',art:{name:'Pulse',cost:1,kind:'attack',power:14}}],enemyControl:new Node('select'),friendlyControl:new Node('select'),onCast:id=>calls.push(id),onPass:()=>calls.push('pass'),onBook:()=>calls.push('book'),onAtlas:()=>calls.push('atlas'),onView:()=>{},onLeave:()=>{},onClassic:()=>{},onClose:()=>{}};
let h=renderSovereignHud(mount,state);
assert.equal(h.dataset.layout,'r5-majestic');assert.equal(h.dataset.choosing,'true');
assert.equal(h.all('sg-ally').length,1);
assert.equal(h.all('sg-globe-hp')[0].style['--fill-pct'],'50%');
assert.equal(h.all('sg-globe-res')[0].attrs['aria-valuenow'],'3');
assert.equal(h.all('sg-actions')[0].children.length,1);
assert.equal(h.all('sg-r5-menu')[0].children.filter(n=>n.tagName==='button').length,4);
assert.equal(h.all('sg-r5-disclosure').length,2);
let details=h.all('sg-r5-disclosure')[0];assert.equal(details.open,false);details.firstChild.events.click();assert.equal(ui.menu,true);
h.all('sg-relic-card')[0].onclick();h.all('sg-btn-pass')[0].onclick();h.all('sg-atlas-btn')[0].onclick();assert.deepEqual(calls,['pulse','pass','atlas']);
h=renderSovereignHud(mount,{...state,canAct:false,status:'Resolving last round',players:[{...state.players[0],targeted:true},state.players[1]],hand:[{...state.hand[0],disabled:true}]});
assert.equal(h.dataset.choosing,'false');assert.equal(h.all('sg-ally').length,2);assert.equal(h.all('sg-r5-disclosure')[0].open,true);assert.equal(h.all('sg-relic-card')[0].disabled,true);assert.equal(h.all('sg-btn-pass')[0].disabled,true);
assert.equal(h.all('sg-r5-wait')[0].textContent,'Resolving last round');assert.equal(mount.all('sg-hud').length,1);
const css=fs.readFileSync(require.resolve('../web/sovereign_arena_live.css'),'utf8');
assert(css.includes('[data-choosing="false"]'));assert(css.includes('width:106px;height:106px'));assert(css.includes('prefers-reduced-motion'));
console.log('R5 DOM contract: resource meters, duplicate-self suppression, marked self, menu persistence, cast/pass/atlas callbacks, waiting and disabled state. Not browser or visual QA.');
