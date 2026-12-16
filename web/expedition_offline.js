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
// Original procedural spell timbres. Each event gets its own bounded set of voices.
function ritualVoiceSpec(e){
 const p={
  'grave-host':[65,98,131,'triangle',.58],ossuary:[65,98,131,'triangle',.58],
  'sun-crown':[261,392,523,'sine',.85],'void-serpent':[55,82,110,'sawtooth',.35],
  'storm-phoenix':[196,294,440,'triangle',1.65],'iron-colossus':[46,69,92,'triangle',.45],
  'mirror-wraith':[174,233,349,'sine',.68],'choir-of-echoes':[146.83,174.61,220,'sine',1.01]
 }[e.artId];const fallback={attack:[110,165,220,'triangle',.55],drain:[82,123,164,'sine',.5],heal:[220,330,440,'sine',1.3],ward:[146,220,293,'triangle',.95],bless:[174,261,349,'sine',1.22],curse:[73,109,146,'triangle',.52],enemy:[58,87,116,'triangle',.42]}[e.type];
 const v=p||fallback;if(!v)return [];return [0,1,2].map((i)=>({frequency:v[i],end:Math.max(20,v[i]*v[4]),type:v[3],delay:i*.12,duration:Math.min(1.1,.58+i*.17),gain:.035})).concat([{frequency:v[0]*.68,end:32,type:'sine',delay:1.30,duration:.48,gain:.07}]);
}
// Original phase-aligned score, based on the project's existing procedural score.
// R49: original loop-safe regional themes. Integer cycles over a 12-second loop
// avoid discontinuities at the wrap; no recordings or external samples required.
function regionalScoreSample(region,phase){
 if(!Number.isFinite(phase))return 0;
 const u=((phase%1)+1)%1,o=n=>Math.sin(2*Math.PI*n*u),env=(.5+.5*o(2))**2;
 if(region==='cathedral')return .105*(o(784)+.45*o(1176)+.23*o(1568))*((.65+.35*o(1)))+.045*(o(1176)+o(1762)+.5*o(2352))*env;
 if(region==='woodland')return .085*(o(1320)+.28*o(2640))*(.62+.38*o(3))+.035*(o(1978)+.4*o(2967))*(.5+.5*o(5))**5+.018*o(3651)*o(8);
 return 0;
}
// Original 16-second battle suite, synthesized orchestral-style layers (not sampled orchestra).
function battleScoreSample(phase,channel=0){
 if(!Number.isFinite(phase))return 0;
 const t=((phase%1+1)%1)*16,bar=Math.floor(t/2),local=t%2,root=[110,110,98,87.307,110,130.813,98,82.407][bar],third=[1.189207,1.189207,1.259921,1.259921,1.189207,1.189207,1.259921,1.259921][bar],tau=2*Math.PI;
 const edge=Math.min(1,local/.12,(2-local)/.16),phrase=edge*edge*(3-2*edge),side=channel===0?-1:1,osc=(f,dt=local,off=0)=>Math.sin(tau*f*dt+off);
 const string=(f)=>.67*osc(f,local,side*.22)+.23*osc(f*2,local,.27)+.10*osc(f*3,local,side*.19),pad=.048*(string(root*2)+.70*string(root*third*2)+.53*string(root*3))*phrase;
 const beat=local%.5,pulse=Math.sin(Math.PI*Math.min(1,beat/.5))**2,brass=.035*pulse*(osc(root,beat)+.32*osc(root*2,beat)+.12*osc(root*3,beat));
 const note=[0,7,12,7,3,10,15,10][Math.floor(t*2)%8],f=root*2*2**(note/12),bell=.017*(osc(f,beat)+.42*osc(f*2.01,beat))*Math.sin(Math.PI*Math.min(1,beat/.5))*Math.exp(-beat*3);
 const low=.048*osc(root*.5,beat)*Math.sin(Math.PI*beat/.5)**2;return pad+brass+bell+low;
}
function createExpeditionAudio(){
  let ctx=null,master=null,gains=[],sources=[],enabled=false,combat=false,ritual=false,region=null,voices=new Set(),spellVoices=new Set(),sampleCache=new Map(),spellEpoch=0;
  const setMix=()=>{if(!ctx)return;const regional={hall:[.48,.04,.46,0,0],archive:[.38,.015,.24,0,0],crypt:[.58,.11,.08,0,0],garden:[.62,.015,.33,0,0],cathedral:[.20,.015,.10,.85,0],woodland:[.15,.025,.08,0,.9]};const levels=ritual?[.25,.08,.23,0,0,.92]:combat?[.37,.72,.12,0,0]:regional[region]||[.72,.04,.17,0,0];gains.forEach((g,i)=>g.gain.setTargetAtTime(levels[i]||0,ctx.currentTime,.35));};
  async function toggle(){
    if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);const sr=ctx.sampleRate,n=sr*8,tau=2*Math.PI;
      for(let k=0;k<3;k++){const buf=ctx.createBuffer(1,n,sr),a=buf.getChannelData(0);for(let i=0;i<n;i++){const t=i/n,o=c=>Math.sin(tau*c*t),drone=(o(293)+.34*o(586)+.13*o(879))/1.47,chord=.55*o(440)+.27*o(698)+.18*o(880),breath=.65+.35*o(1),pulse=(.5+.5*o(16))**5,sway=(.5+.5*o(3))**2;a[i]=k===0?.16*drone*breath+.10*chord*(.65+.35*o(2)):k===1?.21*(.65*o(293)+.35*o(294))*pulse+.08*o(1172)*pulse*breath:.14*chord*sway+.06*o(1173)*(.5+.5*o(6));}const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buf;src.loop=true;g.gain.value=0;src.connect(g);g.connect(master);sources.push(src);gains.push(g);}for(const region of ['cathedral','woodland']){const len=sr*12,buf=ctx.createBuffer(1,len,sr),a=buf.getChannelData(0);for(let i=0;i<len;i++)a[i]=regionalScoreSample(region,i/len);const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buf;src.loop=true;g.gain.value=0;src.connect(g);g.connect(master);sources.push(src);gains.push(g);}const battleRate=22050,battleLen=battleRate*16,battle=ctx.createBuffer(2,battleLen,battleRate);for(let ch=0;ch<2;ch++){const a=battle.getChannelData(ch);for(let i=0;i<battleLen;i++)a[i]=battleScoreSample(i/battleLen,ch);}const battleSrc=ctx.createBufferSource(),battleGain=ctx.createGain();battleSrc.buffer=battle;battleSrc.loop=true;battleGain.gain.value=0;battleSrc.connect(battleGain);battleGain.connect(master);sources.push(battleSrc);gains.push(battleGain);const at=ctx.currentTime+.05;sources.forEach(s=>s.start(at));}
    await ctx.resume();enabled=!enabled;if(!enabled)stopSpells();master.gain.setTargetAtTime(enabled?.55:0,ctx.currentTime,.08);setMix();if(enabled&&globalThis.SKELL_CANDIDATES?.audio)for(const key of Object.keys(globalThis.SKELL_CANDIDATES.audio))getSample(key);return enabled;
  }
  function note(n){if(!enabled||!ctx||n<1||n>4||voices.size>=4)return;const f=[146.832,174.614,220,261.626][n-1],o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.type='sine';o.frequency.value=f*2;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.10,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+.35);o.connect(g);g.connect(master);voices.add(o);o.start(t);o.stop(t+.36);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};}
  function stopSpells(){spellEpoch++;for(const o of spellVoices){try{o.stop();}catch{}}spellVoices.clear();}
  async function getSample(key){const raw=globalThis.SKELL_CANDIDATES?.audio?.[key];if(!raw)return null;if(!sampleCache.has(key))sampleCache.set(key,ctx.decodeAudioData(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer).catch(()=>null));return sampleCache.get(key);}
  function scheduleSample(buffer,start,duration){const source=ctx.createBufferSource(),gain=ctx.createGain(),len=Math.min(duration,buffer.duration);source.buffer=buffer;gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.55,start+.015);gain.gain.setValueAtTime(.55,start+Math.max(.016,len-.07));gain.gain.linearRampToValueAtTime(0,start+len);source.connect(gain);gain.connect(master);spellVoices.add(source);source.onended=()=>{spellVoices.delete(source);source.disconnect();gain.disconnect();};source.start(start,0,len);}
  function spells(events){stopSpells();if(!enabled||!ctx||ctx.state!=='running')return;const epoch=spellEpoch,start=ctx.currentTime+.025;events.filter(e=>!['pass','reinforcement','support'].includes(e.type)).slice(0,24).forEach((e,i)=>{const art=e.artId==='ossuary'?'grave-host':e.artId,root='summons/'+art+'/',phase=[['pre_cast',0,.40],['manifestation',.35,.72],['impact',1.35,.50],['tail',1.78,.40]],available=globalThis.SKELL_CANDIDATES?.audio;if(available&&(available[root+'pre_cast']||available['spells/spell_'+e.type])){const cues=available[root+'pre_cast']?phase.map(([n,t,d])=>[root+n,t,d]):[['spells/spell_'+e.type,0,2.1]];for(const [key,offset,duration] of cues)getSample(key).then(buffer=>{const at=start+i*2.2+offset;if(buffer&&epoch===spellEpoch&&enabled&&at>=ctx.currentTime-.20)scheduleSample(buffer,Math.max(at,ctx.currentTime+.005),duration);});return;}for(const s of ritualVoiceSpec(e)){const o=ctx.createOscillator(),g=ctx.createGain(),t=start+i*2.2+s.delay;o.type=s.type;o.frequency.setValueAtTime(s.frequency,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,s.end),t+s.duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(s.gain,t+.035);g.gain.exponentialRampToValueAtTime(.0001,t+s.duration);o.connect(g);g.connect(master);spellVoices.add(o);o.onended=()=>{spellVoices.delete(o);o.disconnect();g.disconnect();};o.start(t);o.stop(t+s.duration+.015);}});}
  return {toggle,note,spells,stopSpells,region(r){if(r!==region){region=r;setMix();}},mix(c,r){if(c!==combat||r!==ritual){combat=c;ritual=r;setMix();}}};
}

if(typeof module!=='undefined'&&module.exports)module.exports={ritualVoiceSpec,regionalScoreSample,battleScoreSample};
