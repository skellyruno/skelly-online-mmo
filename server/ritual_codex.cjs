'use strict';
const CREATURES=[
 ['hollow-initiate','Hollow Initiate','Returned','A novice whose oath survived its name.'],
 ['veiled-sentinel','Veiled Sentinel','Construct','A lantern guardian bound to the academy stairs.'],
 ['threshold-keeper','Keeper of the Threshold','Guardian','The last examiner of the Seven Paths.'],
 ['inkbound-revenant','Inkbound Revenant','Spirit','An oath written in the margins of a vanished folio.'],
 ['buried-bellkeeper','Buried Bellkeeper','Guardian','The keeper of a bell that rings without a hand.'],
 ['reliquary-guardian','Nameless Reliquary Guardian','Ancient','A forgotten sentinel beneath Skellyville.']
];
function view(p,stages){
 const mastered=Math.min(stages.length,Math.max(0,p?.stage||0));
 return {mastered,total:CREATURES.length,entries:CREATURES.map(([id,name,family,lore],i)=>({id,name:i<=mastered?name:'Unknown entity',family:i<=mastered?family:null,lore:i<mastered?lore:null,known:i<=mastered,defeated:i<mastered,vitality:i<=mastered?stages[i].hp:null,baseStrike:i<mastered?stages[i].damage:null}))};
}
module.exports={view};
