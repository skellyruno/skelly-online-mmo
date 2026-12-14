// Offline adapter for the same compiled C++ simulation used by the native service.
async function createExpeditionOffline(encoded){
  const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const {instance}=await WebAssembly.instantiate(raw,{}), e=instance.exports;
  e.__wasm_call_ctors();let handle=e.expedition_resonant_create(),ptr=e.action_buffer();
  const read=(name,n)=>{if(e[name](handle,ptr,n)!==1)throw Error('Invalid expedition state');return Array.from(new Int32Array(e.memory.buffer,ptr,n))};
  const state=()=>({state:read('action_snapshot',37),guards:read('expedition_guards',30),resonance:read('expedition_resonance',7),cultivation:read('expedition_cultivation',8)});
  const l=read('expedition_layout',10+31*23), b=state().state;
  return {layout:{width:l[0],height:l[1],spawn:l.slice(2,4),markers:[l.slice(4,6),l.slice(6,8),l.slice(8,10)],bossHome:[b[26]/200,b[27]/200],tiles:l.slice(10)},async send(path,v){
    if(path==='/step'){if(!Array.isArray(v)||v.length!==7||!v.every(Number.isInteger)||v.slice(0,2).some(x=>x< -1||x>1)||v.slice(2,6).some(x=>x<0||x>1)||v[6]<0||v[6]>4)throw Error('Invalid input');new Int32Array(e.memory.buffer,ptr,7).set(v);if(!e.expedition_resonant_step(handle,ptr))throw Error('Invalid action');}
    else if(path==='/reset')handle=e.expedition_resonant_create();else if(path!=='/state')throw Error('Invalid route');return state();
  }};
}
// Original phase-aligned score, based on the project's existing procedural score.
function createExpeditionAudio(){
  let ctx=null,master=null,gains=[],sources=[],enabled=false,combat=false,ritual=false,voices=new Set();
  const setMix=()=>{if(!ctx)return;const levels=ritual?[.35,.16,.67]:combat?[.37,.72,.12]:[.72,.04,.17];gains.forEach((g,i)=>g.gain.setTargetAtTime(levels[i],ctx.currentTime,.23));};
  async function toggle(){
    if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);const sr=ctx.sampleRate,n=sr*8,tau=2*Math.PI;
      for(let k=0;k<3;k++){const buf=ctx.createBuffer(1,n,sr),a=buf.getChannelData(0);for(let i=0;i<n;i++){const t=i/n,o=c=>Math.sin(tau*c*t),drone=(o(293)+.34*o(586)+.13*o(879))/1.47,chord=.55*o(440)+.27*o(698)+.18*o(880),breath=.65+.35*o(1),pulse=(.5+.5*o(16))**5,sway=(.5+.5*o(3))**2;a[i]=k===0?.16*drone*breath+.10*chord*(.65+.35*o(2)):k===1?.21*(.65*o(293)+.35*o(294))*pulse+.08*o(1172)*pulse*breath:.14*chord*sway+.06*o(1173)*(.5+.5*o(6));}const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buf;src.loop=true;g.gain.value=0;src.connect(g);g.connect(master);sources.push(src);gains.push(g);}const at=ctx.currentTime+.05;sources.forEach(s=>s.start(at));}
    await ctx.resume();enabled=!enabled;master.gain.setTargetAtTime(enabled?.55:0,ctx.currentTime,.08);setMix();return enabled;
  }
  function note(n){if(!enabled||!ctx||n<1||n>4||voices.size>=4)return;const f=[146.832,174.614,220,261.626][n-1],o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.type='sine';o.frequency.value=f*2;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.10,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+.35);o.connect(g);g.connect(master);voices.add(o);o.start(t);o.stop(t+.36);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};}
  return {toggle,note,mix(c,r){if(c!==combat||r!==ritual){combat=c;ritual=r;setMix();}}};
}
