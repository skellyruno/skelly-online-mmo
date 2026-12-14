'use strict';
// Original catalog. All ownership comes from authoritative story mastery.
const GEAR=[
 {id:'echo-ring',name:'Ring of the First Echo',slot:'ring',stage:1,hp:8,attack:0,resist:2},
 {id:'lantern-mantle',name:'Lantern Mantle',slot:'mantle',stage:2,hp:12,attack:0,resist:4},
 {id:'threshold-focus',name:'Threshold Focus',slot:'focus',stage:3,hp:0,attack:6,resist:0},
 {id:'inkbound-ring',name:'Inkbound Ring',slot:'ring',stage:4,hp:14,attack:3,resist:2},
 {id:'bellkeeper-mantle',name:'Bellkeeper Mantle',slot:'mantle',stage:5,hp:20,attack:0,resist:7},
 {id:'nameless-focus',name:'Nameless Focus',slot:'focus',stage:6,hp:5,attack:10,resist:0}
];
const FAMILIARS=[
 {id:'bone-moth',name:'Bone Moth',stage:1,talent:'vitality'},
 {id:'lantern-wisp',name:'Lantern Wisp',stage:3,talent:'resistance'},
 {id:'grave-raven',name:'Grave Raven',stage:5,talent:'power'}
];
function data(p){return p.loadout||{equipped:{},familiar:null,bond:{},replays:[0,0,0,0,0,0]};}
function view(p){
 if(!p)return null;
 const l=data(p),owned=GEAR.filter(g=>g.stage<=p.stage),familiars=FAMILIARS.filter(f=>f.stage<=p.stage).map(f=>({...f,bond:l.bond[f.id]||0,rank:1+Math.min(4,Math.floor((l.bond[f.id]||0)/5))}));
 const stats={hp:0,attack:0,resist:0};
 for(const g of owned)if(l.equipped[g.slot]===g.id)for(const k of Object.keys(stats))stats[k]+=g[k];
 const f=familiars.find(f=>f.id===l.familiar);
 if(f){if(f.talent==='vitality')stats.hp+=f.rank*4;if(f.talent==='resistance')stats.resist+=f.rank;if(f.talent==='power')stats.attack+=f.rank;}
 return {owned,equipped:{...l.equipped},familiars,familiar:f?.id||null,stats,replays:[...l.replays]};
}
function equip(p,slot,id){
 if(!['ring','mantle','focus'].includes(slot)||!(id===null||GEAR.some(g=>g.id===id&&g.slot===slot&&g.stage<=p.stage)))return false;
 const l=data(p);p.loadout=l;if(id===null)delete l.equipped[slot];else l.equipped[slot]=id;return true;
}
function bind(p,id){
 if(id!==null&&!FAMILIARS.some(f=>f.id===id&&f.stage<=p.stage))return false;
 p.loadout=data(p);p.loadout.familiar=id;return true;
}
function reward(p,stage,replay){
 const l=data(p);p.loadout=l;if(replay)l.replays[stage]=Math.min(100,(l.replays[stage]||0)+1);
 if(l.familiar&&FAMILIARS.some(f=>f.id===l.familiar&&f.stage<=p.stage))l.bond[l.familiar]=Math.min(20,(l.bond[l.familiar]||0)+1);
}
module.exports={view,equip,bind,reward};
