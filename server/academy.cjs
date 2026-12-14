'use strict';
// Additional walkable landmarks, without changing the legacy settlement collision or save format.
const SITES=[
 {id:'academy',name:'Academy of the Returned',role:'academy',x:11,z:14.5,dialog:'Enroll at the academy. Choose your path and appearance.'},
 {id:'path-master',name:'Keeper of the Seven Paths',role:'academy',x:7.5,z:10.5,dialog:'Speak to the keeper to learn the discipline of your chosen path.'},
 {id:'art-archive',name:'Archive of Echoes',role:'academy',x:15,z:10.5,dialog:'Study the six-art collection and prepare for your first trial.'},
 {id:'first-echo',name:'First Echo Gate',role:'trial',x:8.3,z:3,dialog:'Enter the first ritual chamber.'},
 {id:'lantern-trial',name:'Lantern Trial Gate',role:'trial',x:13.7,z:3,dialog:'Enter the sentinel chamber after the First Echo.'},
 {id:'ossuary-gate',name:'Ossuary Gate',role:'trial',x:11,z:1.25,dialog:'Enter the keeper’s chamber after the Lantern Trial.'}
];
const GATES=['first-echo','lantern-trial','ossuary-gate'];
const ROBES=['ash','crimson','verdant'];
const MASTERS={necromancy:'Every bone remembers. Take only what the dead can return.',celestial:'Restore what is wounded before invoking judgment.',abyssal:'Power without restraint consumes its bearer.',elemental:'Observe the cycle: every force has a counterforce.',martial:'Discipline begins with the smallest movement.',illusion:'A clear mind distinguishes shadows from truth.',resonance:'Listen for the space between notes. Harmony is strength.'};
function decorate(s){
 if(s.interior)return s;
 const near=SITES.filter(n=>Math.hypot(s.x-n.x,s.z-n.z)<=1.15).sort((a,b)=>Math.hypot(s.x-a.x,s.z-a.z)-Math.hypot(s.x-b.x,s.z-b.z))[0];
 return {...s,sites:[...s.sites,...SITES.map(n=>({...n,available:true}))],target:near?.id||s.target};
}
function appearance(name,robe){
 return typeof name==='string'&&/^[A-Za-z][A-Za-z0-9 -]{1,19}$/.test(name)&&name.trim()===name&&ROBES.includes(robe);
}
function objective(p){
 if(!p?.academy)return null;
 const a=p.academy;
 if(a.graduated)return {site:'academy',text:'Academy graduate. Explore the settlement and wilderness.'};
 if(a.lesson===0)return {site:'path-master',text:'Meet the Keeper of the Seven Paths.'};
 if(a.lesson===1)return {site:'art-archive',text:'Study your art collection at the Archive of Echoes.'};
 if(p.stage<3)return {site:GATES[p.stage],text:'Travel to '+SITES.find(n=>n.id===GATES[p.stage]).name+'.'};
 return {site:'academy',text:'Return to the academy to receive your graduation title.'};
}
module.exports={SITES,GATES,ROBES,MASTERS,decorate,appearance,objective};
