const assert=require('node:assert/strict'),{createSettlement}=require('../web/settlement.js');
const t=createSettlement();let checks=0;const ok=(x)=>{assert.ok(x);checks++},eq=(a,b)=>{assert.deepEqual(a,b);checks++};
function go(x,z){for(let i=0;i<1000;i++){let s=t.snapshot(),dx=x-s.x,dz=z-s.z;if(Math.hypot(dx,dz)<.12)return;t.step(Math.abs(dx)>.06?Math.sign(dx):0,Math.abs(dz)>.06?Math.sign(dz):0);}throw Error('blocked '+x+','+z)}
const fs=require('node:fs'),path=require('node:path');const capture=name=>{if(process.argv[2]){fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(path.join(process.argv[2],name+'.json'),JSON.stringify(t.checkpoint()))}};
const wait=n=>{for(let i=0;i<n;i++)t.step()};const interact=()=>ok(t.action('interact'));
function gather(n){for(let i=0;i<n;i++){interact();wait(100)}}
// Actual playthrough from empty inventory, not seeded materials.
go(11,9.7);interact();go(3,9);gather(3);go(11,9.7);go(20,9);gather(3);go(11,9.7);go(14,13);gather(1);go(14,9);go(17,8.7);ok(t.action('craft','frame'));ok(t.action('craft','core'));wait(150);ok(t.action('claim',1));ok(t.action('claim',2));go(10,8);go(10,6.7);go(11,6.7);interact();go(10,6.7);go(10,13.2);go(4,13.2);interact();ok(t.snapshot().house);
const old=t.checkpoint();old.version=1;delete old.projects;const restored=createSettlement();ok(restored.restore(old));eq(restored.checkpoint(),t.checkpoint());
// Accumulate all three project requirements through real renewable gathering.
go(10,13.2);go(10,9.7);go(3,9);gather(11);go(11,9.7);go(20,9);gather(16);go(11,9.7);go(14,13);gather(10);
go(19,13.2);capture('watchtower');interact();ok(t.snapshot().projects.watchtower);ok(!t.action('interact'));eq(t.snapshot().items.timber,16);eq(t.snapshot().items.stone,24);eq(t.snapshot().items.echo,18);
go(14,13);go(14,9.7);go(11,9.7);go(10,6.7);go(10,3);go(11,1.2);go(17,1.2);ok(!t.action('interact'));ok(!t.snapshot().projects.hall);go(5,1.2);capture('spire');interact();ok(t.snapshot().projects.spire);go(17,1.2);capture('hall');interact();ok(t.snapshot().projects.hall);eq(t.snapshot().items.timber,0);eq(t.snapshot().items.stone,0);eq(t.snapshot().items.echo,0);ok(!t.action('interact'));
const end=t.checkpoint();ok(restored.restore(end));eq(restored.checkpoint(),end);for(const mutate of [v=>v.projects.watchtower=false,v=>v.projects.spire=false,v=>v.projects.hall=1,v=>v.projects.extra=true,v=>v.house=false]){const bad=structuredClone(end);mutate(bad);ok(!restored.restore(bad));eq(restored.checkpoint(),end)}
console.log(`${checks} reconstruction, full resource progression and v1 migration checks passed.`);
