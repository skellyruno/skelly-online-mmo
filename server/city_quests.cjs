'use strict';
// Adapted goal gating from Project Ambrose's GoalLogic.cpp (MIT); see docs/AWAKENING_R50.md.
// All content is original, provisional Skellyville lore. The journal and conversations
// are authoritative evidence; no client-supplied goal progress or rewards.
const QUESTS=[
 {id:'unlit-vow',name:'The Unlit Vow',giver:'cathedral-cantor',region:'Cathedral of the Returned',badge:'Keeper of the Vow',requires:null,goals:[['cathedral-vow','Inspect the Unfinished Vow'],['cathedral-window','Inspect the Memorial Window']],all:['cathedral-vow','cathedral-window'],any:[],count:0},
 {id:'lost-road',name:'The Road That Remains',giver:'woodland-cartographer',region:'Memorial Woodland',badge:'Witness of the Old Road',requires:'unlit-vow',goals:[['woodland-memorial','Inspect the Forgotten Waystone'],['woodland-marker','Inspect the Broken Lantern'],['woodland-warden','Finish speaking with the Woodland Warden']],all:['woodland-memorial'],any:['woodland-marker','woodland-warden'],count:1},
 {id:'ink-and-water',name:'Ink and Water',giver:'archive-curator',region:'Archive of Echoes',badge:'Reader of the Cloister',requires:'lost-road',goals:[['archive-leaf','Inspect the Loose Folio Leaf'],['garden-sundial','Inspect the Silent Sundial'],['garden-spring','Inspect the Whispering Spring']],all:['archive-leaf'],any:['garden-sundial','garden-spring'],count:1},
 {id:'lantern-vigil',name:'The Lantern Vigil',giver:'crypt-vigil',region:'Catacombs',badge:'Keeper of the Vigil',requires:'ink-and-water',goals:[['crypt-memorial','Inspect the Worn Memorial'],['garden-spring','Inspect the Whispering Spring']],all:['crypt-memorial','garden-spring'],any:[],count:0}
];
function goalsSatisfied(q,complete){return q.all.every(id=>complete.has(id))&&(!q.any.length||q.any.filter(id=>complete.has(id)).length>=Math.min(q.count,q.any.length));}
function init(db){
 db.exec('CREATE TABLE IF NOT EXISTS city_quest_v1(player INTEGER NOT NULL REFERENCES players(id),quest TEXT NOT NULL,claimed INTEGER NOT NULL DEFAULT 0 CHECK(claimed IN (0,1)),PRIMARY KEY(player,quest));');
 const rows=db.prepare('SELECT quest,claimed FROM city_quest_v1 WHERE player=?'),accept=db.prepare('INSERT INTO city_quest_v1(player,quest) VALUES (?,?)'),claim=db.prepare('UPDATE city_quest_v1 SET claimed=1 WHERE player=? AND quest=? AND claimed=0');
 function view(id,target,facts){
  const held=new Map(rows.all(id).map(q=>[q.quest,q.claimed]));
  return QUESTS.map(q=>{const status=held.get(q.id)===1?'complete':held.has(q.id)?goalsSatisfied(q,facts)?'ready':'active':!q.requires||held.get(q.requires)===1?'available':'locked';return {id:q.id,name:q.name,region:q.region,giver:q.giver,status,atGiver:target===q.giver,goals:q.goals.map(([key,label])=>({site:key,label,complete:held.has(q.id)&&facts.has(key),optional:q.any.includes(key)})),badge:status==='complete'?q.badge:null};});
 }
 function command(id,target,facts,op,key){
  const q=view(id,target,facts).find(q=>q.id===key);if(!q?.atGiver)return {applied:false,message:'Visit the quest giver.'};
  if(op==='quest-accept'&&q.status==='available'){accept.run(id,key);return {applied:true,message:'Quest accepted: '+q.name};}
  if(op==='quest-turnin'&&q.status==='ready'){if(claim.run(id,key).changes!==1)throw Error('Quest turn-in conflict');return {applied:true,message:'Quest completed: '+q.name};}
  return {applied:false,message:'Quest action unavailable.'};
 }
 return {view,command};
}
module.exports={init,QUESTS,goalsSatisfied};
