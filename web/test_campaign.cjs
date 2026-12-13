const fs=require('node:fs'), assert=require('node:assert/strict');
(async()=>{
const {instance}=await WebAssembly.instantiate(fs.readFileSync(process.argv[2]));
const e=instance.exports;e.__wasm_call_ctors();e.reset();let checks=0,actions=0;const trace=[];
function check(v,m){assert.ok(v,m);checks++}
const s=k=>e.state(k), pos=()=>[s(1),s(2)], dirs=[[0,-1,1],[0,1,2],[-1,0,3],[1,0,4]], dist=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
function act(a,n=0){actions++;let result=e.act(a,n);trace.push({a,n,result,state:Array.from({length:20},(_,i)=>e.state(i))});return result}
function path(goal){let q=[[...pos(),[]]],seen=new Set([pos().join()]);while(q.length){let [x,y,p]=q.shift();if(x===goal[0]&&y===goal[1])return p;for(let [dx,dy,a] of dirs){let nx=x+dx,ny=y+dy,key=[nx,ny].join();if(e.tile(nx,ny)&&!seen.has(key)){seen.add(key);q.push([nx,ny,[...p,a]])}}}throw Error('unreachable '+goal)}
function go(goal){for(let a of path(goal))check(act(a)===0,'move '+goal);check(dist(pos(),goal)===0,'arrived')}
for(let c=0;c<3;c++){
check(s(0)===c,'chapter');check(act(5)===0&&s(7)===1,'quest');
for(let i=0;i<3;i++){go([e.marker(i,0),e.marker(i,1)]);if(c&&i===2){check(act(5)===3,'locked seal');for(let n of [0,c===1?3:4,7])act(7,n);check(s(19)===0,'wrong chord denied');for(let n of [0,c===1?4:3,7])check(act(7,n)===0,'right note');check(s(19)===1,'seal open')};check(act(5)===0,'shard');}
check(s(7)===2,'boss stage');
let tries=0;while(s(11)>0&&tries++<180){if(s(3)===0){act(9);continue}if(s(13)>=0){act(8);continue}let enemy=[s(9),s(10)];if(dist(pos(),enemy)>2){act(path(enemy)[0]||0);continue}let r=act(6);if(r===4){act(path(enemy)[0]||0)}}
check(s(11)===0&&s(7)===3,'boss defeated chapter '+c);go([1,1]);check(act(5)===0&&s(7)===4,'reward');check(s(5)===(c+1)*150&&s(6)===c+1,'cumulative reward');check(act(6)===3,'no attack after completion');check(act(5)===0,'advance');console.log('Chapter',c+1,'passed; XP',s(5),'relics',s(6),'actions',actions);
}
check(s(16)===1&&s(5)===450&&s(6)===3,'campaign complete');check(act(5)===3,'no repeated reward');if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(trace));e.reset();check(s(5)===0&&s(7)===0&&s(3)===100,'reset');console.log(checks+' checks passed; '+actions+' actions');
})().catch(e=>{console.error(e);process.exit(1)});
