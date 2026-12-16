/* Original offline presentation adapter; does not own or modify gameplay state. */
function weatherLight(minute,weather){
 const base=worldLightForMinute(minute);
 if(!['mist','overcast'].includes(weather)||!base.fog)return {...base,densityScale:1};
 const mist=weather==='mist',t=mist?.48:.30;
 return {...base,key:base.key+':'+weather,densityScale:mist?2.8:1.45,
  ambient:base.ambient.map(v=>v*(mist?.86:.76)),
  fog:base.fog.map((v,i)=>v*(1-t)+[.32,.39,.40][i]*t),
  sky:base.sky.map(row=>row.map((v,i)=>v*(1-t)+[82,99,102][i]*t))};
}
function outdoorSky(light){const sky=light.sky||[[24,38,60],[78,104,122],[46,66,68]],rgb=c=>'rgb('+c.map(x=>Math.round(Math.max(0,Math.min(255,x)))).join(',')+')',rgba=(c,a)=>'rgba('+c.map(x=>Math.round(Math.max(0,Math.min(255,x)))).join(',')+','+a+')',orb=light.orb,day=light.day||0,twi=light.twilight||0;const glow=orb?`radial-gradient(circle at ${(orb.x*100).toFixed(1)}% ${(orb.y*100).toFixed(1)}%, ${rgba(orb.color,.92)} 0%, ${rgba(orb.color,.38)} 4.5%, ${rgba(orb.color,.12)} 13%, transparent 28%), `:'';const cloudTint=twi>.25?'rgba(225,168,148,.24)':day>.35?'rgba(232,240,246,.32)':'rgba(138,162,188,.20)';const cloudShadow=day>.35?'rgba(120,148,172,.18)':'rgba(34,48,72,.26)';return glow+`radial-gradient(ellipse 38% 9% at 22% 20%, ${cloudTint} 0%, transparent 100%),radial-gradient(ellipse 46% 11% at 74% 28%, ${cloudTint} 0%, transparent 100%),radial-gradient(ellipse 32% 8% at 48% 36%, ${cloudShadow} 0%, transparent 100%),radial-gradient(ellipse 55% 14% at 15% 42%, ${cloudShadow} 0%, transparent 100%),linear-gradient(180deg,${rgb(sky[0].map(v=>v*.88))} 0%,${rgb(sky[1].map(v=>v*.94))} 58%,${rgb(sky[2])} 100%)`;}
function worldLightForMinute(minute){
  if(!Number.isFinite(minute))return {key:'local',day:0,twilight:0,ambient:[1,1,1],fog:null,sky:null,orb:null};
  const q=((Math.floor(minute/5)*5)%1440+1440)%1440;
  const angle=(q-360)/1440*Math.PI*2,altitude=Math.sin(angle),day=Math.max(0,altitude),twilight=Math.max(0,1-Math.abs(altitude)*6)*.8;
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),ambient=mix(mix([.73,.80,.94],[1.10,.91,.83],twilight),[1.24,1.19,1.10],day);
  const fog=mix(mix([.10,.15,.22],[.37,.24,.22],twilight),[.37,.46,.53],day);
  const sky=[mix(mix([13,21,39],[68,40,58],twilight),[83,132,179],day),mix(mix([49,64,77],[178,108,73],twilight),[155,186,204],day),mix(mix([22,35,34],[80,68,58],twilight),[78,103,108],day)];
  const sun=altitude>=0,arc=sun?angle:angle+Math.PI;
  return {key:String(q),day,twilight,ambient,fog,sky,orb:{x:.5-.32*Math.cos(arc),y:.32-.22*Math.abs(altitude),color:sun?[255,222,168]:[214,219,228]}};
}
// R75: Graveyard-inspired cold moonlight, retaining the clock, weather and stage identity.
function graveyardLight(base,kind){
 if(kind!=='woodland'&&kind!=='ritual')return base;
 const woodland=kind==='woodland',day=woodland?Math.max(0,Math.min(1,base.day||0)):0;
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),cool=woodland?[.64,.70,.78]:[.72,.77,.83];
 const ambient=base.ambient.map((v,i)=>Math.max(.46,Math.min(1.05,v*cool[i]+day*.10)));
 const fog=mix(base.fog||[.10,.14,.18],woodland?[.075,.095,.12]:[.055,.065,.08],woodland?.52:.40);
 const sky=woodland&&base.sky?base.sky.map(row=>mix(row,[20+day*34,25+day*35,32+day*40],.48)):base.sky;
 return {...base,key:base.key+':graveyard-'+kind,ambient,fog,sky,densityScale:Math.min(3.5,(base.densityScale||1)*(woodland?1.22:1.18))};
}
// R3: separate green moon profile; the other ritual stages retain their original identities.
function greenMoonLight(base){return {...base,key:base.key+':green-moon',ambient:base.ambient.map((v,i)=>Math.max(.38,Math.min(1.10,v*[.76,1.18,.72][i]))),fog:[.028,.076,.043],sky:[[5,13,9],[19,46,26],[9,21,15]],orb:{x:.70,y:.20,color:[151,237,119]},densityScale:Math.min(3.5,(base.densityScale||1)*1.12)};}
function legacyGreenMoonSky(){return 'radial-gradient(circle at 72% 27%, rgba(14,45,13,.45) 0%, transparent 2.0%),radial-gradient(circle at 70.8% 24.5%, rgba(20,71,18,.55) 0%, transparent 1.8%),radial-gradient(circle at 73.9% 28.7%, rgba(21,65,16,.45) 0%, transparent 2.4%),radial-gradient(circle at 72% 26%, #b0e995 0%, #78bf55 6.3%, rgba(76,162,54,.48) 6.6%, rgba(36,91,39,.22) 13%, transparent 24%),radial-gradient(ellipse 46% 6% at 67% 30%,#172e21 0%,transparent 100%),radial-gradient(ellipse 28% 8% at 33% 17%,#162e22 0%,transparent 100%),linear-gradient(180deg,#030906 0%,#0d2318 60%,#10241b 100%)';}
// R4: procedural lunar texture, cached once. The SVG is a sky material, not a gameplay mockup.
let r4MoonBackground;
function greenMoonSky(){if(r4MoonBackground)return r4MoonBackground;const moon=`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><defs><radialGradient id="m" cx="38%" cy="35%" r="70%"><stop stop-color="#c9eaa5"/><stop offset=".7" stop-color="#77a65d"/><stop offset="1" stop-color="#294e2e"/></radialGradient><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".019" numOctaves="5" seed="27"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".58"/></feComponentTransfer></filter><clipPath id="c"><circle cx="160" cy="160" r="152"/></clipPath></defs><g clip-path="url(#c)"><circle cx="160" cy="160" r="152" fill="url(#m)"/><rect width="320" height="320" filter="url(#n)" opacity=".58" style="mix-blend-mode:multiply"/><g fill="#233e28" opacity=".29">${Array.from({length:32},(_,i)=>{const a=i*2.399963,r=132*Math.sqrt((i+.5)/32);return `<ellipse cx="${160+Math.cos(a)*r}" cy="${160+Math.sin(a)*r}" rx="${6+(i*13%31)}" ry="${4+(i*7%21)}" transform="rotate(${i*43} 160 160)"/>`}).join('')}</g><g fill="none" stroke="#d0e9ad" opacity=".21">${Array.from({length:19},(_,i)=>{const a=i*2.399963,r=130*Math.sqrt((i+.5)/19);return `<circle cx="${160+Math.cos(a)*r}" cy="${160+Math.sin(a)*r}" r="${4+i*7%16}" stroke-width="1.2"/>`}).join('')}</g></g></svg>`;return r4MoonBackground=`url("data:image/svg+xml,${encodeURIComponent(moon)}"),radial-gradient(ellipse at 78% 25%,#294f29 0%,#0c2317 21%,transparent 46%),linear-gradient(180deg,#030805,#102419 80%,#101a13)`;}
function greenMoonEnabled(stage){return stage===0&&globalThis.SKELL_CANDIDATES?.qualification?.r3GreenMoon===true;}
function moonArenaProps(stage){return greenMoonEnabled(stage)?[{id:'gothic_weathered_angel_statue',x:1.35,z:-1.15,scale:.88,rotation:.27},{id:'gothic_weathered_angel_statue',x:10.9,z:-1.40,scale:.69,rotation:-.32},{id:'gothic_castle_belltower_spire',x:-2,z:-14,scale:.47},{id:'gothic_castle_belltower_spire',x:4.8,z:-18,scale:.57},{id:'gothic_castle_belltower_spire',x:17,z:-17,scale:.50}]:[];}
// Adapted from Spellbreak's src/shared/classes/spring.ts (pinned provenance in third_party).
// Battle-only vector spring; exploration retains collision-aware non-overshooting smoothing.
function ritualCameraSpring(position,velocity,target,dt){
  if(!Number.isFinite(dt)||dt<=0)return position;
  const bounded=Math.min(dt,.1),steps=Math.max(1,Math.ceil(bounded/(1/40))),scaledDt=(bounded/steps*4)/8;
  for(let j=0;j<steps*8;j++)for(let k=0;k<3;k++){
    const force=target[k]-position[k],acceleration=force*50/5-velocity[k]*6.4;
    velocity[k]+=acceleration*scaledDt;position[k]+=velocity[k]*scaledDt;
  }
  return position;
}
// R47: bounded, deterministic presentation tracks, independent of simulation.
function majesticRitualEnvelope(q){
 q=Math.max(0,Math.min(1,Number.isFinite(q)?q:0));const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 return {seal:smooth(q/.18)*(1-smooth((q-.70)/.25)),crown:smooth((q-.23)/.16)*(1-smooth((q-.60)/.16)),afterglow:smooth((q-.72)/.10)*(1-smooth((q-.86)/.14))};
}
function cinematicEnvelope(q){q=Math.max(0,Math.min(1,q));const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};return {invoke:smooth(q/.20)*(1-smooth((q-.23)/.21)),reveal:smooth((q-.12)/.18)*(1-smooth((q-.68)/.18)),flight:smooth((q-.48)/.28),impact:Math.exp(-Math.pow((q-.79)/.095,2)),tail:smooth((q-.74)/.08)*(1-smooth((q-.85)/.15))};}
function spellCameraProfile(id){const profiles={
'grave-host':[.2,.9,1.4,.1],'ossuary':[.2,.9,1.4,.1],'sun-crown':[.4,.5,1.15,.7],
'void-serpent':[2.05,.65,1.25,.2],'storm-phoenix':[1.5,.75,1.4,.8],
'iron-colossus':[.55,1.55,1.25,.85],'mirror-wraith':[1.85,1.0,1.5,.3],
'choir-of-echoes':[.05,.35,.75,.65]};return profiles[id]||[.8,.65,.9,.25];}
// R56: directed shots derived from the real caster and recipient positions. No simulation changes.
function duelCameraPlan(src,dst,q,artId,aspect=1.6,elite=false){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
 q=clamp(Number.isFinite(q)?q:0,0,1);aspect=clamp(Number.isFinite(aspect)?aspect:1.6,.45,3);
 const dx=dst[0]-src[0],dz=dst[1]-src[1],l=Math.hypot(dx,dz),ux=l>.001?dx/l:0,uz=l>.001?dz/l:1;
 // Camera stays on one side of the action axis, with room for the subject and its animation.
 const side=(src[0]+dst[0])*.5>6?-1:1,rx=-uz*side,rz=ux*side;
 const profile=spellCameraProfile(artId),signature=['grave-host','ossuary','sun-crown','void-serpent','storm-phoenix','iron-colossus','mirror-wraith','choir-of-echoes'].includes(artId);
 const portrait=aspect<1.2,room=portrait?1.30:1,mid=[(src[0]+dst[0])*.5,(src[1]+dst[1])*.5];
 function shot(name,p,y,sideDist,along,height,drift=0){
  const eye=[clamp(p[0]+(rx*sideDist+ux*along)*room,-1.8,13.8),height,clamp(p[1]+(rz*sideDist+uz*along)*room,-.55,11.9)];
  return {name,eye,target:[p[0]+rx*drift,y,p[1]+rz*drift]};
 }
 if(q<.26){const k=ease(q/.26);return shot('invocation',src,elite?1.28:1.12,2.55-.32*k,2.12,1.82-.14*k,.14);}
 if(q<.69){const k=ease((q-.26)/.43);return signature?shot('summon-reveal',mid,2.02+profile[3]*.52,6.25+profile[0]*.30-.48*k,-1.45+profile[2]*.22,2.28+profile[1]*.24,.06):shot('spell-flight',mid,.95,Math.max(4.8,l*.80),-1.25+k*1.0,2.85);}
 if(q<.93){const k=ease((q-.69)/.24);const shk=(typeof matchMedia!=='function'||!matchMedia('(prefers-reduced-motion: reduce)').matches)&&q>.74&&q<.88?Math.sin(q*190)*.09*(1-(q-.74)/.14):0;return shot('impact',dst,(elite?1.65:1.12)+shk,3.15+.52*k,-2.55,(elite?2.65:2.10)+shk,.06);}
 return {name:'formation-return',eye:null,target:null};
}
// R57 visual-only choreography, bounded around the existing camera focus.
function summonPose(id,q,src,dst,eye=null){
 const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);};
 q=clamp(Number.isFinite(q)?q:0);const u=ease((q-.26)/.43),arc=Math.sin(Math.PI*u),dx=dst[0]-src[0],dz=dst[2]-src[2],yaw=Math.atan2(dx,dz),mid=[(src[0]+dst[0])/2,(src[2]+dst[2])/2];
 const profile={"storm-phoenix":[.38,.44,.19,.98],"void-serpent":[.27,.10,.28,1.08],"iron-colossus":[.11,.02,.06,1.15],"sun-crown":[0,.29,.45,1.08],"mirror-wraith":[.23,.24,.42,1.12],"grave-host":[.14,.025,.03,1.14],"choir-of-echoes":[.035,.15,.07,1.12],"ossuary":[.14,.025,.03,1.14]}[id]||[0,0,0,1];
 const [travel,lift,turn,scale]=profile,face=eye?Math.atan2(eye[0]-mid[0],eye[2]-mid[1]):yaw,angleDelta=Math.atan2(Math.sin(face-yaw),Math.cos(face-yaw)),facing=yaw+angleDelta*Math.sin(Math.PI*u)*.86;return {x:mid[0]+Math.sin(yaw)*travel*(2*u-1),z:mid[1]+Math.cos(yaw)*travel*(2*u-1),y:lift*arc,angle:facing+turn*Math.sin(Math.PI*2*u),scale:scale*(.90+.10*ease((q-.26)/.12)),time:Math.min(2.2,q*2.2)};
}
function arenaTheme(stage){const themes=[
 {name:'First Echo',accent:[93,155,166],floor:[75,77,67],banner:[139,104,61]},
 {name:'Lantern Trial',accent:[217,140,72],floor:[82,66,53],banner:[175,100,43]},
 {name:'Ossuary Gate',accent:[103,187,132],floor:[52,75,65],banner:[70,131,100]},
 {name:'Archive of Echoes',accent:[118,155,224],floor:[61,65,85],banner:[90,110,169]},
 {name:'Bell Below',accent:[191,107,172],floor:[76,58,78],banner:[136,67,129]},
 {name:'Nameless Reliquary',accent:[202,180,114],floor:[79,74,55],banner:[168,139,70]}];return themes[Number.isInteger(stage)&&stage>=0&&stage<6?stage:0];}
function arenaArchitecture(stage){return ['cloister','forge','ossuary','archive','belfry','reliquary'][Number.isInteger(stage)&&stage>=0&&stage<6?stage:0];}
function ritualDaisKey(stage){return ({cloister:'ritual_dais_graveyard',forge:'ritual_dais_lantern',ossuary:'ritual_dais_ossuary',archive:'ritual_dais_archive'})[arenaArchitecture(stage)]||'ritual_dais_floor';}
function bossAwakening(phase,elapsed){const t=Math.max(0,Math.min(2.2,Number.isFinite(elapsed)?elapsed:2.2)),p=Math.max(1,Math.min(3,phase||1)),u=t/2.2,k=u*u*(3-2*u);return {active:p>1&&elapsed>=0&&t<2.2,time:t,scale:bossPresentation(p-1).scale+(bossPresentation(p).scale-bossPresentation(p-1).scale)*k,energy:p>1?Math.sin(Math.PI*u)**2:0};}
// A presentation transition follows authoritative snapshots; reopening a room never replays it.
function bossPhaseOf(r){return r?.enemy?.role==='boss'&&Number.isInteger(r.bossPhase)?Math.max(1,Math.min(3,r.bossPhase)):1;}
function nextBossTransition(previous,ritual,now,spellTime){
 const phase=bossPhaseOf(ritual),room=ritual?.id??null;
 if(!ritual||room===null||!previous||previous.room!==room||phase<previous.phase)return {room,phase,from:phase,start:-Infinity};
 if(phase===previous.phase)return previous;
 const beats=(ritual.events||[]).filter(e=>!['pass','reinforcement','support'].includes(e.type)).length;
 return {room,phase,from:previous.phase,start:now+beats*spellTime};
}
function bossFrame(transition,now,reduced=false){
 const phase=transition?.phase||1,from=transition?.from||phase,elapsed=now-(transition?.start??-Infinity),pending=elapsed<0;
 const visiblePhase=pending?from:phase,active=!reduced&&!pending&&from<phase&&elapsed<2.2;
 const u=active?Math.max(0,elapsed/2.2):1,k=u*u*(3-2*u);
 const scale=active?bossPresentation(from).scale+(bossPresentation(phase).scale-bossPresentation(from).scale)*k:bossPresentation(visiblePhase).scale;
 return {phase:visiblePhase,active,morph:active&&from===1&&phase>=2,time:active?elapsed:2.2,scale,energy:active?Math.sin(Math.PI*u)**2:0};
}
function bossPresentation(phase){const p=Math.max(1,Math.min(3,Number.isInteger(phase)?phase:1));return {scale:1.8+.14*(p-1),radius:.72+.18*(p-1),energy:.24+.22*(p-1)};}
// Deterministic wayfinding surface: connect the real collision grid's passage to every landmark.
function woodlandPaths(s){
 const {width:w,height:h,tiles,sites}=s;const paths=new Set();
 const entry=sites.find(n=>n.role==='district-passage');if(!entry||!tiles[entry.z*w+entry.x])return paths;
 const root=entry.z*w+entry.x,queue=[root],parent=new Map([[root,-1]]);
 for(let i=0;i<queue.length;i++){const k=queue[i],x=k%w,z=Math.floor(k/w);for(const [dx,dz] of [[0,-1],[-1,0],[1,0],[0,1]]){const xx=x+dx,zz=z+dz,n=zz*w+xx;if(xx<0||xx>=w||zz<0||zz>=h||!tiles[n]||parent.has(n))continue;parent.set(n,k);queue.push(n);}}
 for(const site of sites){let k=site.z*w+site.x;if(!parent.has(k))continue;while(k!==-1&&!paths.has(k)){paths.add(k);k=parent.get(k);}}
 return paths;
}
function districtPatrol(s,t){const paths={hall:[[[2,10],[2,12],[6,12],[6,10]],[[15,10],[15,12],[12,12],[12,10]]],archive:[[[2,5],[2,7],[6,7],[6,5]],[[14,5],[14,7],[10,7],[10,5]]],crypt:[],cathedral:[[[6,8],[6,12],[8,12],[8,8]],[[15,14],[15,18],[17,18],[17,14]]],woodland:[[[12,14],[12,17],[14,17],[14,14]],[[23,23],[23,25],[25,25],[25,23]]],garden:[[[3,14],[3,17],[6,17],[6,14]],[[21,3],[21,7],[23,7],[23,3]]]};return (paths[s.district]||[]).flatMap((route,i)=>{const safe=(x,z)=>[-.20,.20].every(a=>[-.20,.20].every(b=>{const X=Math.round(x+a),Z=Math.round(z+b);return X>=0&&Z>=0&&X<s.width&&Z<s.height&&s.tiles[Z*s.width+X]&&!s.sites.some(n=>Math.hypot(n.x-x,n.z-z)<1.05);}));for(let j=0;j<route.length;j++){const a=route[j],b=route[(j+1)%route.length];for(let k=0;k<=16;k++)if(!safe(a[0]+(b[0]-a[0])*k/16,a[1]+(b[1]-a[1])*k/16))return [];}const lengths=route.map((a,j)=>Math.hypot(a[0]-route[(j+1)%route.length][0],a[1]-route[(j+1)%route.length][1])),total=lengths.reduce((a,b)=>a+b,0);let d=((t*.57+i*4)%total+total)%total,j=0;while(d>=lengths[j]&&j<lengths.length-1)d-=lengths[j++];const a=route[j],b=route[(j+1)%route.length],f=d/lengths[j];return [{id:'scholar-'+i,x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,heading:Math.atan2(b[0]-a[0],b[1]-a[1]),robe:i?'crimson':'ash'}];});}
function createWorld3D(canvas, assets, art={},forceSoftware=false) {
  const gl=forceSoftware?null:canvas.getContext('webgl',{antialias:true,alpha:true});
  const soft=gl?null:canvas.getContext('2d',{alpha:false});if(!gl&&!soft)throw Error('No render context');
  // Private supplied matte artwork is optional. It is a distant 2D vista, not a mesh.
  let vista=null;let remoteActors=new Map();const vistaImage=art.skybox_vista?new Image():null;
  if(vistaImage){vistaImage.onload=()=>{vista=vistaImage;rasterBackground=null;staticProjection=null;canvas.dataset.vista='private-matte';if(gl){canvas.style.backgroundImage=`url("${art.skybox_vista}")`;canvas.style.backgroundSize='cover';canvas.style.backgroundPosition='center 38%';}};vistaImage.src=art.skybox_vista;}
  const vert=`attribute vec3 pos;attribute vec3 color;uniform mat4 vp;varying vec3 c;varying vec3 p;void main(){p=pos;c=color;gl_Position=vp*vec4(pos,1.);}`;
  const frag=`precision ${gl&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump'} float;varying vec3 c;varying vec3 p;uniform vec3 eye;uniform vec3 fog;uniform vec3 ambient;uniform float density;uniform sampler2D materialAtlas;uniform float materialMode;uniform sampler2D uShadow;uniform mat4 uLightVP;uniform float uShadowOn;uniform vec3 uCuePos,uCueColor;uniform float uCueStrength;
float visibility(vec3 p){if(uShadowOn<.5)return 1.;vec3 s=(uLightVP*vec4(p,1.)).xyz*.5+.5;if(s.x<=.002||s.y<=.002||s.x>=.998||s.y>=.998||s.z<=0.||s.z>=1.)return 1.;float a=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)a+=step(s.z-.0035,texture2D(uShadow,s.xy+vec2(float(x),float(y))/1024.).r);return .48+.52*a/9.;}
vec3 tile(float index,vec2 uv){vec2 cell=vec2(mod(index,2.),floor(index*.5));return texture2D(materialAtlas,(cell*64.+vec2(1.)+fract(uv)*62.)/128.).rgb;}
float h21(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453123);}
float vnoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
void main(){float d=length(p-eye);float f=1.-exp(-d*d*density);float grain=vnoise(p.xz*16.+p.y*4.);float broad=vnoise(p.xz*2.6+p.y*1.2);float micro=vnoise(p.xz*38.)*.5+.5;float wet=step(abs(p.y),.09)*smoothstep(.35,.92,broad);vec3 vdir=normalize(eye-p);vec3 ldir=normalize(vec3(-.38,.84,.52));float spec=pow(max(0.,dot(reflect(-ldir,vec3(0.,1.,0.)),vdir)),22.)*wet*.38;float portalGlow=exp(-length(p.xz-vec2(11.,2.6))*.36)*wet*.26;vec2 uv=p.xz*1.6;float path=1.-smoothstep(.1,1.4,abs(p.x-6.));vec3 weights=vec3(smoothstep(.23,.8,broad)*.5,path*.65,smoothstep(.48,.94,grain)*.23);weights/=max(1.,weights.r+weights.g+weights.b);/* Wizard404 terrainFragmentShader: four-way texture blend, adapted for atlas and normalized channels. */float backTextureAmount=1.-(weights.r+weights.g+weights.b);vec3 backgroundTextureColour=tile(0.,uv)*backTextureAmount;vec3 rTextureColour=tile(1.,uv)*weights.r;vec3 gTextureColour=tile(2.,uv)*weights.g;vec3 bTextureColour=tile(3.,uv)*weights.b;vec3 totalColour=backgroundTextureColour+rTextureColour+gTextureColour+bTextureColour;float ground=step(abs(p.y),.15)*(1.-smoothstep(.38,.72,max(c.r,max(c.g,c.b))));float lawn=step(1.5,materialMode)*(1.-step(2.5,materialMode))*step(c.r*1.18,c.g)*step(c.b*.98,c.g)*ground;vec3 surface=mix(c,c*totalColour*1.58,min(materialMode,1.)*ground*.76);surface=mix(surface,c*(.82+.22*grain+.14*broad),lawn);float isCath=step(2.5,materialMode)*(1.-step(3.5,materialMode));float textile=isCath*ground*step(c.g*1.65,c.r);surface=mix(surface,c*(.86+.14*micro+.08*broad),textile);float forest=step(3.5,materialMode)*(1.-step(4.5,materialMode))*step(abs(p.y),.025);/* Preserve the actual collision-derived tile colors; do not paint fictitious trails. */vec3 forestSurface=c*(.76+.28*grain+.18*broad);surface=mix(surface,forestSurface,forest);vec3 col=surface*mix(ambient,vec3(1.),smoothstep(.65,1.,max(c.r,max(c.g,c.b))))*(.86+grain*.10+broad*.12)+vec3(.65,.82,.96)*spec+vec3(.24,.95,.58)*portalGlow;if(isCath>.5&&ground>.5){float rosePool=exp(-dot(p.xz-vec2(11.,8.2),p.xz-vec2(11.,8.2))*.09);float sideL=exp(-dot(p.xz-vec2(7.,7.4),p.xz-vec2(7.,7.4))*.16)+exp(-dot(p.xz-vec2(15.,7.4),p.xz-vec2(15.,7.4))*.16);col+=vec3(.52,.28,.16)*rosePool*.34+vec3(.18,.34,.52)*sideL*.26;}if(materialMode>4.5){float floorMask=step(abs(p.y),.025);float puddle=smoothstep(.55,.76,vnoise(p.xz*1.5+vec2(13.,7.)))*floorMask;float pebble=.52+.48*vnoise(p.xz*22.);float rr=length(p.xz-vec2(6.,5.));float groove=smoothstep(.006,.024,abs(fract(rr*2.8)-.5));float rim=smoothstep(.06,.16,abs(fract((p.x+vnoise(p.xz*4.)*.06)*1.3)-.5));vec3 wetStone=surface*(.36+.46*pebble)*(.74+.26*rim)*(.90+.10*groove);float reflectedMoon=exp(-pow((p.x-8.8)*.7,2.))*pow(max(0.,1.-abs(p.z-4.)*.14),2.)*puddle;col=mix(col,wetStone*ambient+vec3(.13,.28,.11)*reflectedMoon+vec3(.26,.40,.23)*spec*.42,floorMask);if(floorMask<.5&&max(c.r,max(c.g,c.b))<.50)col*=.66+.26*vnoise(p.xz*8.+p.y*11.);}
col*=mix(visibility(p),1.,smoothstep(.52,.95,max(c.r,max(c.g,c.b))));vec3 lightDelta=uCuePos-p;col+=surface*uCueColor*uCueStrength/(1.+dot(lightDelta,lightDelta)*.65)*.9;float mist=1.-exp(-d*density*7.5*exp(-max(0.,p.y)*.62));col=mix(col,fog,clamp(f+mist*.28,0.,.91));col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=col*vec3(.96,1.02,1.06);gl_FragColor=vec4(col,1.);}`;
  function shader(type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const program=gl?gl.createProgram():null;if(gl){gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);}
  // Separate bounded additive pass: billboard glow, depth tested against opaque scene.
  let glowProgram=null,glowBuffer=null,glowLoc=null;
  if(gl){glowProgram=gl.createProgram();const v=shader(gl.VERTEX_SHADER,'attribute vec3 pos,color;attribute vec2 uv;uniform mat4 vp;varying vec3 c;varying vec2 f;void main(){c=color;f=uv;gl_Position=vp*vec4(pos,1.);}'),f=shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 c;varying vec2 f;void main(){float d=dot(f,f);float halo=max(0.,1.-d);halo=halo*halo*halo;gl_FragColor=vec4(c*halo,halo);}');gl.attachShader(glowProgram,v);gl.attachShader(glowProgram,f);gl.linkProgram(glowProgram);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(glowProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(glowProgram));glowBuffer=gl.createBuffer();glowLoc={p:gl.getAttribLocation(glowProgram,'pos'),c:gl.getAttribLocation(glowProgram,'color'),uv:gl.getAttribLocation(glowProgram,'uv'),vp:gl.getUniformLocation(glowProgram,'vp')};}
  const pos=gl?gl.getAttribLocation(program,'pos'):0,col=gl?gl.getAttribLocation(program,'color'):0,vp=gl?gl.getUniformLocation(program,'vp'):null,eyeU=gl?gl.getUniformLocation(program,'eye'):null,fogU=gl?gl.getUniformLocation(program,'fog'):null,densityU=gl?gl.getUniformLocation(program,'density'):null,ambientU=gl?gl.getUniformLocation(program,'ambient'):null;
  const materialU=gl?gl.getUniformLocation(program,'materialMode'):null;const materialTexture=gl?gl.createTexture():null;
  if(gl){const pixels=new Uint8Array(128*128*4);const noise=(x,y,seed)=>{let h=Math.imul(x+seed,374761393)^Math.imul(y+seed,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))&255)/255;};for(let y=0;y<128;y++)for(let x=0;x<128;x++){const type=(x>>6)+2*(y>>6),u=x&63,v=y&63,grain=noise(u,v,type*37),broad=noise(u>>3,v>>3,type*13),mortar=type===0&&(u%32<2||v%16<2),crack=type===1&&Math.abs(u-(v*.67+8+Math.sin(v*.2)*3))<1.1;const lum=mortar?.32:crack?.27:.59+grain*.22+broad*.15;const tone=[[.96,.95,.88],[.83,.88,.76],[1,.91,.77],[.76,.86,.8]][type],i=(y*128+x)*4;for(let j=0;j<3;j++)pixels[i+j]=Math.round(255*lum*tone[j]);pixels[i+3]=255;}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,materialTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.uniform1i(gl.getUniformLocation(program,'materialAtlas'),0);}
  let companion=null;let assetRenderer=null;try{if(gl&&typeof SkellAssetRenderer!=='undefined'&&globalThis.SKELL_CANDIDATES)assetRenderer=SkellAssetRenderer.create(gl,globalThis.SKELL_CANDIDATES);}catch(e){canvas.dataset.assetError=e.message;}
  const buffers=gl?[gl.createBuffer(),gl.createBuffer()]:[];let lighting=worldLightForMinute(null),sceneLamps=[],staticChunks=[],ritualCloseWall=[],staticMesh=[],staticCount=0,staticProjection=null,chapter=-1,view='overview',state=null,display=null,focus=null,raf=0,last=0,lost=false,styleIndex=0,r14Lighting=false,actionStart=-10,actionKind=0,waltzStart=-10,bossTransition=null;
  const lightDirection=[-.3905667,.8299542,.537029];const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)};
  const rgb=(r,g,b)=>[r/255,g/255,b/255],stone=rgb(78,85,83),trim=rgb(112,116,105),dark=rgb(25,31,32),green=rgb(104,245,157),gold=rgb(246,185,87),red=rgb(219,74,74),bone=rgb(205,201,181);
  function tri(out,a,b,c,colour,glow=false){const normal=unit(cross(sub(b,a),sub(c,a))),light=glow?1.0:.46+.54*Math.max(0,dot(normal,lightDirection));let t=colour.map((v,i)=>Math.min(1,v*light+(!glow&&i===2?.016:0)));
    if(!glow&&sceneLamps.length){let x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;for(const lamp of sceneLamps){let dx=lamp[0]-x,dy=lamp[1]-y,dz=lamp[2]-z,d=dx*dx+dy*dy+dz*dz;if(d<8){let k=.33*(1-d/8)**2*(.38+.62*Math.max(0,dot(normal,unit([dx,dy,dz]))));t=t.map((v,i)=>Math.min(1,v+k*lamp[3][i]*(r14Lighting?.20+.80*colour[i]:1)));}}}
    out.push(...a,...t,...b,...t,...c,...t);}
  function box(out,x,y,z,w,h,d,c,glow=false){const v=[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]].map(p=>[x+p[0]*w/2,y+p[1]*h/2,z+p[2]*d/2]);for(const [a,b,c1,d1] of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]){tri(out,v[a],v[b],v[c1],c,glow);tri(out,v[a],v[c1],v[d1],c,glow)}}
  function cone(out,x,y,z,r1,r2,h,c,n=8,glow=false){for(let i=0;i<n;i++){let a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;let p=[x+r1*Math.cos(a),y,z+r1*Math.sin(a)],q=[x+r1*Math.cos(b),y,z+r1*Math.sin(b)],u=[x+r2*Math.cos(a),y+h,z+r2*Math.sin(a)],v=[x+r2*Math.cos(b),y+h,z+r2*Math.sin(b)];tri(out,p,u,v,c,glow);tri(out,p,v,q,c,glow);tri(out,[x,y+h,z],v,u,c,glow);}}
  function crystal(out,x,y,z,r,h,c){const top=[x,y+h,z],bottom=[x,y,z];for(let i=0;i<6;i++){let a=i*Math.PI/3,b=(i+1)*Math.PI/3,p=[x+r*Math.cos(a),y+h*.35,z+r*Math.sin(a)],q=[x+r*Math.cos(b),y+h*.35,z+r*Math.sin(b)];tri(out,p,top,q,c,true);tri(out,p,q,bottom,c,true);}}
  function model(out,name,x,y,z,scale,c,angle=0){const m=assets[name],sn=Math.sin(angle),cs=Math.cos(angle);const v=m.v.map(([a,b,d])=>[x+(a*cs+d*sn)*scale,y+b*scale,z+(-a*sn+d*cs)*scale]);for(let f of m.f)tri(out,v[f[0]],v[f[1]],v[f[2]],c);}
  function ring(out,x,z,r,c){const y=sceneLamps.length?.095:.035;for(let i=0;i<32;i++){let a=i*Math.PI/16,b=(i+1)*Math.PI/16;let p=[x+r*Math.cos(a),y,z+r*Math.sin(a)],q=[x+r*Math.cos(b),y,z+r*Math.sin(b)],u=[x+(r-.035)*Math.cos(a),y,z+(r-.035)*Math.sin(a)],v=[x+(r-.035)*Math.cos(b),y,z+(r-.035)*Math.sin(b)];tri(out,p,q,v,c,true);tri(out,p,v,u,c,true)}}
  function lantern(out,x,z){box(out,x,.27,z,.08,.54,.08,trim);box(out,x,.57,z,.16,.1,.16,gold,true);box(out,x,.66,z,.20,.06,.20,dark);}
  // Deterministic visual detail, independent of authoritative walkability.
  function hash(x,z,s=0){let n=Math.sin(x*127.1+z*311.7+s*74.7)*43758.5453123;return n-Math.floor(n);}
  function limb(out,a,b,r1,r2,c,n=6){const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u);let at=(p,r,i)=>p.map((x,j)=>x+r*(u[j]*Math.cos(i*2*Math.PI/n)+v[j]*Math.sin(i*2*Math.PI/n)));for(let i=0;i<n;i++){let p=at(a,r1,i),q=at(a,r1,i+1),r=at(b,r2,i),s=at(b,r2,i+1);tri(out,p,q,s,c);tri(out,p,s,r,c);tri(out,a,q,p,c);tri(out,b,r,s,c);}}
  function rock(out,x,y,z,rx,ry,rz,c,seed=0){const n=7,low=[],high=[];for(let i=0;i<n;i++){let a=i*Math.PI*2/n,k=.78+.27*hash(i,seed,9);low.push([x+Math.cos(a)*rx*k,y,z+Math.sin(a)*rz*k]);high.push([x+Math.cos(a)*rx*k*.65,y+ry*(.65+.3*hash(i,seed,4)),z+Math.sin(a)*rz*k*.65]);}let top=[x+rx*.12,y+ry,z-rz*.11];for(let i=0;i<n;i++){let j=(i+1)%n;tri(out,low[i],high[i],high[j],c);tri(out,low[i],high[j],low[j],c);tri(out,high[i],top,high[j],c);}}
  function tree(out,x,z,seed){let h=2.15+hash(x,z,seed)*.80,lean=(hash(x,z,3)-.5)*.3,top=[x+lean,h,z+.13];let bark=rgb(76,61,50);limb(out,[x,0,z],[x+lean*.35,h*.56,z],.115,.073,bark,7);limb(out,[x+lean*.35,h*.56,z],top,.073,.019,bark,7);let autumn=hash(x,z,7)<.40;for(let i=0;i<3;i++){let a=i*2.399+seed,reach=.22+hash(x,i,seed)*.19,p=[x+Math.cos(a)*reach,h*(.72+i*.095),z+Math.sin(a)*reach];limb(out,[x+lean*.35,h*(.38+i*.12),z],p,.046,.013,bark,5);let c=autumn?rgb(115+i*9,45+i*3,49+i*3):rgb(47+i*5,83+i*5,70+i*3);rock(out,p[0],p[1]-.18,p[2],.34,.52,.34,c,i+seed);}}
  // Original gothic skyline and woodland dressing; exclusively outside collision boundaries.
  function cathedral(out,x,z,width=5,height=6){
    const ash=rgb(65,68,76),edge=rgb(98,101,108),black=rgb(14,23,27),moss=rgb(47,66,58);
    const pier=.58,span=width/2-.35,base=height*.57;
    for(let side of [-1,1]){let xx=x+side*span;
      box(out,xx,base/2,z,pier,base,1.25,ash);box(out,xx,.18,z,pier+.24,.36,1.48,edge);
      for(let k=1;k<8;k++)box(out,xx,k*base/8,z,pier+.07,.05,1.30,edge.map(v=>v*.75));
      box(out,xx,base+.07,z,pier+.2,.14,1.45,edge);cone(out,xx,base+.14,z,.48,.06,height*.37,ash,4);
      for(let k=0;k<3;k++){let q=xx+(k-1)*.19;cone(out,q,base+.12,z+.56,.07,0,.45,edge,4);}
    }
    // Lancet arch built from individual tapered voussoirs; dark recess behind it.
    const radius=span,cy=base*.53,depth=.4;let prev=null;
    for(let i=0;i<=24;i++){let a=Math.PI*i/24,xx=x+radius*Math.cos(a),yy=cy+radius*Math.sin(a)*1.21;let p=[xx,yy,z+.64];if(prev){limb(out,prev,p,.15,.15,edge,5);limb(out,[prev[0],prev[1]+.17,z+.40],[p[0],p[1]+.17,z+.40],.12,.12,ash,5);}prev=p;}
    box(out,x,cy*.48,z-.08,width-.94,cy*.96,.20,black);for(let i=0;i<5;i++){let xx=x+(i-2)*span/2.3;box(out,xx,cy*.48,z+.1,.035,cy*.96,.04,moss);}
    for(let side of [-1,1]){let xx=x+side*(span+.83);box(out,xx,height*.20,z-.1,.9,height*.40,1.7,ash);for(let k=0;k<4;k++)box(out,xx,height*.40+.22,z-.65+k*.39,.45,.44,.24,ash);}
    // Roofless silhouette and a central broken spire above the arch.
    box(out,x,base+radius*.42,z-.35,width-.15,.27,.85,ash);for(let i=0;i<7;i++){if(i===2||i===4)continue;box(out,x+(i-3)*width/7,base+radius*.42+.32,z-.35,width/9,.65,.85,ash);}
  }
  // Segmented stone arch facing the existing passage, with bevelled joints and a keystone.
  function archMasonry(out,x,z,rise,span,base){
    for(let side of [-1,1])for(let j=0;j<5;j++){
      let y=base*(j+.5)/5,w=.24+(j===0?.10:0),c=trim.map(v=>v*(.67+.26*hash(j,side,3)));
      box(out,x+side*span,y,z,w,base/5-.012,.11,c);}
    const steps=18;for(let i=0;i<steps;i++){let a=Math.PI*(i+.035)/steps,b=Math.PI*(i+.965)/steps;
      const inner=1,outer=1.25,p=(ang,r)=>[x+span*r*Math.cos(ang),base+rise*r*Math.sin(ang),z];
      let A=p(a,inner),B=p(b,inner),C=p(b,outer),D=p(a,outer),c=trim.map(v=>v*(.65+.28*hash(i,7)));
      tri(out,A,B,C,c);tri(out,A,C,D,c);}
    box(out,x,base+rise*1.22,z+.025,.25,.28,.13,trim);
  }
  function runeBanner(out,x,z){const cloth=rgb(103,23,33),border=rgb(149,53,49),symbol=rgb(182,188,157);
    // Layered original pennant, intentionally jagged lower silhouette.
    for(let i=0;i<8;i++){let a=x-.28+i*.07,b=a+.07,y=1.02+hash(i,x,1)*.20;
      let c=cloth.map(v=>v*(.82+.22*hash(i,x,3)));tri(out,[a,2.48,z],[b,2.48,z],[b,y,z+.04],c);tri(out,[a,2.48,z],[b,y,z+.04],[a,y,z+.04],c);}
    box(out,x,2.52,z,.68,.065,.10,trim);for(let d of [-1,1]){limb(out,[x,1.50,z+.055],[x+d*.15,1.84,z+.055],.014,.014,symbol,5);limb(out,[x+d*.15,1.84,z+.055],[x,2.15,z+.055],.014,.014,symbol,5);box(out,x+d*.255,1.86,z+.03,.025,1.12,.025,border);}limb(out,[x,1.32,z+.05],[x,2.23,z+.05],.012,.012,symbol,5);
  }
  function foliage(out,x,y,z,rx,ry,rz,c,seed){const n=9,rows=[];for(let j=0;j<4;j++){let a=-Math.PI/2+(j+.5)*Math.PI/4,rr=Math.cos(a);rows.push(Array.from({length:n},(_,i)=>{let th=i*2*Math.PI/n+(j%2)*.16,k=.82+.28*hash(i,j,seed);return [x+rx*rr*Math.cos(th)*k,y+ry*Math.sin(a),z+rz*rr*Math.sin(th)*k];}));}for(let j=0;j<3;j++)for(let i=0;i<n;i++){let k=(i+1)%n,cc=c.map(v=>v*(.8+.25*hash(i,j,seed)));tri(out,rows[j][i],rows[j+1][i],rows[j+1][k],cc);tri(out,rows[j][i],rows[j+1][k],rows[j][k],cc);}for(let i=0;i<n;i++){let k=(i+1)%n;tri(out,[x,y-ry,z],rows[0][i],rows[0][k],c);tri(out,[x,y+ry,z],rows[3][k],rows[3][i],c);}}
  function bloodTree(out,x,z,seed){let h=3.3+hash(x,z,seed)*1.8,lean=(hash(x,z,3)-.5)*.65,bark=rgb(55,42,43);const trunk=[x+lean,h*.8,z];limb(out,[x,0,z],[x+lean*.4,h*.46,z],.21,.13,bark,8);limb(out,[x+lean*.4,h*.46,z],trunk,.13,.04,bark,7);for(let i=0;i<6;i++){let a=i*2.399+seed,r=.6+hash(x,i,seed)*.60,tip=[x+lean+Math.cos(a)*r,h*(.62+.055*i),z+Math.sin(a)*r];limb(out,[x+lean*.4,h*(.35+.055*i),z],tip,.085,.018,bark,6);for(let j=0;j<3;j++){let dx=(hash(i,j,seed)-.5)*.77,dz=(hash(j,i,seed+1)-.5)*.77;foliage(out,tip[0]+dx,tip[1]-.02,tip[2]+dz,.50,.41,.49,rgb(108+Math.floor(hash(i,j)*43),32+4*j,46+5*j),i+j+seed);}}}
  function shadow(out,x,z,r){const c=rgb(28,34,32);for(let i=0;i<20;i++){const a=i*Math.PI/10,b=(i+1)*Math.PI/10;tri(out,[x,.012,z],[x+Math.cos(a)*r,.012,z+Math.sin(a)*r*.70],[x+Math.cos(b)*r,.012,z+Math.sin(b)*r*.70],c,true);}}
  function terrain(out,x,z,ch,open){const base=ch===0?(open?rgb(79,87,68):rgb(47,63,49)):ch===1?rgb(83,92,96):rgb(101,85,68);if(ch===0){let v=[];for(let j=0;j<3;j++)for(let i=0;i<3;i++){let xx=x-.5+i*.5,zz=z-.5+j*.5;v.push([xx,-.04+(hash(xx,zz,3)-.5)*.045,zz]);}for(let j=0;j<2;j++)for(let i=0;i<2;i++){let k=j*3+i,c=base.map(a=>a*(.87+.22*hash(x*2+i,z*2+j,5)));tri(out,v[k],v[k+3],v[k+1],c);tri(out,v[k+1],v[k+3],v[k+4],c.map(a=>a*.96));}if(open&&hash(x,z,19)<.50){for(let j=0;j<2;j++){let xx=x+(hash(x,z,j+8)-.5)*.7,zz=z+(hash(x,z,j+14)-.5)*.7;rock(out,xx,-.015,zz,.06+.06*hash(xx,zz),.045,.07,open?stone:rgb(54,77,53),j);}}}else{let c=base.map(a=>a*(.76+.28*hash(x,z,2)));for(let j=0;j<2;j++)for(let i=0;i<2;i++){let xx=x+(i-.5)*.5,zz=z+(j-.5)*.5;box(out,xx,-.035,zz,.487,.07,.487,c.map(a=>a*(.88+.2*hash(xx,zz,13))));}}}
  // The expedition uses the same renderer with a separately authored, larger layout.
  // Networked causeway: authored presentation aligned with the server collision grid.
  function wildernessScene(out,s){
    const earth=rgb(50,62,48),moss=rgb(45,75,53),stone=rgb(91,104,92);
    sceneLamps=[s.spawn,...s.markers,s.bossHome].map(([x,z])=>[x,1.25,z,green]);
    for(let z=0;z<s.height;z++)for(let x=0;x<s.width;x++){
      const open=s.tiles[z*s.width+x],road=Math.abs(z-16)<=1||[10,22,34].some(v=>Math.abs(x-v)<=1);
      terrain(out,x,z,0,!!open);
      if(!open){if(hash(x,z,9)>.26)tree(out,x,z,x+z);else rock(out,x,0,z,.42,.7,.42,stone,x+z);}
      else if(road){const c=earth.map(v=>v*(.8+.35*hash(x,z,8)));box(out,x,-.025,z,.99,.05,.99,c);}
      else if(hash(x,z,12)>.68){for(let i=0;i<3;i++){let xx=x+(hash(x,z,i)-.5)*.7,zz=z+(hash(z,x,i+4)-.5)*.7;tri(out,[xx-.06,0,zz],[xx+.05,0,zz],[xx,.12+hash(x,z,i+3)*.16,zz+.05],moss);}}
    }
    for(const [i,[x,z]] of [s.spawn,...s.markers,s.bossHome].entries()){
      for(let r of [.42,.69])ring(out,x,z,r,i===4?gold:green);
      if(i>0&&i<4)model(out,'Shrine',x,0,z,.0045,stone);
      for(const side of [-1,1])lantern(out,x+side*.65,z-.55);
    }
    for(let x=2;x<s.width;x+=5){cathedral(out,x,-3.2,3.8,4.8+hash(x,4)*2);bloodTree(out,x,-1.2,x);}
    for(let z=2;z<s.height;z+=3){tree(out,-1.5,z,z);tree(out,s.width+.5,z,z+11);}
  }
  function causewayScene(out,s){
    const shale=rgb(69,86,83),moss=rgb(44,72,58),edge=rgb(95,101,91);
    sceneLamps=[s.spawn,...s.markers,s.bossHome].map(([x,z])=>[x,1.25,z,green]);
    for(let z=0;z<s.height;z++)for(let x=0;x<s.width;x++){
      const open=s.tiles[z*s.width+x],road=z===9||x===5||x===18||z===3||z===15;
      const base=(road&&open?shale:moss).map(v=>v*(.78+.32*hash(x,z,9)));
      terrain(out,x,z,0,!!open);if(open){
        if(road){for(let j=0;j<2;j++)for(let i=0;i<2;i++)box(out,x+(i-.5)*.5,-.012,z+(j-.5)*.5,.48,.024,.48,base.map(v=>v*(.8+.35*hash(x*2+i,z*2+j,3))));}
        else if(hash(x,z,22)>.72){for(let j=0;j<3;j++){let xx=x+(hash(x,z,j)-.5)*.65,zz=z+(hash(z,x,j+1)-.5)*.65;limb(out,[xx,0,zz],[xx+.05,.12+hash(x,j)*.12,zz+.04],.012,.003,rgb(55,87,65),3);}}
      }else{const ht=z===s.height-1?.20:1.05+hash(x,z,3)*.75;for(let j=0;j<3;j++)box(out,x,(j+.5)*ht/3,z,.97,ht/3-.018,.97,edge.map(v=>v*(.62+.30*hash(x,z,j))));box(out,x,ht,z,1.03,.085,1.03,shale);if(ht>.5){for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){let nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=s.width||nz>=s.height||!s.tiles[nz*s.width+nx])continue;const px=x+dx*.50,pz=z+dz*.50;for(let j=0;j<3;j++){const yy=(j+.5)*ht/3;for(let k=0;k<2;k++){let a=(k-.5)*.48+(j%2?.025:-.025),shade=edge.map(v=>v*(.62+.25*hash(x+j,z+k,dx+dz+3)));box(out,px+(dx?0:a),yy,pz+(dx?a:0),dx?.045:.44,ht/3-.036,dx?.44:.045,shade);}}for(let t of [-.33,.33])if(hash(x+t,z,4)>.62)rock(out,px+(dx?0:t),.015,pz+(dx?t:0),.095,.12,.095,moss,x+z);}}
      if(z!==s.height-1&&hash(x,z,17)>.76)rock(out,x,ht,z,.33,.42,.32,shale,z);}
    }
    for(const [i,[x,z]] of [s.spawn,...s.markers,s.bossHome].entries()){
      for(let r of [.42,.69,.96])ring(out,x,z,r,i===4?gold:green);
      if(i>0&&i<4)model(out,'Shrine',x,0,z,.0045,edge);for(let side of [-1,1]){lantern(out,x+side*.65,z-.55);}
    }
    // Archway and ruin geometry are anchored outside walkable cells, not arbitrary blockers.
    for(let z of [8,10]){model(out,'Column',11,1.0,z,.008,edge);lantern(out,11,z);}
    model(out,'Portal',11,0,9,.010,edge,Math.PI/2);
    for(let x of [1,6,12,18,24]){cathedral(out,x,-3.4,4.5,5.6+hash(x,4)*2.7);bloodTree(out,x+.6,-.9,x);}
    for(let z of [2,6,11,15]){bloodTree(out,-1.6,z,z);bloodTree(out,25.7,z,z+8);}
    for(let i=0;i<15;i++){let x=-3+i*2.1;rock(out,x,-1,-5,2.8,3.8+hash(i,9)*4.8,2.9,rgb(34,45,56),i);}
    // Sloping landscape outside the collision boundary.
    for(let z=-4;z<=s.height+3;z+=2)for(let x=-5;x<=s.width+4;x+=2)if(x<-1||x>s.width||z<-1||z>s.height){const y=-.40-.12*Math.min(6,Math.max(-x,x-s.width,-z,z-s.height,0)),c=moss.map(v=>v*(.56+.25*hash(x,z,7)));box(out,x,y-.15,z,2.04,.30,2.04,c);}
  }
  function expeditionScene(out,s){
    const w=s.width,h=s.height;const palette=[rgb(49,68,66),rgb(67,73,89),rgb(91,69,48)];
    const accent=[green,rgb(139,139,235),gold];
    const sites=[s.spawn,...s.markers,s.bossHome];sceneLamps=sites.flatMap(([x,z])=>[[x,1.05,z,accent[Math.min(2,Math.floor(x/10))]],[x-.92,.65,z-.52,gold],[x+.92,.65,z-.52,gold]]);
    for(let z=0;z<h;z++)for(let x=0;x<w;x++){
      const room=Math.min(2,Math.floor(x/10)),c=palette[room],open=s.tiles[z*w+x],k=.81+.23*hash(x,z,6),f=c.map(v=>v*k);
      // Closed foundation underneath masonry gaps, so the distant matte is never visible through the ground.
      const subfloor=c.map(v=>v*.40),a0=[x-.501,-.105,z-.501],b0=[x-.501,-.105,z+.501],c0=[x+.501,-.105,z+.501],d0=[x+.501,-.105,z-.501];tri(out,a0,b0,c0,subfloor);tri(out,a0,c0,d0,subfloor);
      if(open){
        // Shared seams; broken slate strips, moss/brass inlays and worn edges.
        for(let j=0;j<2;j++)for(let i=0;i<2;i++){
          let xx=x-.5+i/2,zz=z-.5+j/2;let color=f.map(v=>v*(.86+.21*hash(x*3+i,z*3+j,6)));
          const a=[xx+.006,-.045,zz+.006],b=[xx+.006,-.045,zz+1/2-.006],d=[xx+1/2-.006,-.045,zz+1/2-.006],e=[xx+1/2-.006,-.045,zz+.006];
          tri(out,[xx,-.049,zz],[xx,-.049,zz+1/2],[xx+1/2,-.049,zz+1/2],c.map(v=>v*.48));tri(out,[xx,-.049,zz],[xx+1/2,-.049,zz+1/2],[xx+1/2,-.049,zz],c.map(v=>v*.48));
          tri(out,a,b,d,color);tri(out,a,d,e,color.map(v=>v*.99));
        }
        if(s.resonant&&z===11&&hash(x,z,12)>.45){const yy=.087,zz=z-.32,cc=accent[room].map(v=>v*.42);tri(out,[x-.32,yy,zz],[x,yy,zz+.06],[x+.32,yy,zz],cc,true);tri(out,[x-.32,yy,zz],[x+.32,yy,zz],[x,yy,zz-.06],cc,true);}
        if(z===11){box(out,x,.002,z-.43,.96,.018,.035,accent[room].map(v=>v*.55));box(out,x,.002,z+.43,.96,.018,.035,accent[room].map(v=>v*.55));}
        else if(hash(x,z,17)<.25){let xx=x+(hash(x,z,8)-.5)*.55,zz=z+(hash(x,z,9)-.5)*.55;rock(out,xx,-.03,zz,.12,.055,.1,c,x+z);}
        if((x===2||x===12||x===22||x===28)&&z%6===2){lantern(out,x-.28,z+.35);}
      }else{
        // Walls stay at their actual collision cells; broken parapets on the camera-facing boundary.
        const ht=(z===h-1)?.38:(x===10||x===20)?2.35:1.35+hash(x,z,3)*.65;
        for(let y=0;y<3;y++)box(out,x,(y+.5)*ht/3,z,.98,ht/3-.025,.98,f.map(v=>v*(.72+.25*hash(x,z,y))));
        box(out,x,ht+.035,z,1.06,.09,1.06,trim.map(v=>v*.66));
        if(s.resonant&&z!==h-1){
          // Raised wall courses and pilasters only on boundary faces adjoining the floor.
          for(let [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=w||nz>=h||!s.tiles[nz*w+nx])continue;
            const side=dx!==0,px=x+dx*.503,pz=z+dz*.503,cap=trim.map(v=>v*.57);
            for(let y of [.17,ht*.68])box(out,px,y,pz,side?.055:.96,.095,side?.96:.055,cap);
            if(hash(x,z,22)>.42){for(let j of [-1,1])box(out,px+(side?0:j*.34),ht*.35,pz+(side?j*.34:0),side?.10:.08,ht*.50,side?.08:.10,cap);}
          }
        }
        if(z!==h-1&&hash(x,z,4)>.78)model(out,'Column',x,ht,z,.006,c);
      }
    }
    // Two vaulted gateways mark transitions into each chamber.
    for(let x of [10,20]){model(out,'Portal',x,0,11,.012,trim,Math.PI/2);for(let z of [10.2,11.8]){model(out,'Column',x,0,z,.010,stone);lantern(out,x+.38,z);}}
    for(let i=0;i<sites.length;i++){const [x,z]=sites[i],c=accent[Math.min(2,Math.floor(x/10))];
      for(let r of [.62,.84,1.05])ring(out,x,z,r,c.map(v=>v*.70));
      if(s.resonant){for(let j=0;j<12;j++){const a=j*Math.PI/6,rr=1.2,xx=x+Math.cos(a)*rr,zz=z+Math.sin(a)*rr;const p1=[xx,.075,zz-.075],p2=[xx+.075,.075,zz],p3=[xx,.075,zz+.075],p4=[xx-.075,.075,zz];tri(out,p1,p2,p3,c.map(v=>v*.75),true);tri(out,p1,p3,p4,c.map(v=>v*.75),true);}for(let j=0;j<4;j++){let a=Math.PI*j/2;ring(out,x+Math.cos(a)*.85,z+Math.sin(a)*.85,.16,c.map(v=>v*.65));}}

      if(i===0){model(out,'Portal',x,0,z-1.9,.0085,s.resonant?rgb(79,88,81):trim);model(out,'Shrine',x-.68,0,z,.003,trim);}else if(i===4){model(out,'Portal',x,0,z-1.8,.0105,trim);}else model(out,'Shrine',x,0,z,.0042,trim);
      for(let dx of [-1,1]){lantern(out,x+dx*.92,z-.52);if(i===4)model(out,'Column',x+dx*1.4,0,z-1.7,.007,stone);}
      if(i===0)for(let j=0;j<6;j++){let a=j*Math.PI/3;crystal(out,x+.62*Math.cos(a),.05,z+.62*Math.sin(a),.07,.25,green);}
    }
    // Distinct artistic anchors: ruined pillars, chapel arches and gold-tipped archive shelves.
    for(let z of [3,4,5,6,7]){model(out,'Column',22,1.6,z,.0048,accent[2]);model(out,'Column',28,1.6,z,.0048,accent[2]);}
    for(let x of [12,18])for(let z of [7,15]){model(out,'Portal',x,1.25,z,.006,trim,Math.PI/2);}
    for(let x=1;x<=3;x++)for(let z=1;z<=3;z++)if((x+z)%2===0)rock(out,x,1.2,z,.46,.65,.45,rgb(63,86,73),x+z);
    // Monumental skyline beyond the playable boundary, with crimson woodland framing.
    for(let x of [4,12,20,28])cathedral(out,x,-2.8,5.5,6.4+hash(x,2)*2);
    for(let x of [1,7,15,23,30])bloodTree(out,x,-.9,x);
    // Monumental silhouettes beyond the playable boundary; no gameplay collision implied.
    for(let i=0;i<10;i++){let x=1+i*3.2;rock(out,x,-.6,-2,1.7,3.5+hash(i,0)*3,2,rgb(34,43,52),i);}
  }
  function workshopScene(out,s){
    const stone=rgb(88,97,91),wood=rgb(99,72,53),iron=rgb(53,66,65),carpet=rgb(81,34,39);
    sceneLamps=[[2,1,2,gold],[6,1,2,green],[4,1.3,1,gold]];
    box(out,4,-.21,4,9,.20,9,iron);for(let z=0;z<9;z++)for(let x=0;x<9;x++){const col=stone.map(v=>v*(.85+.24*hash(x,z,8)));box(out,x,-.1,z,.998,.20,.998,col);}
    // Open cutaway south wall for the third-person camera. Solid north and side walls.
    for(let x=0;x<9;x++)for(let j=0;j<8;j++)box(out,x,.17+j*.30,0,.98,.28,.54,stone.map(v=>v*(.76+.29*hash(x,j,4))));
    for(let z=1;z<9;z++)for(let x of [0,8])for(let j=0;j<5;j++)box(out,x,.17+j*.3,z,.53,.28,.98,stone.map(v=>v*(.78+.25*hash(z,j,x))));
    for(let x of [1,7]){model(out,'Column',x,0,.38,.008,trim);}
    // Flagstone and stitched carpet; all fixtures at blocked cells, or off the walkable map.
    for(let z=4;z<=6;z++)for(let x=3;x<=5;x++){box(out,x,.016,z,.99,.025,.99,carpet.map(v=>v*(.9+.17*hash(x,z,1))));}
    for(let z of [3.52,6.48])box(out,4,.035,z,2.9,.016,.07,gold);for(let x of [2.52,5.48])box(out,x,.035,5,.07,.016,2.9,gold);
    for(let x of [2,4,6]){box(out,x,.12,2,.84,.24,.84,iron);for(let dx of [-.29,.29])for(let dz of [-.29,.29])box(out,x+dx,.47,2+dz,.12,.70,.12,wood);box(out,x,.87,2,.90,.14,.90,wood);}
    box(out,4,.99,2,.40,.13,.30,iron);box(out,4.23,1.14,2,.36,.15,.13,trim);box(out,4,1.32,.22,1.2,.85,.09,dark);for(let x of [3.65,4,4.35]){box(out,x,1.32,.29,.27,.62,.055,gold,true);}
    if(s.furnishings?.hearth){for(let i=0;i<3;i++){const x=1.74+i*.26;box(out,x,.98,2,.16,.12,.16,iron);crystal(out,x,1.08,2,.065,.23,gold);sceneLamps.push([x,1.2,2,gold]);}}
    if(s.furnishings?.altar){model(out,'Shrine',6,.91,2,.003,trim);crystal(out,6,1.35,2,.16,.42,green);sceneLamps.push([6,1.4,2,green]);}
    // Threshold is visual only, interaction uses the real exit marker.
    for(let x of [3.4,4.6]){box(out,x,.27,7.9,.24,.54,.36,trim);}ring(out,4,7,.42,gold);
  }
  // Original settlement scene. Building footprints share the town collision layout.
  function settlementScene(out,s){
    const soil=rgb(54,71,62),paving=rgb(107,115,101),plaster=rgb(96,105,96),roof=rgb(62,78,83),wood=rgb(88,66,48);
    sceneLamps=[[5,.9,8,gold],[17,.9,8,gold],[11,1.0,2.55,green],[8.7,.66,10,gold],[13.3,.66,10,gold],[8.7,.66,13,gold],[13.3,.66,13,gold]];if(s.lit){sceneLamps.push([11,.9,6,green],[11,.8,5,green],[11,.8,7,green]);}
    for(let z=-2;z<s.height+2;z++)for(let x=-2;x<s.width+2;x++){
      const street=Math.abs(x-11)<2||Math.abs(z-9)<2,inside=x>=0&&z>=0&&x<s.width&&z<s.height;
      const c=(street?paving:soil).map(v=>v*(street?.86+.24*hash(x,z,8):.94+.10*hash(x,z,8)));let a=[x-.5,-.05,z-.5],b=[x-.5,-.05,z+.5],d=[x+.5,-.05,z+.5],e=[x+.5,-.05,z-.5];tri(out,a,b,d,c);tri(out,a,d,e,c);
      if(street&&inside){for(let j=0;j<2;j++)for(let k=0;k<2;k++){let xx=x-.25+j*.5,zz=z-.25+k*.5,cc=c.map(v=>v*(.85+.19*hash(xx,zz,3)));const y=-.008,a=[xx-.24,y,zz-.23],b=[xx-.24,y,zz+.23],d=[xx+.24,y,zz+.23],e=[xx+.24,y,zz-.23];tri(out,a,b,d,cc);tri(out,a,d,e,cc);}}
      else if(inside&&s.tiles[z*s.width+x]&&hash(x,z,17)<.52){for(let j=0;j<5;j++){let xx=x+(hash(x,z,j+1)-.5)*.76,zz=z+(hash(x,z,j+11)-.5)*.76,g=rgb(62+Math.floor(hash(x,z,j+13)*20),91,65);tri(out,[xx-.04,-.04,zz],[xx+.065,-.04,zz+.03],[xx+.03,.09+hash(x,z,j+5)*.07,zz-.01],g);}}
      if(inside&&hash(x,z,31)<.53){for(let j=0;j<5;j++){let a=x+(hash(x,z,j+32)-.5)*.89,b=z+(hash(x,z,j+48)-.5)*.89,yy=.008,cc=rgb(80+Math.floor(hash(x,j,z)*45),38,38);tri(out,[a,yy,b-.038],[a+.025,yy,b],[a,yy,b+.045],cc);tri(out,[a,yy,b-.038],[a,yy,b+.045],[a-.025,yy,b],cc.map(v=>v*.74));}}
      if(!inside||x===0||z===0||x===s.width-1||z===s.height-1){if(hash(x,z,12)>.73&&z<14)tree(out,x,z,x+z);else if(hash(x,z,3)>.58)rock(out,x,-.04,z,.4,.33,.36,stone,x+z);}
    }
    // A continuous, coarse outer landscape grounds the square in a wider valley.
    // The authoritative map and collision boundary are unchanged; this is distant scenery only.
    const west=-2.5,east=s.width+1.5,north=-2.5,south=s.height+1.5;
    const outerHeight=(x,z)=>{const dist=Math.hypot(Math.max(west-x,0,x-east),Math.max(north-z,0,z-south));return -.05+Math.min(1,dist/9)*(-.8+Math.sin(x*.22)*.78+Math.cos(z*.27+x*.09)*.60);};
    for(let z=north-36;z<south+24;z+=3)for(let x=west-30;x<east+30;x+=3){
      if(x>=west&&x<east&&z>=north&&z<south)continue;
      const c=soil.map(v=>v*(.72+.16*hash(x,z,44))),a=[x,outerHeight(x,z),z],b=[x,outerHeight(x,z+3),z+3],d=[x+3,outerHeight(x+3,z+3),z+3],e=[x+3,outerHeight(x+3,z),z];tri(out,a,b,d,c);tri(out,a,d,e,c);
      // Sparse low-detail ridges and evergreen silhouettes beyond the walkable region.
      if(z<north-5&&hash(x,z,46)>.74){let xx=x+1.5,zz=z+1.5,y=outerHeight(xx,zz),h=1.3+hash(x,z,47)*2.2;cone(out,xx,y,zz,.12,.08,h*.4,rgb(50,45,42),5);cone(out,xx,y+h*.22,zz,.65+hash(x,z,48)*.35,.04,h*.8,rgb(48,72,61),5);}
      if((x<west-10||x>east+8||z<north-17)&&hash(x,z,49)>.85){let xx=x+1.5,zz=z+1.5;rock(out,xx,outerHeight(xx,zz),zz,2.6,2.4+hash(x,z,50)*4.2,2.4,rgb(45,55,59),x+z);}
    }
    for(const b of s.buildings){let {x,z,w,d,kind}=b;w-=.2;d-=1.15;
      if(kind==='ruin'&&x===19&&s.projects?.watchtower){box(out,x,1.15,z,2.45,2.30,1.6,stone);for(let row=0;row<8;row++)for(let j=0;j<6;j++){let xx=x-1.2+(j+.5)*.4,yy=.15+row*.27;box(out,xx,yy,z+.82,.385,.255,.05,trim.map(v=>v*(.66+.28*hash(row,j,9))));}box(out,x,1.42,z+.87,.37,.78,.075,dark);box(out,x,2.36,z,2.70,.14,1.84,trim);for(let j=0;j<5;j++)box(out,x-1.1+j*.55,2.65,z+.78,.35,.49,.29,stone);for(let j=0;j<5;j++)box(out,x-1.1+j*.55,2.65,z-.78,.35,.49,.29,stone);cone(out,x,2.45,z,.86,.12,1.25,dark,4);crystal(out,x,3.7,z,.10,.32,gold);continue;}
      if(kind==='ruin'&&!(s.house&&x===4)){for(let j=0;j<3;j++)box(out,x+(j-1)*.85,.25,z,.75,.5,.75,stone);for(let j of [-1,1])model(out,'Column',x+j*1.1,0,z,.005,trim);continue;}
      if(kind==='ruin'&&s.house&&x===4){box(out,x,.64,z,2.65,1.28,1.55,plaster);for(let j=0;j<4;j++)for(let i=0;i<7;i++){let xx=x-1.32+(i+.5)*2.64/7,yy=.15+j*.30;if(Math.abs(xx-x)<.35&&yy<.92||Math.abs(Math.abs(xx-x)-.77)<.25&&yy>.52&&yy<1.1)continue;box(out,xx,yy,z+.79,.36,.28,.04,plaster.map(v=>v*(.86+.2*hash(i,j,8))));}box(out,x,.49,z+.82,.65,.97,.13,dark);box(out,x,.46,z+.90,.53,.87,.08,wood);for(let j of [-1,1]){box(out,x+j*.77,.79,z+.81,.46,.50,.10,dark);box(out,x+j*.77,.79,z+.87,.33,.34,.05,gold,true);box(out,x+j*.77,.79,z+.91,.038,.37,.04,wood);box(out,x+j*.77,.79,z+.91,.37,.038,.04,wood);}let lo=x-1.48,hi=x+1.48,f=z+.97,b=z-.97,y=1.28,r=1.98;for(let j=0;j<8;j++){let l=lo+j*(hi-lo)/8,h=lo+(j+1)*(hi-lo)/8,c=roof.map(v=>v*(.85+.18*hash(j,5)));tri(out,[l,y,f],[l,r,z],[h,r,z],c);tri(out,[l,y,f],[h,r,z],[h,y,f],c);tri(out,[l,r,z],[l,y,b],[h,y,b],c);tri(out,[l,r,z],[h,y,b],[h,r,z],c);}tri(out,[lo,y,f],[lo,y,b],[lo,r,z],wood);tri(out,[hi,y,f],[hi,r,z],[hi,y,b],wood);box(out,x+1.02,1.77,z-.3,.26,.67,.28,stone);box(out,x+1.02,2.13,z-.3,.35,.09,.36,trim);continue;}
      const ht=1.65,front=z+d/2;
      box(out,x,.13,z,w+.14,.26,d+.14,stone);box(out,x,ht/2+.22,z,w,ht,d,plaster);
      // Thin masonry courses and varied stone panels across the facade.
      for(let j=0;j<6;j++)for(let k=0;k<10;k++){let xx=x-w/2+(k+.5)*w/10,yy=.31+j*.25;if(Math.abs(xx-x)<.46&&yy<1.4||Math.abs(Math.abs(xx-x)-1.25)<.43&&yy>.60&&yy<1.48)continue;box(out,xx,yy,front+.018,w/10-.015,.235,.035,plaster.map(v=>v*(.83+.28*hash(j,k,x))));}
      for(let j of [-1,1]){box(out,x+j*(w/2-.25),.76,front+.10,.22,1.30,.18,stone);box(out,x+j*(w/2-.25),1.47,front+.10,.34,.13,.27,trim);}
      for(let j of [-1,1]){box(out,x+j*(w/2-.1),ht/2+.22,front+.04,.12,ht,.12,wood);box(out,x+j*1.25,1.05,front+.05,.76,.79,.07,dark);box(out,x+j*1.25,1.05,front+.095,.55,.58,.025,gold,true);box(out,x+j*1.25,1.05,front+.12,.045,.58,.035,wood);box(out,x+j*1.25,1.05,front+.12,.55,.045,.035,wood);}
      box(out,x,.72,front+.04,.7,1.27,.10,dark);box(out,x,.68,front+.10,.55,1.16,.04,wood);box(out,x,1.85,front+.05,w+.1,.12,.12,wood);
      const y=ht+.23,ridge=y+.92,lo=x-w/2-.15,hi=x+w/2+.15,f=front+.2,back=z-d/2-.2;
      for(let j=0;j<12;j++){let l=lo+j*(hi-lo)/12,r=lo+(j+1)*(hi-lo)/12,c=roof.map(v=>v*(.8+.3*hash(j,x,2)));tri(out,[l,y,f],[l,ridge,z],[r,ridge,z],c);tri(out,[l,y,f],[r,ridge,z],[r,y,f],c);tri(out,[l,ridge,z],[l,y,back],[r,y,back],c);tri(out,[l,ridge,z],[r,y,back],[r,ridge,z],c);}
      tri(out,[lo,y,f],[lo,y,back],[lo,ridge,z],wood);tri(out,[hi,y,f],[hi,ridge,z],[hi,y,back],wood);
      for(let row=1;row<7;row++){const q=row/7,yy=y+(ridge-y)*q+.012,zz=f+(z-f)*q;let cc=roof.map(v=>v*(.65+.12*hash(row,x)));for(let j=0;j<10;j++){let l=lo+j*(hi-lo)/10,r=lo+(j+1)*(hi-lo)/10;box(out,(l+r)/2,yy,zz,(r-l)-.025,.026,.043,cc);}}
      box(out,x,1.55,front+.18,1.65,.28,.075,wood);for(let j=-2;j<=2;j++)box(out,x+j*.24,1.55,front+.23,.12,.12,.035,kind==='forge'?green:gold,true);
      for(let j of [-1,1]){lantern(out,x+j*1.9,front+.55);box(out,x+j*1.91,.13,front+.52,.36,.24,.35,stone);}
      if(kind==='forge'){box(out,x+1.8,2.22,z-.48,.46,.86,.48,stone);box(out,x+1.8,2.69,z-.48,.56,.13,.58,trim);}else{for(let j of [-1,1]){box(out,x+j*1.7,.18,front+.62,.46,.33,.46,wood);box(out,x+j*1.7,.36,front+.62,.51,.08,.51,trim);}}
    }
    // Gothic skyline, beyond the north gate; visual only, no inaccessible interior claims.
    cathedral(out,11,-1.9,6.8,8.1);cathedral(out,2.5,-3.1,4.5,6.8);cathedral(out,19.5,-3.1,4.5,7.1);
    // Late settlement restoration buildings: foundations outside walkable map, interaction markers inside.
    if(s.projects?.spire){for(let j=0;j<4;j++)box(out,5,.10+j*.17,-.45,1.55-j*.27,.17,1.25-j*.18,trim);cone(out,5,.68,-.45,.48,.30,2.9,stone,8);for(let d of [-1,1])limb(out,[5+d*.38,.75,-.45],[5+d*.62,2.60,-.45],.10,.075,trim);crystal(out,5,3.4,-.45,.37,1.08,green);}
    if(s.projects?.hall){box(out,17,.80,-.8,3.1,1.60,1.7,stone);cathedral(out,17,-.7,3.4,3.5);for(let j of [-1,1]){box(out,17+j*1.0,1.15,.04,.45,.95,.06,gold,true);box(out,17+j*1.0,1.15,.08,.05,.95,.04,trim);lantern(out,17+j*1.25,.2);}}
    // R20 sculpted dark-fantasy landmarks guided by reference art (outside collision bounds).
    // 1. Monumental Hooded Skull Cliff overlooking the northwest viaduct ridge
    {const sk=rgb(118,124,116),cw=rgb(42,48,52),ey=rgb(12,16,18);rock(out,-2.6,0,-3.5,2.2,4.4,1.9,cw,11);rock(out,-2.2,2.2,-2.6,1.05,1.35,.95,sk,12);box(out,-2.2,1.85,-2.05,.92,.62,.62,sk);for(let s of [-1,1])box(out,-2.2+s*.28,2.65,-1.68,.26,.22,.22,ey);cone(out,-2.3,3.1,-2.8,1.85,.35,2.2,cw,7);}
    // 2. Tattered crimson gothic banners flanking the Sunken Chapel portal
    for(let side of [-1,1])runeBanner(out,11+side*2.15,2.40);
    // 3. Glowing Skelenese Runestone monolith on the eastern sanctuary bank
    {const rx=24.2,rz=4.6;box(out,rx,1.15,rz,.95,2.3,.46,rgb(38,48,52));for(let r=0;r<4;r++)for(let c=0;c<2;c++)box(out,rx-.2+c*.38,.65+r*.36,rz+.25,.16,.07,.04,green,true);ring(out,rx,rz,.78,green);}
    // 4. Reflective moonlit stream strip along eastern Lantern Woods edge
    for(let z=2;z<=14;z+=2){box(out,24.8,-.02,z,1.9,.03,2.05,rgb(18,52,44));box(out,24.8,.005,z,.55,.01,1.6,rgb(58,195,126),true);}
    for(let x of [1,7,15,21])bloodTree(out,x,-.2,x);for(let x of [-.8,23.8])for(let z of [3,9,14])bloodTree(out,x,z,z);
    // Distinct silhouettes, low garden walls, memorial stones, and a central beacon.
    model(out,'Portal',11,0,2.25,.010,trim);archMasonry(out,11,2.70,1.30,1.0,.86);for(let side of [-1,1]){let prev=null;for(let i=0;i<=16;i++){let t=i/16,p=[11+side*1.00*Math.cos(t*Math.PI/2),.86+1.30*Math.sin(t*Math.PI/2),2.66];if(prev)limb(out,prev,p,.082,.082,rgb(96,108,105),6);prev=p;}for(let y of [.16,.46,.76])box(out,11+side*1.00,y,2.65,.23,.24,.26,stone);}const runeZ=2.58;for(let side of [-1,1]){limb(out,[11,.42,runeZ],[11+side*.27,.89,runeZ],.018,.018,green,5);limb(out,[11+side*.27,.89,runeZ],[11,1.42,runeZ],.018,.018,green,5);limb(out,[11+side*.16,.72,runeZ],[11+side*.43,1.24,runeZ],.012,.012,green,5);}limb(out,[11,.30,runeZ],[11,1.55,runeZ],.018,.014,green,5);ring(out,11,2.65,.63,green);for(let j of [-1,1]){model(out,'Column',11+j*1.45,0,2.25,.007,stone);lantern(out,11+j*1.3,3.7);}
    for(let z of [5,7,10,13])for(let x of [8.7,13.3])lantern(out,x,z);
    for(let x of [2,21])for(let z of [2,6,11,14]){tree(out,x,z,x+z);rock(out,x+.25,0,z+.25,.22,.14,.2,stone,x+z);}
    for(let r of [.65,.85,1.1])ring(out,11,6,r,trim);for(let j of [-1,1]){for(let k=0;k<3;k++){rock(out,11+j*(1.6+k*.3),0,6.4,.17,.14,.2,rgb(48,78,59),k);}}model(out,'Shrine',11,0,6,.006,trim);
    for(let j=0;j<5;j++){box(out,3+(j%2)*.18,.1+Math.floor(j/2)*.13,9+(j%3)*.17,.58,.14,.15,wood);rock(out,20+(j%2)*.16,0,9+(j%3)*.15,.19,.3,.18,stone,j);}
    for(const n of s.sites||[])if(n.role==='academy'||n.role==='trial'){const c=n.role==='trial'?rgb(177,139,99):rgb(104,173,147);ring(out,n.x,n.z,.52,c);for(const d of [-1,1]){box(out,n.x+d*.58,.28,n.z,.22,.56,.22,trim);crystal(out,n.x+d*.58,.6,n.z,.08,.22,c);}if(n.role==='trial'){archMasonry(out,n.x,n.z-.48,.8,.7,.65);}}
    for(let j=0;j<5;j++)crystal(out,14+(hash(j,0)-.5)*.5,0,13+(hash(j,2)-.5)*.5,.07,.25+hash(j,3)*.3,green);
  }
  // Visual-only authored geometry; the authoritative district tiles remain unchanged.
  const masterLooks={
    necromancy:{cloth:[55,72,56],light:[147,220,159],head:'antlers'},
    celestial:{cloth:[115,103,79],light:[255,209,115],head:'halo'},
    abyssal:{cloth:[48,37,68],light:[185,126,245],head:'horns'},
    elemental:{cloth:[121,59,40],light:[255,132,59],head:'flame'},
    martial:{cloth:[67,77,85],light:[192,204,219],head:'helm'},
    illusion:{cloth:[44,75,107],light:[117,198,255],head:'mask'},
    resonance:{cloth:[38,91,87],light:[119,240,218],head:'crown'}
  };
  function masterActor(out,n,t){const near=Math.hypot(n.x-display.x,n.z-display.z)<2.4,cycle=((t+n.x*.8+n.z*.4)%8+8)%8,gesture=near&&cycle<1.8,heading=near?Math.atan2(display.x-n.x,display.z-n.z):0;if(assetRenderer&&assetRenderer.enqueue(({necromancy:'bone-archivist',celestial:'dawn-custodian',abyssal:'veiled-oracle',elemental:'ember-warden',martial:'iron-pilgrim',illusion:'mirror-sage',resonance:'silent-conductor'})[n.path],n.x,0,n.z,.94,heading,gesture?'Gesture':'Idle',gesture?cycle:t,!gesture,'master:'+n.id))return;
    const x=n.x,z=n.z,k=masterLooks[n.path],c=rgb(...k.cloth),a=rgb(...k.light),b=bone;
    const sway=.025*Math.sin(t*1.4+x),p=(u,v,d)=>[x+u,v+sway,z+d];
    // Distinct full-length mantle silhouette; articulated forearms, ribs and jaw.
    for(let j=0;j<14;j++){const u=j*Math.PI/7,v=(j+1)*Math.PI/7;
      const a0=p(.22*Math.cos(u),.85,.16*Math.sin(u)),a1=p(.22*Math.cos(v),.85,.16*Math.sin(v));
      const b0=p(.40*Math.cos(u),.07,.28*Math.sin(u)),b1=p(.40*Math.cos(v),.07,.28*Math.sin(v));
      const tone=c.map(q=>q*(.78+.27*Math.cos(u*3)**2));tri(out,a0,b0,b1,tone);tri(out,a0,b1,a1,tone);limb(out,b0,b1,.012,.012,trim,4);
    }
    model(out,'Mantle',x,.72+sway,z,.0074,c);model(out,'Hood',x,1.20+sway,z,.0079,c);
    rock(out,x,1.13+sway,z+.14,.115,.22,.075,b,6);box(out,...p(0,1.12,.195),.115,.068,.055,b);
    for(const side of [-1,1]){box(out,...p(side*.053,1.26,.207),.071,.048,.024,dark);box(out,...p(side*.053,1.26,.223),.025,.016,.014,a,true);
      const elbow=p(side*.29,.76,.02),hand=p(side*.29,.65,.18);limb(out,p(side*.23,1.04,0),elbow,.082,.055,trim,7);limb(out,elbow,hand,.045,.028,b,7);
      rock(out,...p(side*.28,1.02,0),.13,.13,.14,trim,side);
    }
    // Seven recognizable crowns, weapons and insignia.
    const circ=(cx,cy,cz,r,col)=>{for(let j=0;j<24;j++){let u=j*Math.PI/12,v=(j+1)*Math.PI/12;limb(out,[cx+r*Math.cos(u),cy+r*Math.sin(u),cz],[cx+r*Math.cos(v),cy+r*Math.sin(v),cz],.014,.014,col,5);}};
    if(k.head==='antlers'||k.head==='horns'){for(const d of [-1,1]){const root=p(d*.14,1.39,0),mid=p(d*.27,1.56,-.02),tip=p(d*.22,1.78,.03);limb(out,root,mid,.055,.032,b,7);limb(out,mid,tip,.032,.009,b,6);if(k.head==='antlers')limb(out,mid,p(d*.40,1.71,.02),.024,.006,b,6);}}
    if(k.head==='halo')circ(x,1.48+sway,z-.07,.34,a);
    if(k.head==='flame')for(let j=-2;j<=2;j++)crystal(out,x+j*.075,1.42+sway,z,.055,.25+(.1*(2-Math.abs(j))),a);
    if(k.head==='helm'){box(out,...p(0,1.43,0),.28,.16,.24,trim);for(const d of [-1,1])box(out,...p(d*.18,1.03,0),.26,.18,.24,trim);}
    if(k.head==='mask'){box(out,...p(0,1.24,.23),.24,.15,.028,trim);for(let j=-1;j<=1;j++)crystal(out,x+j*.076,1.22+sway,z+.26,.035,.09,a);}
    if(k.head==='crown')for(let j=0;j<7;j++){const u=j*Math.PI*2/7;crystal(out,x+.18*Math.cos(u),1.4+sway,z+.18*Math.sin(u),.032,.19,a);}
    const staffX=x+.43;limb(out,[staffX,.09,z+.12],[staffX,1.61,z+.12],.027,.021,trim,7);
    if(k.head==='halo'||k.head==='crown')circ(staffX,1.64,z+.12,.15,a);else crystal(out,staffX,1.56,z+.12,.095,.30,a);
    if(k.head==='helm'){box(out,x-.40,.79,z+.15,.24,.44,.075,trim);limb(out,[x-.40,.57,z+.205],[x-.40,1.0,z+.205],.015,.015,a,5);}
    ring(out,x,z,.48,a);
  }
  const ritualArt={
   'grave-host':['bone',[143,224,163]],'ossuary':['bone',[143,224,163]],'sun-crown':['sun',[255,209,115]],
   'void-serpent':['serpent',[185,126,245]],'storm-phoenix':['phoenix',[255,140,64]],'iron-colossus':['iron',[192,204,219]],
   'mirror-wraith':['wraith',[117,198,255]],'choir-of-echoes':['choir',[119,240,218]]
  };
  const spellTime=2.2;
  function adaptiveSeat(n,i,enemy=false){const dx=(i-(n-1)/2)*Math.min(2.1,9.5/Math.max(1,n-1)),curve=.044*dx*dx;return [6+dx,enemy?2.15+curve:8.05-curve];}
  function ritualFoeSeat(r,id){if(r.mode==='adaptive'){if(r.directorVersion===2){const f=id===-1?r.enemy:r.adds?.[-id-2];const count=Math.min(r.waveSize,r.threat.foes-(f?.wave||0)*r.waveSize);return adaptiveSeat(Math.max(1,count),f?.seat||0,true);}const n=1+(r.adds?.length||0),i=Math.max(0,-id-1);if(n<=6)return adaptiveSeat(n,i,true);const front=Math.ceil(n/2),row=i<front?0:1,k=row?i-front:i,count=row?n-front:front,dx=(k-(count-1)/2)*Math.min(1.65,8.7/Math.max(1,count-1));return [6+dx+(row?.55:-.22),(row?1.15:3.05)+.012*dx*dx];}return [r.add?(id===-2?7.4:4.6):6,2.5];}
  function ritualSeat(r,id){const i=Math.max(0,r.players.findIndex(a=>a.id===id));if(r.mode==='adaptive')return adaptiveSeat(r.players.length,i);return r.mode==='squad'?[3.9+i*1.4,7.95-Math.abs(i-1.5)*.43]:[(r.players.some(a=>a.id>1)?i===0:id===0)?4.6:7.4,7.3];}
  function ritualCue(r,elapsed){
    const es=r.events.filter(e=>!['pass','reinforcement','support'].includes(e.type)),i=Math.floor(elapsed/spellTime);
    return elapsed>=0&&i<es.length?{e:es[i],q:(elapsed%spellTime)/spellTime}:null;
  }
  function summon(out,kind,x,z,q,t,c){
    const rise=Math.max(.05,Math.sin(Math.PI*Math.min(1,q/.82))),y=.16+rise*.8;
    const p=(a,b,d)=>[x+a,y+b,z+d],rod=(a,b,r,s,col=bone)=>limb(out,p(...a),p(...b),r,s,col,7);
    if(kind==='serpent'){
      const chain=Array.from({length:19},(_,i)=>{const u=i/18;return p(-1.6+3.2*u,.28+.6*Math.sin(u*Math.PI)+.19*Math.sin(u*12-t*5),.48*Math.sin(u*9-t*3));});
      for(let j=1;j<chain.length;j++){limb(out,chain[j-1],chain[j],.105*(.5+j/19),.10,bone,8);if(j%2===0){for(const d of [-1,1])limb(out,chain[j],chain[j].map((v,k)=>v+(k===2?d*.26:k===1?-.1:0)),.023,.008,c,5);}}
      const h=chain.at(-1);rock(out,h[0],h[1]-.13,h[2],.22,.32,.20,bone,3);for(const d of [-1,1])crystal(out,h[0]+.1,h[1]+.1,h[2]+d*.12,.04,.11,c);
    }else if(kind==='phoenix'){
      rod([0,0,.3],[0,.45,-.18],.13,.10);rock(out,x,y+.36,z-.30,.14,.25,.12,bone,4);
      for(const d of [-1,1]){const flap=.58*Math.sin(t*6);const shoulder=[d*.16,.25,0],elbow=[d*.82,.43+flap,.05],tip=[d*1.55,.25+flap*1.55,.15];rod(shoulder,elbow,.075,.055);rod(elbow,tip,.055,.025);
        for(let j=0;j<7;j++){let u=j/6,a=[d*(.25+u*1.2),.31+flap*u,.06],b=[d*(.32+u*1.35),.07+flap*u,.65+(1-u)*.4];rod(a,b,.029,.009,c);tri(out,p(...a),p(...b),p(d*(.18+u*1.2),.17+flap*u,.35),c,true);}}
      for(let j=0;j<5;j++)rod([0,.06,.25],[(j-2)*.15,-.22,.95],.025,.007,c);
    }else if(kind==='sun'){
      for(let j=0;j<24;j++){let a=j*Math.PI/12,b=(j+1)*Math.PI/12;rod([.58*Math.cos(a),.7+.58*Math.sin(a),0],[.58*Math.cos(b),.7+.58*Math.sin(b),0],.037,.037,c);}
      for(let j=0;j<12;j++){let a=j*Math.PI/6;rod([.62*Math.cos(a),.7+.62*Math.sin(a),0],[.96*Math.cos(a),.7+.96*Math.sin(a),0],.065,.008,c);}
      crystal(out,x,y+.28,z,.23,.90,c);
    }else{
      const count=kind==='choir'?3:1;
      for(let i=0;i<count;i++){const off=(i-(count-1)/2)*.8,scale=kind==='iron'?1.32:kind==='wraith'?.88:1,cy=y+(kind==='wraith'?.38:0);
        const a=(u,v,d)=>[x+off+u*scale,cy+v*scale,z+d*scale],l=(u,v,r,s,col=bone)=>limb(out,a(...u),a(...v),r*scale,s*scale,col,7);
        l([0,0,0],[0,.92,0],.08,.07);rock(out,x+off,cy+.91*scale,z,.16*scale,.33*scale,.16*scale,bone,9);
        box(out,...a(0,.95,.14),.18*scale,.08*scale,.12*scale,bone);for(const d of [-1,1]){box(out,...a(d*.075,1.1,.14),.07,.05,.03,dark);crystal(out,...a(d*.075,1.08,.17),.024,.07,c);
          for(let j=0;j<5;j++){let h=.38+j*.085;l([0,h,-.02],[d*.23,h+.035,.04],.025,.022);l([d*.23,h+.035,.04],[d*.10,h-.035,.14],.022,.017);}
          const swing=.12*Math.sin(t*4+i+d);l([d*.25,.82,0],[d*.46,.53+swing,.08],.065,.045);l([d*.46,.53+swing,.08],[d*.6,.77+swing,.23],.045,.032);
          if(kind==='iron')box(out,...a(d*.27,.84,0),.24,.21,.26,trim);
          if(kind==='wraith'){tri(out,a(0,.78,0),a(d*.65,.36,.28),a(d*.37,-.25,.16),c,true);}
        }
        if(kind==='choir')for(let j=0;j<3;j++)ring(out,x+off,z,.29+j*.12,c);
      }
    }
  }
  function facade(out,x,z,h,accent,kind){
    // Layered wall-mounted gothic ornament. All depth stays on the blocked edge.
    const ash=rgb(59,54,49),metal=rgb(125,103,62),wood=rgb(63,37,30);
    box(out,x,h*.48,z,.94,h*.86,.12,ash);box(out,x,h*.10,z+.08,.98,.15,.18,trim);
    for(const side of [-1,1]){box(out,x+side*.45,h*.47,z+.08,.13,h*.88,.19,trim);box(out,x+side*.45,h*.89,z+.10,.23,.14,.22,metal);}
    if(kind==='crypt'){for(let k=0;k<3;k++)box(out,x,h*.26+k*.24,z+.10,.68,.13,.16,stone);rock(out,x,h*.62,z+.14,.18,.26,.10,bone,x);return;}
    const cx=x,cy=h*.62,rad=.30,glass=accent.map(v=>v*.70);for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+1)*Math.PI/6;const P=[cx+rad*Math.cos(a),cy+rad*Math.sin(a),z+.11],Q=[cx+rad*Math.cos(b),cy+rad*Math.sin(b),z+.11];tri(out,[cx,cy,z+.11],P,Q,i%3===0?gold:glass,true);limb(out,P,Q,.016,.016,metal,4);limb(out,[cx,cy,z+.13],P,.009,.009,wood,4);}box(out,x,h*.22,z+.12,.54,.13,.18,metal);
  }
  function hangingCloth(out,x,z,t,h,c){const w=.65,y=h-.12;box(out,x,y,z,w+.20,.055,.10,trim);for(let j=0;j<10;j++){const a=-w/2+j*w/10,b=a+w/10,tip=u=>y-1.22+.30*Math.abs(u)/w,offset=u=>.035*Math.sin(t*1.7+u*8),p=[x+a,y-.035,z],q=[x+b,y-.035,z],r=[x+b,tip(b),z+offset(b)],v=[x+a,tip(a),z+offset(a)];const col=c.map(k=>k*(.82+.18*Math.cos(j*.9)**2));tri(out,p,q,r,col);tri(out,p,r,v,col);}const y0=y-.60;limb(out,[x-.12,y0,z+.06],[x,y0+.18,z+.06],.012,.012,gold,4);limb(out,[x,y0+.18,z+.06],[x+.12,y0,z+.06],.012,.012,gold,4);limb(out,[x+.12,y0,z+.06],[x,y0-.18,z+.06],.012,.012,gold,4);limb(out,[x,y0-.18,z+.06],[x-.12,y0,z+.06],.012,.012,gold,4);}
  function brazierGlow(out,x,y,z,t,c){const f=.83+.17*Math.sin(t*9+x*2+z),p=[x,y,z];for(let j=0;j<4;j++){const a=j*Math.PI/2+t*.65,r=.10+.03*Math.sin(t*5+j);const h=.22*f+.06*Math.sin(t*7+j);tri(out,[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x-r*Math.cos(a),y,z-r*Math.sin(a)],[x+.06*Math.sin(t*3+j),y+h,z+.06*Math.cos(t*4+j)],c,true);}for(let j=0;j<5;j++){const a=j*2.399+t*.7,u=((t*.33+j*.19)%1+1)%1;const px=x+Math.cos(a)*(.06+u*.17),pz=z+Math.sin(a)*(.06+u*.17),py=y+.1+u*.76;crystal(out,px,py,pz,.012*(1-u)+.005,.035,c.map(v=>v*(1-u*.65)));}}
  function districtAtmosphere(out,s,t){const hall=s.district==='hall',archive=s.district==='archive',accent=hall?gold:archive?rgb(119,190,214):rgb(110,225,165),cloth=hall?rgb(87,38,38):archive?rgb(32,65,91):rgb(42,69,52);if(s.district==='garden'){for(let i=0;i<20;i++){let a=i*2.399,u=((t*.65+i*.17)%1+1)%1,r=.12+u*1.14,y=1.32+.55*Math.sin(Math.PI*u)-1.15*u;crystal(out,12+r*Math.cos(a),y,10+r*Math.sin(a),.018,.075,rgb(125,216,220));}for(let r of [.56,1.03,1.19])ring(out,12,10,r,rgb(89,156,154));}else for(let x=2;x<s.width-1;x+=4)hangingCloth(out,x,hall?1.15:.79,t+x*.1,hall?3.48:archive?2.65:2.13,cloth);
    for(const n of s.sites){if(n.role==='academy'){for(const d of [-1,1])brazierGlow(out,n.x+d*.65,.87,n.z-.45,t,accent);}}
    // Local atmosphere only; no new collision objects or network actors.
    for(let j=0;j<24;j++){const u=((t*.075+hash(j,12,8))%1+1)%1,x=1+hash(j,7,2)*(s.width-2),z=1+hash(j,3,4)*(s.height-2);if(!s.tiles[Math.round(z)*s.width+Math.round(x)])continue;const y=.48+u*2.1,px=x+.10*Math.sin(t*.6+j),pz=z+.11*Math.cos(t*.5+j);crystal(out,px,y,pz,.011,.025,accent.map(v=>v*(.38+.26*Math.sin(u*Math.PI))));}
    const walkers=assetRenderer?districtPatrol(s,t):[];let drawn=0;for(const n of walkers){if(Math.hypot(n.x-display.x,n.z-display.z)<.85)continue;if(assetRenderer.enqueue('returned-'+n.robe,n.x,0,n.z,.83,n.heading,'Walk',t,true,n.id))drawn++;}canvas.dataset.ambientScholars=String(drawn);
  }
  function carpet(out,x,z,w,d,c){const y=.046;box(out,x,y,z,w,.018,d,c);for(const side of [-1,1]){box(out,x+side*(w*.5-.075),y+.014,z,.065,.012,d-.12,gold.map(v=>v*.58));box(out,x,y+.014,z+side*(d*.5-.075),w-.12,.012,.065,gold.map(v=>v*.58));}for(let z0=z-d*.5+.35;z0<z+d*.5-.2;z0+=.72){for(const side of [-1,1]){const xx=x+side*(w*.5-.21);tri(out,[xx-.065,y+.024,z0],[xx+.065,y+.024,z0],[xx,y+.024,z0+.13],gold.map(v=>v*.64),true);}}}
  function stainedWindow(out,x,z){const a=rgb(146,57,60),b=rgb(55,128,136),c=rgb(186,139,63),h=.84;for(let col=0;col<5;col++)for(let row=0;row<8;row++){let lx=(col-2)*.22,ly=1.06+row*.21;if(row>5&&Math.abs(lx)>.44-(row-6)*.20)continue;const p=[x+lx-.108,ly,z],q=[x+lx+.108,ly,z],r=[x+lx+.108,ly+.208,z],v=[x+lx-.108,ly+.208,z];const shade=(row+col)%4===0?c:col%2?a:b;tri(out,p,q,r,shade,true);tri(out,p,r,v,shade,true);}for(let j=-2;j<=2;j++)box(out,x+j*.22,1.74,z+.013,.021,1.40,.02,dark);for(let j=0;j<6;j++)box(out,x,1.06+j*.21,z+.013,1.10,.021,.02,dark);}
  // Original courtyard: ground materials, fountain, woodland perimeter and distant spires.
  function gardenTree(out,x,z,seed){const h=2.65+hash(x,z,seed)*.85,bark=rgb(74,56,43),lean=(hash(x,z,seed+5)-.5)*.22,mid=[x+lean*.5,h*.52,z-.06],top=[x+lean,h*.94,z+.04];limb(out,[x,0,z],mid,.135,.072,bark,8);limb(out,mid,top,.072,.024,bark,7);for(let r=0;r<4;r++){const ra=r*1.57+seed*.7;limb(out,[x,0.30,z],[x+Math.cos(ra)*.32,0,z+Math.sin(ra)*.32],.055,.018,bark,5);}for(let i=0;i<6;i++){const a=i*1.047+seed*.8,reach=.44+hash(x,i,seed)*.38,y=h*(.56+.32*hash(i,z,seed)),p=[x+reach*Math.cos(a),y,z+reach*Math.sin(a)];limb(out,[mid[0],y-.44,mid[2]],p,.045,.015,bark,5);const c=rgb(38+i*5,82+i*6,52+i*4);rock(out,p[0],p[1]-.10,p[2],.56,.32,.48,c,i+seed);rock(out,p[0]+Math.cos(a)*.18,p[1]+.08,p[2]+Math.sin(a)*.18,.40,.24,.36,c.map(v=>Math.min(1,v*1.18)),i+seed+40);}rock(out,top[0],top[1]-.06,top[2],.54,.36,.48,rgb(64,116,68),seed+16);rock(out,top[0]+.08,top[1]+.18,top[2]-.06,.34,.24,.32,rgb(82,136,78),seed+29);}
  function gardenScene(out,s){
    const path=rgb(126,119,93),grass=rgb(46,88,60),soil=rgb(64,58,47),marble=rgb(123,129,120),water=rgb(41,126,125),leaf=rgb(52,113,67);
    sceneLamps=s.sites.map(n=>[n.x,1.3,n.z,gold]);
    for(let z=0;z<s.height;z++)for(let x=0;x<s.width;x++){
      const main=Math.abs(x-12)<=1||Math.abs(z-10)<=1||x===8||x===16,open=s.tiles[z*s.width+x],edge=x===0||z===0||x===24||z===20;
      const c=(main?path:grass).map(v=>v*(.80+.30*hash(x,z,14)));box(out,x,-.08,z,.999,.16,.999,c);
      if(main&&open){for(const d of [-1,1])box(out,x+d*.46,.012,z,.035,.025,.98,trim.map(v=>v*.7));}
      if(edge){box(out,x,.35,z,.99,.7,.99,stone);box(out,x,.73,z,1.02,.08,1.02,trim);if((x+z)%4===0){box(out,x,.61,z,.45,1.22,.45,trim);cone(out,x,1.23,z,.31,0,.44,stone,4);}continue;}
      if(!open&&!(x>=11&&x<=13&&z>=9&&z<=11)){box(out,x,.08,z,.88,.16,.88,soil);gardenTree(out,x,z,x+z);for(let i=0;i<5;i++){const a=i*2.399;rock(out,x+.28*Math.cos(a),.14,z+.28*Math.sin(a),.16,.20,.14,leaf,i+x);}}
      if(open&&!main&&hash(x,z,19)>.72&&!s.sites.some(n=>Math.hypot(n.x-x,n.z-z)<1.4)){for(let j=0;j<3;j++){const a=hash(x,z,j)*6.28,r=.18+hash(z,x,j)*.16,xx=x+r*Math.cos(a),zz=z+r*Math.sin(a);for(let k=0;k<3;k++)tri(out,[xx-.03,.02,zz],[xx+.03,.02,zz],[xx+.035*Math.cos(k),.17+.09*hash(j,k,x),zz+.035*Math.sin(k)],leaf);if(hash(x,z,j+90)>.55)crystal(out,xx,.12,zz,.026,.09,rgb(199,159,112));}}
    }
    // Fountain occupies exactly the blocked 3x3 island; no decorative collision changes.
    cone(out,12,.01,10,1.52,1.48,.10,stone,16);cone(out,12,.10,10,1.40,1.42,.18,marble,16);cone(out,12,.24,10,1.26,1.26,.025,water,32,true);
    for(let i=0;i<16;i++){const a=i*Math.PI/8,b=(i+1)*Math.PI/8;limb(out,[12+1.38*Math.cos(a),.30,10+1.38*Math.sin(a)],[12+1.38*Math.cos(b),.30,10+1.38*Math.sin(b)],.085,.085,marble,5);if(i%2===0)box(out,12+1.38*Math.cos(a),.22,10+1.38*Math.sin(a),.18,.26,.18,trim);}
    cone(out,12,.24,10,.42,.24,.46,marble,12);cone(out,12,.68,10,.76,.62,.14,marble,16);cone(out,12,.81,10,.58,.58,.02,water,20,true);cone(out,12,.82,10,.22,.11,.46,marble,10);cone(out,12,1.26,10,.36,.16,.12,gold.map(v=>v*.75),12);crystal(out,12,1.38,10,.14,.42,gold);
    // Multi-tier skyline outside collision bounds.
    for(const [x,z,w,h] of [[4,-2.5,4.1,5.8],[12,-4.0,6.8,8.3],[20,-2.5,4.1,6.1]])cathedral(out,x,z,w,h);
    for(let x=-4;x<=28;x+=2){if(x<0||x>24||x%4===0){rock(out,x,-.35,-6,2.5,3.3+hash(x,4)*3,2.2,rgb(42,65,67),x+70);gardenTree(out,x,-2.8,x+90);}}
    for(const x of [-2,26])for(let z=1;z<=20;z+=2){gardenTree(out,x,z,x+z);rock(out,x,-.1,z,.8,.65,.72,grass,z);}
    for(const n of s.sites){ring(out,n.x,n.z,.56,n.role==='discovery'?rgb(167,209,185):gold);if(n.role==='district-passage'||n.role==='district-exit'){archMasonry(out,n.x,n.z-.52,1.15,.78,1.05);for(const d of [-1,1])lantern(out,n.x+d*.88,n.z-.52);}else if(n.role==='discovery'){cone(out,n.x,.02,n.z-.32,.30,.23,.20,marble,10);crystal(out,n.x,.21,n.z-.32,.08,.31,gold);}}
  }
  // R49: two authored layouts, with collision-driven asset placements and cutaway camera-safe walls.
  function cathedralInterior(out,s){
    const stonework=rgb(102,100,89),joint=rgb(60,65,65),brass=rgb(154,120,58),marble=rgb(137,127,104),burgundy=rgb(99,37,48);
    const columnReady=assetRenderer?.ready('gothic_fluted_pillar');
    sceneLamps=[[11,2,5,gold],[4,2,9,gold],[18,2,9,gold],[4,2,17,gold],[18,2,17,gold]];
    for(let z=0;z<s.height;z++)for(let x=0;x<s.width;x++){
      const border=x===0||z===0||x===s.width-1||z===s.height-1;
      const c=(Math.abs(x-11)<=2?marble:stonework).map(v=>v*(.79+.25*hash(x,z,29)));box(out,x,-.08,z,.999,.16,.999,c);
      if(border){const height=z===0?7.65:z===s.height-1?.85:z<18?6.6:3.25;box(out,x,height/2,z,.99,height,.99,stonework);for(let y=.45;y<height;y+=.45)box(out,x,y,z,1.005,.027,1.005,joint);box(out,x,height+.06,z,1.04,.13,1.04,trim);continue;}
      if(!s.tiles[z*s.width+x]&&z!==4){if(!columnReady){box(out,x,1.95,z,.62,3.9,.62,stonework);box(out,x,.19,z,.96,.38,.96,trim);box(out,x,3.95,z,.95,.18,.95,trim);}}
      if(s.tiles[z*s.width+x]&&[8,14].includes(x))box(out,x,.015,z,.10,.03,.98,brass);
    }
    carpet(out,11,14.1,3.2,13.8,burgundy);for(const x of [4,18])for(let z=5;z<22;z+=4){box(out,x,4.2,z,.45,.16,3.9,brass);box(out,x,4.55,z,.31,.54,3.96,stonework);}
    // Apse: a continuous wall, traceried windows, raised altar on the blocked tiles.
    for(let x of [3,7,15,19]){archMasonry(out,x,.62,2.3,.94,2.15);for(let j=0;j<8;j++)for(let k=-3;k<=3;k++){if(j>=5&&Math.abs(k)>7-j)continue;box(out,x+k*.24,1.28+j*.39,.63,.22,.37,.05,[(j+k)%3===0?gold:rgb(59,128,153),rgb(151,62,75),rgb(118,169,124)][Math.abs(j+k)%3],true);}for(let k=-3;k<=3;k++)box(out,x+k*.24,2.68,.67,.028,3,.05,joint);}
    // R52 Gothic Tracery Rose Window: carved stone surround, concentric tracery rings, 12 radial mullions & jewel stained glass
    const center=[11,4.88,.62],roseR=1.42,midR=.84,innerR=.34;
    const ruby=rgb(172,46,66),sapphire=rgb(52,108,176),emerald=rgb(56,162,118),amber=rgb(228,162,64);
    for(let j=0;j<36;j++){const a=j*Math.PI/18,b=(j+1)*Math.PI/18;const p=(r,th,z)=>[center[0]+r*Math.cos(th),center[1]+r*Math.sin(th),z];
      const outerGlass=j%3===0?sapphire:j%3===1?ruby:amber;const innerGlass=j%2===0?amber:emerald;
      tri(out,p(midR,a,center[2]),p(roseR-.06,a,center[2]),p(roseR-.06,b,center[2]),outerGlass,true);tri(out,p(midR,a,center[2]),p(roseR-.06,b,center[2]),p(midR,b,center[2]),outerGlass,true);
      tri(out,p(innerR,a,center[2]+.01),p(midR,a,center[2]+.01),p(midR,b,center[2]+.01),innerGlass,true);tri(out,p(innerR,a,center[2]+.01),p(midR,b,center[2]+.01),p(innerR,b,center[2]+.01),innerGlass,true);
      tri(out,[center[0],center[1],center[2]+.02],p(innerR,a,center[2]+.02),p(innerR,b,center[2]+.02),j%2===0?gold:emerald,true);
      limb(out,p(roseR,a,center[2]+.06),p(roseR,b,center[2]+.06),.085,.085,trim,6);
      limb(out,p(midR,a,center[2]+.05),p(midR,b,center[2]+.05),.042,.042,joint,5);
      limb(out,p(innerR,a,center[2]+.05),p(innerR,b,center[2]+.05),.038,.038,brass,5);}
    for(let k=0;k<12;k++){const a=k*Math.PI/6,a2=(k+.5)*Math.PI/6;
      limb(out,[center[0]+innerR*Math.cos(a),center[1]+innerR*Math.sin(a),center[2]+.06],[center[0]+roseR*Math.cos(a),center[1]+roseR*Math.sin(a),center[2]+.06],.034,.042,joint,5);
      limb(out,[center[0]+midR*Math.cos(a),center[1]+midR*Math.sin(a),center[2]+.06],[center[0]+(roseR-.10)*Math.cos(a2),center[1]+(roseR-.10)*Math.sin(a2),center[2]+.06],.024,.024,brass,4);
      limb(out,[center[0]+midR*Math.cos(a+Math.PI/6),center[1]+midR*Math.sin(a+Math.PI/6),center[2]+.06],[center[0]+(roseR-.10)*Math.cos(a2),center[1]+(roseR-.10)*Math.sin(a2),center[2]+.06],.024,.024,brass,4);}
    // R52 Monumental Tiered Gothic Reliquary Altar & Reredos Triptych
    if(!(r2ArtPlacements(s).some(p=>p.id==='gothic_cathedral_altar_candelabra')&&assetRenderer?.ready('gothic_cathedral_altar_candelabra'))){
    box(out,11,.10,4,3.4,.20,1.65,stonework);box(out,11,.24,4,3.0,.10,1.28,marble);
    box(out,11,.66,4,2.6,.74,.86,stonework);box(out,11,.66,4.45,1.5,.68,.06,burgundy);
    for(let i=-3;i<=3;i++)box(out,11+i*.34,.66,4.44,.06,.64,.08,brass);
    box(out,11,1.06,4,2.85,.12,1.02,marble);
    // Carved gothic reredos triptych behind altar + twin 3-branch golden candelabra + floating emerald reliquary
    box(out,11,1.88,3.62,2.2,1.55,.16,stonework);for(const side of [-1,0,1]){archMasonry(out,11+side*.68,3.72,.55,.28,1.25);box(out,11+side*.68,1.72,3.71,.36,.78,.04,side===0?emerald:burgundy,side===0);}
    cone(out,11,2.66,3.62,.24,.04,.62,brass,4);crystal(out,11,1.42,4.0,.14,.38,green);
    for(const side of [-1,1]){const cx=11+side*1.12;box(out,cx,1.32,4.0,.07,.44,.07,brass);box(out,cx,1.52,4.0,.38,.05,.06,brass);for(const d of [-.16,0,.16]){box(out,cx+d,1.64,4.0,.045,.20,.045,marble);crystal(out,cx+d,1.76,4.0,.038,.11,gold);}}
    }
    // Tall nave ribs follow the pillar grid; open camera-side ceiling retains navigability.
    for(let z of [5,9,13,17,21]){let previous=null;for(let i=0;i<=28;i++){const a=Math.PI*i/28,q=[11+7*Math.cos(a),3.9+3.45*Math.sin(a),z];if(previous)limb(out,previous,q,.14,.14,trim,6);previous=q;}for(let x of [4,18]){box(out,x,3.86,z,.90,.24,.9,brass);}}
    // Roof shell follows the same nave section as the ribs; sides attach to the aisle walls.
    const shell=rgb(73,74,70),panel=rgb(81,81,75);
    for(let z=0;z<24;z+=2)for(let i=0;i<28;i++){const a=Math.PI*i/28,b=Math.PI*(i+1)/28,v=(theta,zz)=>[11+7.08*Math.cos(theta),4.02+3.48*Math.sin(theta),zz];const c=(i%4===0?shell:panel).map(v=>v*(.92+.08*hash(i,z,34)));tri(out,v(a,z),v(b,z),v(b,z+2),c);tri(out,v(a,z),v(b,z+2),v(a,z+2),c);}
    for(const x of [2,20])for(let z=0;z<24;z+=2)box(out,x,5.42,z+1,4.1,.10,2.04,stonework);
    for(const n of s.sites){ring(out,n.x,n.z,.60,n.role==='discovery'?rgb(158,194,194):gold);if(n.role==='district-passage')archMasonry(out,n.x,n.z-.50,1.12,.74,.85);else if(n.role==='discovery'){cone(out,n.x,.02,n.z-.36,.27,.23,.22,trim,8);crystal(out,n.x,.24,n.z-.36,.065,.24,gold);}}
  }
  function deadwood(out,x,z,seed){
    const h=2.8+hash(x,z,seed)*1.5,bark=rgb(38,39,40),lean=(hash(x,z,seed+3)-.5)*.45;
    const mid=[x+lean*.45,h*.51,z],top=[x+lean,h,z+.10];
    limb(out,[x,0,z],mid,.17,.095,bark,8);limb(out,mid,top,.095,.018,bark,7);
    for(let i=0;i<5;i++){const a=i*2.399+seed*.31,y=h*(.43+.10*i),r=.46+.44*hash(x,i,seed),start=[x+lean*y/h,y,z],end=[start[0]+Math.cos(a)*r,y+.37,start[2]+Math.sin(a)*r];limb(out,start,end,.064,.023,bark,6);for(let j of [-1,1]){const b=a+j*.55;limb(out,end,[end[0]+.27*Math.cos(b),end[1]+.26,end[2]+.27*Math.sin(b)],.022,.007,bark,5);}}
    for(let i=0;i<4;i++){const a=i*Math.PI/2+seed;limb(out,[x,.22,z],[x+Math.cos(a)*.39,.025,z+Math.sin(a)*.39],.075,.018,bark,5);}
  }
  function woodlandScene(out,s){
    const grass=rgb(37,48,43),path=rgb(80,85,88),soil=rgb(43,42,40),moss=rgb(41,58,48),stonework=rgb(79,85,89),treeReady=assetRenderer?.ready('hollowwood_gnarled_tree'),headReady=assetRenderer?.ready('graveyard_headstone'),mausoleumReady=assetRenderer?.ready('graveyard_mausoleum'),paths=woodlandPaths(s);
    sceneLamps=[[16,1,9,green],[16,1,26,gold],[8,1,20,green]];
    for(let z=0;z<s.height;z++)for(let x=0;x<s.width;x++){
      const road=paths.has(z*s.width+x);
      const c=(road?path:grass).map(v=>v*(.88+.17*hash(x,z,48)));box(out,x,-.08,z,1.001,.16,1.001,c);
      const border=x===0||z===0||x===s.width-1||z===s.height-1;
      if(border){if((x+z)%3===0)rock(out,x,-.02,z,.75,.64,.65,stonework,x+z);continue;}
      if(!s.tiles[z*s.width+x]){const memorial=x>=15&&x<=17&&z>=11&&z<=12;box(out,x,.035,z,.9,.07,.9,soil);if(memorial){if(!(mausoleumReady&&x===16)&&!headReady){box(out,x,.4,z,.47,.8,.27,stonework);cone(out,x,.8,z,.25,0,.14,stonework,4);}}else if(!treeReady&&!(assetRenderer?.ready('gothic_weathered_angel_statue')&&r2ArtPlacements(s).some(p=>p.x===x&&p.z===z)))deadwood(out,x,z,4+x+z);}
      else if(!road&&hash(x,z,31)>.73&&!s.sites.some(n=>Math.hypot(n.x-x,n.z-z)<1.3)){for(let i=0;i<5;i++){const a=i*2.399+x,r=.12+.2*hash(x,z,i);const xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;tri(out,[xx-.055,.01,zz],[xx+.045,.01,zz],[xx+.04,.22+.13*hash(x,z,i+10),zz+.05],moss);}}
    }
    // Terrain outside the walkable collision grid has gently layered hills and dense silhouette trees.
    for(let x=-8;x<=40;x+=3){rock(out,x,-.65,-4,2.8,2.3+hash(x,8)*2.5,2.5,rgb(37,43,47),x+30);deadwood(out,x,-2.0,x+41);}
    for(let z=1;z<29;z+=3)for(const x of [-2,34]){rock(out,x,-.25,z,1.5,1.4+hash(x,z)*1.5,1.5,moss,z);deadwood(out,x,z,x+z);}
    if(!assetRenderer?.ready('ruined_causeway_arch'))cathedral(out,16,-3,5,6.5);
    for(const n of s.sites){ring(out,n.x,n.z,.58,n.role==='discovery'?green:gold);if(n.role==='district-passage')archMasonry(out,n.x,n.z-.55,1.15,.80,.85);else if(n.role==='discovery'){cone(out,n.x,.02,n.z-.4,.28,.24,.28,trim,9);crystal(out,n.x,.28,n.z-.4,.10,.25,green);}}
    for(const [x,z] of [[5,4],[27,4],[5,16],[27,16],[5,24],[27,24]]){if(!s.tiles[z*s.width+x]){box(out,x,.24,z,.24,.48,.24,stonework);cone(out,x,.48,z,.17,.04,.16,trim,4);crystal(out,x,.56,z,.06,.22,green);}}
    for(const [wx,wz] of [[12,18],[20,18],[13,22],[19,22],[14,12],[18,12]]){if(s.tiles[wz*s.width+wx]){rock(out,wx+.35,0,wz+.32,.24,.18,.22,stonework,wx+wz);for(let k=0;k<3;k++)crystal(out,wx+.22+k*.09,.08,wz+.18+k*.06,.026,.09,k%2?gold:rgb(174,126,210));}}
  }
  function districtScene(out,s){
    if(s.district==='cathedral'){cathedralInterior(out,s);return;}
    if(s.district==='woodland'){woodlandScene(out,s);return;}

    if(s.district==='garden'){gardenScene(out,s);return;}
    const hall=s.district==='hall',archive=s.district==='archive',newPillar=hall&&assetRenderer?.ready('gothic_fluted_pillar'),newShelf=archive&&assetRenderer?.ready('archive_bookshelf'),newSarc=s.district==='crypt'&&assetRenderer?.ready('catacomb_sarcophagus'),newBrazier=s.district==='crypt'&&assetRenderer?.ready('catacomb_ritual_brazier'),p=hall?rgb(93,92,79):archive?rgb(64,77,82):rgb(57,65,61),accent=hall?gold:archive?rgb(115,174,187):green;
    sceneLamps=s.sites.map(n=>[n.x,1.5,n.z,accent]);
    for(let z=0;z<s.height;z++)for(let x=0;x<s.width;x++){
      const open=s.tiles[z*s.width+x],c=p.map(v=>v*(.84+.25*hash(x,z,11)));box(out,x,-.09,z,.99,.18,.99,c);
      if(!open){const edge=x===0||z===0||x===s.width-1||z===s.height-1;if(edge){const far=z===0,ht=far?(hall?3.5:archive?2.8:2.2):1.3;box(out,x,ht/2,z,.98,ht,.98,stone);for(let j=1;j<ht/.32;j++)box(out,x,j*.32,z,.995,.022,.995,trim.map(v=>v*.72));box(out,x,ht+.05,z,1.02,.15,1.02,trim);if(far&&x%3===1&&x<s.width-2){const glass=hall?rgb(181,128,69):archive?rgb(79,150,187):rgb(85,145,111);box(out,x,ht*.57,z+.51,.51,ht*.55,.026,dark);box(out,x,ht*.57,z+.54,.36,ht*.47,.028,glass,true);for(let j=0;j<3;j++)box(out,x,ht*.37+j*ht*.15,z+.56,.42,.032,.035,trim);box(out,x,ht*.57,z+.56,.035,ht*.49,.035,trim);archMasonry(out,x,z+.58,ht*.18,.29,ht*.78);}}else if(newPillar||newShelf||(newSarc&&[5,7,9].includes(x)&&[5,9].includes(z))||(newBrazier&&[4,14].includes(x)&&[3,12].includes(z))){/* candidate model occupies this existing blocked tile */}else if(archive){box(out,x,.75,z,.87,1.5,.8,rgb(69,47,36));for(let j=0;j<4;j++){box(out,x,.23+j*.33,z+.42,.81,.06,.09,trim);for(let i=0;i<5;i++)box(out,x-.30+i*.15,.35+j*.33,z+.43,.10,.21,.08,rgb(73+i*13,57+j*12,70+i*8));}}else{box(out,x,.16,z,.91,.32,.91,trim);box(out,x,.91,z,.60,1.45,.60,stone);box(out,x,1.72,z,.82,.18,.82,trim);}}
      if(open&&Math.abs(x-(s.width-1)/2)<1.1){box(out,x,.013,z,.95,.025,.98,p.map(v=>v*1.22));}
    }
    for(let x=2;x<s.width-1;x+=4){if(!hall)facade(out,x,.51,archive?2.75:2.15,accent,s.district);if(archive){box(out,x,1.26,.67,1.10,2.35,.19,rgb(71,52,42));for(let i=0;i<6;i++){box(out,x,.33+i*.32,.79,1.05,.055,.13,trim);for(let j=0;j<7;j++)box(out,x-.43+j*.14,.46+i*.32,.81,.105,.19,.1,rgb(70+11*j,55+9*i,52+8*((i+j)%5)));}}else if(!hall){box(out,x,1.02,.68,.78,1.50,.10,dark);archMasonry(out,x,.77,.48,.37,.72);crystal(out,x,.27,.84,.10,.48,accent);}else{box(out,x,3.72,.37,.36,1.45,.60,stone);cone(out,x,4.43,.37,.38,0,.75,trim,4);}}
    if(hall){carpet(out,9,9.7,1.78,5.4,rgb(104,34,44));for(const x of [3,7,11,15])stainedWindow(out,x,.91);}else if(archive){carpet(out,8,6.4,1.45,6.0,rgb(48,76,86));}
    for(const n of s.sites){ring(out,n.x,n.z,.60,accent);if(['trial','district-exit','district-passage'].includes(n.role)){archMasonry(out,n.x,n.z-.45,.95,.75,.72);crystal(out,n.x,.2,n.z-.4,.14,.48,accent);}else if(n.role==='discovery'){cone(out,n.x,.02,n.z-.38,.27,.23,.24,trim,8);box(out,n.x,.38,n.z-.38,.38,.32,.12,stone);crystal(out,n.x,.48,n.z-.38,.055,.15,accent);}else{for(const d of [-1,1]){box(out,n.x+d*.65,.35,n.z-.45,.21,.7,.21,trim);crystal(out,n.x+d*.65,.8,n.z-.45,.08,.22,accent);}}}
    if(hall){if(!newPillar)for(let x of [4,14])for(let z of [5,9]){box(out,x,2.05,z,.48,.92,.48,stone);box(out,x,2.55,z,.79,.16,.79,trim);cone(out,x,2.63,z,.38,.08,.52,stone,8);crystal(out,x,3.15,z,.10,.32,accent);}for(let r of [1.5,2.1,2.5])ring(out,9,6,r,accent);for(let j=0;j<7;j++){const a=j*Math.PI*2/7;crystal(out,9+Math.cos(a)*2.5,.08,6+Math.sin(a)*2.5,.06,.17,accent);}}
    if(archive){if(!newShelf)for(let x of [3,4,5,11,12,13])for(let z of [4,8]){box(out,x,1.67,z,.94,.19,.88,trim);box(out,x,1.83,z,.83,.12,.8,rgb(71,53,43));}ring(out,8,3.6,.55,accent);crystal(out,8,1.1,3.6,.14,.25,accent);}
    if(s.district==='crypt'){for(let x of [5,6,7,8,9,10])for(let z of [5,9]){if(newSarc&&[5,7,9].includes(x))continue;box(out,x,.42,z,.92,.65,.92,stone);box(out,x,.81,z,.97,.12,.97,trim);rock(out,x,.84,z,.20,.23,.19,bone,x+z);}for(let x of [0,18])for(let z of [4,8,12]){box(out,x,.26,z,.85,.52,1.3,stone);box(out,x,.57,z,.97,.11,1.39,trim);}}
  }
  // The cinematic camera may face the previously open observer side of the room.
  // Bake the rear wall once, and draw it only for interior performance shots so
  // it never obscures the tactical overview. Side bays are part of the normal scene.
  function ritualBay(out,x,z,angle,accent){
    const a=[],ash=rgb(67,73,79),metal=rgb(138,116,76),glass=accent.map(v=>v*.62);
    box(a,0,2.5,-.08,3.35,4.85,.16,ash);box(a,0,.20,.06,3.42,.36,.22,trim);
    for(const d of [-1,1]){box(a,d*1.52,2.52,.12,.26,4.75,.30,trim);box(a,d*1.52,.33,.21,.44,.55,.44,metal);box(a,d*1.52,4.87,.21,.45,.22,.42,trim);}
    box(a,0,2.14,.02,1.92,2.75,.12,dark);archMasonry(a,0,.16,1.02,1.01,3.05);
    for(let i=0;i<7;i++){const xx=(i-3)*.25,top=3.05+.85*Math.sqrt(Math.max(0,1-(xx/1.02)**2));for(let y=1.03,j=0;y<top;y+=.29,j++){const h=Math.min(.263,top-y),col=(i+j)%5===0?rgb(162,120,69):glass.map(v=>v*(.74+.35*hash(i,j,23)));box(a,xx,y+h/2,.11,.218,h,.045,col,true);}box(a,xx,2.05,.17,.027,2.13,.05,metal);}
    box(a,0,1.00,.21,2.15,.17,.33,trim);box(a,0,4.92,.12,3.45,.18,.31,trim);
    for(let i=0;i<5;i++)box(a,(i-2)*.59,.65,.14,.43,.16,.15,ash);
    const sn=Math.sin(angle),cs=Math.cos(angle);for(let i=0;i<a.length;i+=6){out.push(x+a[i]*cs+a[i+2]*sn,a[i+1],z-a[i]*sn+a[i+2]*cs,a[i+3],a[i+4],a[i+5]);}
  }
  // The six trial backdrops share combat coordinates, never collision or damage rules.
  function regionalArena(out,style,accent){
    const shale=rgb(49,54,62),iron=rgb(57,61,67),brass=rgb(146,110,63),ivory=rgb(148,141,111);
    const pil=(x,z,h,col)=>{box(out,x,.17,z,1.05,.34,1.05,col);limb(out,[x,.34,z],[x,h-.35,z],.33,.27,col,12);box(out,x,h-.16,z,.92,.28,.92,col);};
    const stairs=(x,z,w,levels,col)=>{for(let i=0;i<levels;i++)box(out,x,.13*(i+1),z-i*.31,w,.26*(i+1),.33,col);};
    const arch=(x,z,base,r,h,col)=>{for(let i=0;i<20;i++){const a=Math.PI*i/20,b=Math.PI*(i+1)/20;limb(out,[x+r*Math.cos(a),base+h*Math.sin(a),z],[x+r*Math.cos(b),base+h*Math.sin(b),z],.19,.19,col,6);}};
    if(style==='forge'){
      for(let x of [0,3,9,12]){pil(x,-.72,5.8,iron);for(let y of [1,2.5,4])box(out,x,y,-.72,.82,.15,.82,brass);}
      box(out,6,2.2,-1.5,5.1,4.4,.65,shale);arch(6,-1.02,2.1,2.3,2.15,brass);box(out,6,1.10,-1.06,3.8,2.1,.10,rgb(38,23,19));
      for(let i=0;i<11;i++)box(out,4.2+i*.36,1.09,-.96,.115,2.08,.12,iron);
      for(let x of [1,11]){box(out,x,.24,-.05,1.65,.48,1.24,iron);box(out,x,.50,-.05,1.37,.09,.98,accent,true);}
      for(let x of [-2,14])for(let z of [2,6,10]){pil(x,z,4.7,iron);limb(out,[x,4.4,z],[x,4.4,z+2],.18,.18,brass,8);}
    }else if(style==='ossuary'){
      const jade=rgb(94,232,164),moss=rgb(46,72,62);
      // Monumental Subterranean Ossuary Cathedral: tiered reliquary niches, central iron portcullis & overhead gothic ribs
      for(let x of [0,3,9,12]){
        pil(x-1.35,-.72,5.9,shale);box(out,x,2.45,-.98,2.6,4.9,.42,shale);arch(x,-.60,1.42,1.06,1.38,ivory);arch(x,-.60,3.15,.92,1.15,moss);
        box(out,x,.72,-.60,1.82,1.42,.12,dark);box(out,x,3.62,-.62,1.52,1.15,.12,dark);
        for(let row=0;row<4;row++)for(let k=0;k<4;k++){const xx=x-.62+k*.41,y=.38+row*.29;rock(out,xx,y,-.48,.13,.19,.12,ivory,row*5+k);}
        box(out,x,2.65,-.45,2.1,.16,.36,ivory);crystal(out,x,2.82,-.42,.09,.30,jade);
      }
      // Central Ossuary Iron Portcullis Gate with moonlit jade glow
      pil(4.45,-.72,6.2,ivory);pil(7.55,-.72,6.2,ivory);arch(6,-.58,2.85,1.55,1.95,ivory);box(out,6,1.5,-.74,2.7,3.0,.10,rgb(16,32,28));
      for(let i=0;i<7;i++)limb(out,[4.8+i*.4,0,-.62],[4.8+i*.4,3.85,-.62],.045,.045,iron,6);
      for(let y of [.9,1.8,2.7])limb(out,[4.7,y,-.60],[7.3,y,-.60],.04,.04,iron,6);
      box(out,6,2.1,-.68,2.1,2.6,.04,jade.map(v=>v*.28),true);
      // Overhead gothic stone ribs & side sarcophagus vigil shrines
      for(let z of [2,6,9.5]){arch(6,z,4.9,8.4,2.6,shale);}
      for(let x of [-1.85,13.85])for(let z of [2,6,9.5]){
        pil(x,z,5.6,shale);box(out,x,.48,z,1.28,.96,2.28,shale);box(out,x,1.02,z,1.42,.16,2.42,ivory);
        box(out,x,1.16,z,.88,.14,1.72,moss);crystal(out,x,1.34,z,.14,.52,jade);
        box(out,x+(x<0?.78:-.78),2.65,z,.08,1.95,.62,rgb(38,76,62),true);
      }
    }else if(style==='archive'){
      for(let x of [0,3,9,12]){box(out,x,2.2,-.95,2.52,4.4,.47,rgb(57,39,31));for(let j=0;j<5;j++){const y=.43+j*.83;box(out,x,y,-.64,2.46,.105,.57,brass);for(let k=0;k<10;k++){const xx=x-1.01+k*.225,h=.36+hash(j,k,x)*.31;box(out,xx,y+.05+h/2,-.45,.17,h,.25,[rgb(67,93,116),rgb(114,66,52),rgb(85,111,85)][(j+k)%3]);}}pil(x-1.33,-.75,4.7,ivory);}
      arch(6,-.8,2.3,1.35,1.65,brass);for(let j=0;j<3;j++)crystal(out,6,1.0+j*.72,-.42,.22+j*.03,.48,accent);
      for(let x of [-2,14])for(let z of [2,6,10]){box(out,x,2.25,z,.85,4.5,2.9,shale);for(let j=0;j<4;j++)box(out,x+(x<0?.47:-.47),.65+j*.96,z,.15,.12,2.7,brass);}
    }else if(style==='belfry'){
      const amber=rgb(255,176,78),vio=rgb(176,98,236),slate=rgb(36,33,52);
      // Monumental Sunken Gothic Belfry: cathedral buttresses, rose tracery window, hanging vigil braziers & overhead vaults
      stairs(6,.2,8.4,3,slate);
      for(let x of [-1.2,1.6,10.4,13.2]){pil(x,-.78,6.8,slate);box(out,x,3.2,-.78,.95,.18,.95,brass);box(out,x,5.5,-.78,1.05,.22,1.05,ivory);}
      arch(6,-.68,3.2,4.4,3.1,ivory);arch(6,-.72,3.1,3.95,2.7,brass);
      limb(out,[1.2,6.0,-.48],[10.8,6.0,-.48],.26,.26,iron,10);
      // Moonlit gothic rose-window tracery behind the Great Bell
      box(out,6,3.4,-1.45,5.8,5.6,.18,rgb(24,20,42));
      for(let k=0;k<16;k++){const a=k*Math.PI/8,b=(k+1)*Math.PI/8;limb(out,[6+1.85*Math.cos(a),3.8+1.85*Math.sin(a),-1.30],[6+1.85*Math.cos(b),3.8+1.85*Math.sin(b),-1.30],.08,.08,brass,6);if(k%2===0)limb(out,[6,3.8,-1.32],[6+1.8*Math.cos(a),3.8+1.8*Math.sin(a),-1.32],.05,.05,iron,5);}
      box(out,6,3.8,-1.36,2.9,2.9,.04,vio.map(v=>v*.42),true);
      // Twin Gothic Vigil Braziers & Tattered Cathedral Banners flanking the boss dais
      for(let sx of [1.8,10.2]){
        box(out,sx,.45,.65,.95,.90,.95,slate);box(out,sx,.96,.65,1.10,.14,1.10,brass);crystal(out,sx,1.25,.65,.20,.58,amber);
        box(out,sx,3.5,-.28,.82,2.6,.05,rgb(92,38,78),true);box(out,sx,4.82,-.25,.98,.12,.12,brass);
      }
      // Flanking stained-glass cathedral lancet bays + overhead gothic stone ribs
      for(let z of [1.8,5.8,9.8]){ritualBay(out,-2.55,z,Math.PI/2,vio);ritualBay(out,14.55,z,-Math.PI/2,vio);arch(6,z,5.1,8.6,2.8,slate);}
      for(let x of [-1.9,13.9])for(let z of [2.2,6.2,9.8]){pil(x,z,6.1,slate);box(out,x,3.85,z,.94,.16,.94,brass);crystal(out,x,4.15,z,.14,.42,amber);}
    }else if(style==='reliquary'){
      stairs(6,0.0,7.8,3,ivory);for(let x of [0,3,9,12]){pil(x,-.71,5.6,ivory);crystal(out,x,5.64,-.71,.18,.58,accent);}
      for(let i=0;i<32;i++){const a=i*Math.PI/16,b=(i+1)*Math.PI/16;limb(out,[6+1.98*Math.cos(a),3.4+1.98*Math.sin(a),-.67],[6+1.98*Math.cos(b),3.4+1.98*Math.sin(b),-.67],.065,.065,brass,7);if(i%2===0)limb(out,[6+2*Math.cos(a),3.4+2*Math.sin(a),-.66],[6+2.4*Math.cos(a),3.4+2.4*Math.sin(a),-.66],.07,.015,accent,5);}
      crystal(out,6,1.70,-.37,.47,1.45,accent);for(let x of [-2,14])for(let z of [2,6,10]){pil(x,z,5.1,ivory);crystal(out,x,5.15,z,.15,.5,accent);}
    }
  }
  function ritualScene(out,s){
    const theme=arenaTheme(s.ritual?.stage),style=arenaArchitecture(s.ritual?.stage),c=rgb(...theme.accent),p=rgb(...theme.floor.map(v=>Math.round(v*.72+8))),edge=rgb(32,36,39);canvas.dataset.arenaArchitecture=style;
    sceneLamps=[[6,1.5,5,c],[3,1.5,7,gold],[9,1.5,7,gold],[6,1.5,2,c]];
    // Solid surrounding chamber, not an isolated platform in empty space.
    box(out,6,-.35,5,22,.46,20,edge);if(!greenMoonEnabled(s.ritual?.stage))box(out,6,5.4,-2.1,22,3.8,.5,stone);if(style!=='cloister')box(out,6,2.6,-1.85,22,5.3,.55,rgb(57,59,63));if(greenMoonEnabled(s.ritual?.stage)){for(let x=-3;x<=15;x++){box(out,x,.37,-1.7,.99,.74,.6,stone);box(out,x,.81,-1.7,1.01,.14,.75,trim);if(x%3===0){box(out,x,1.64,-1.8,.46,2.9,.55,stone);box(out,x,3.12,-1.8,.75,.18,.75,trim);archMasonry(out,x,-1.49,.9,.65,2.35);}}for(const [x,z] of [[-2,-4],[3,-6],[12,-5],[16,-7]])deadwood(out,x,z,72+x);for(let i=0;i<10;i++){const x=-1+i*1.5,z=-3.8-(i%3)*.7;box(out,x,.28,z,.34,.56,.18,rgb(30,36,30));cone(out,x,.56,z,.21,0,.15,rgb(35,40,35),4);}}else{if(style==='cloister')for(let x=-3;x<=15;x+=3){box(out,x,4.15,-1.8,.35,2.4,.45,trim);archMasonry(out,x,-1.49,1.05,.8,3.3);}if(style==='cloister')for(let x=-3;x<=15;x++){box(out,x,1.65,-1.7,.99,3.3,.6,stone);box(out,x,3.38,-1.7,1.01,.16,.75,trim);if(x%3===0){archMasonry(out,x,-1.33,1.15,.78,1.72);box(out,x,1.48,-1.32,.85,1.85,.05,dark);box(out,x,1.54,-1.27,.49,1.34,.035,rgb(...theme.banner),true);}}}
    if(greenMoonEnabled(s.ritual?.stage)){
      if(globalThis.SKELL_CANDIDATES?.qualification?.r6Cathedral===true){for(const x of [-3,0,12,15]){box(out,x,2.35,-2.3,.55,4.7,.65,stone);box(out,x,4.75,-2.3,.76,.19,.76,trim);cone(out,x,5.04,-2.3,.34,0,.95,trim,8);for(let j=0;j<3;j++)box(out,x,1.1+j*1.3,-2.0,.7,.12,.6,trim);}for(const x of [-1.5,13.5])archMasonry(out,x,-2.1,1.6,1.3,3.05);}
      for(let i=0;i<17;i++){const x=-14+i*2.6,z=-13-(i%4)*1.35;rock(out,x,-.65,z,2.4,1.1+hash(i,31)*1.7,3.4,rgb(17,24,19),i);}
      for(const [x,z,scale] of [[-2,-14,.47],[4.8,-18,.57],[17,-17,.50]]){box(out,x,-1.1,z,2.5*scale,2.25,2.5*scale,rgb(24,30,24));}
      for(const [x,z] of [[-3.8,-2.6],[14.7,-2.1],[.5,-5.5],[10,-7]])deadwood(out,x,z,94+x);
      // Low irregular grave markers and amber candles outside the combat circle.
      for(let i=0;i<13;i++){const x=-.5+i*1.12,z=-2.5-(i%3)*.5,h=.35+hash(i,83)*.30;box(out,x,h*.5,z,.30,h,.16,rgb(34,38,32));box(out,x,h+.02,z,.37,.065,.20,rgb(48,50,41));if(i%4===0){box(out,x+.32,.14,z+.08,.06,.28,.06,rgb(171,151,103));crystal(out,x+.32,.34,z+.08,.035,.1,rgb(230,149,65));}}
    }
    for(let z=-1;z<=12;z++){for(const x of [-3,15]){box(out,x,3.55,z,.6,7.1,.99,stone);box(out,x,4.38,z,.73,.16,1.01,trim);if(z%3===0){box(out,x,2.2,z,.83,4.4,.23,trim);}}}
    ritualCloseWall=[];if(s.ritual?.mode==='adaptive'){const accent=rgb(...theme.accent);if(style==='cloister')for(let z=1.5;z<=10;z+=4){ritualBay(out,-2.64,z,Math.PI/2,accent);ritualBay(out,14.64,z,-Math.PI/2,accent);}
    for(let z=11;z<=13;z++)for(let x=-2;x<=14;x++)box(out,x,-.11,z,.98,.2,.98,p.map(v=>v*(.83+.22*hash(x,z,42))));
    ritualCloseWall=[];box(ritualCloseWall,6,3.45,12.75,18.5,6.9,.55,stone);for(let x=0;x<=12;x+=4)ritualBay(ritualCloseWall,x,12.43,Math.PI,accent);}
    for(let x=-2;x<=14;x+=2){box(out,x,.09,-.8,1.7,.18,.9,trim);}
    if(style==='cloister'){if(greenMoonEnabled(s.ritual?.stage)){for(let x of [0,12])facade(out,x,-1.22,2.65,gold,'ritual');}else for(let x=0;x<=12;x+=3){facade(out,x,-1.22,3.35,gold,'ritual');box(out,x,4.6,-1.57,.85,.2,.22,trim);}}
    if(style==='cloister'){if(greenMoonEnabled(s.ritual?.stage)){for(let x of [-2,14]){box(out,x,2.5,-1.42,.28,3.2,.38,trim);box(out,x,4.15,-1.42,.45,.16,.48,trim);}}else for(let x=-2;x<=14;x+=4){box(out,x,3.85,-1.42,.22,1.5,.38,trim);box(out,x,4.65,-1.42,.45,.16,.48,trim);}}
    regionalArena(out,style,c);for(let z=0;z<11;z++)for(let x=0;x<13;x++){const h=hash(x,z,42),distC=Math.hypot(x-6,z-5),vig=style==='belfry'?Math.max(.36,1.-distC*.078):1.;const brL=Math.exp(-((x-1.8)**2+(z-.65)**2)*.24),brR=Math.exp(-((x-10.2)**2+(z-.65)**2)*.24),brFL=Math.exp(-((x+1.2)**2+(z-6.2)**2)*.14),brFR=Math.exp(-((x-13.2)**2+(z-6.2)**2)*.14);const warm=style==='belfry'?Math.min(1.,brL+brR+brFL*.75+brFR*.75):0;const baseCol=style==='belfry'?rgb(34,30,48):greenMoonEnabled(s.ritual?.stage)?rgb(34,39,32):p;const tileCol=[baseCol[0]*vig*(.82+.24*h)+warm*.42,baseCol[1]*vig*(.82+.24*h)+warm*.24,baseCol[2]*vig*(.82+.24*h)+warm*.06];box(out,x,-.11,z,.96,.2,.96,tileCol);}
    if(style!=='cloister')for(let x of [.6,11.4])for(let z=1;z<11;z+=2){const col=c.map(v=>v*.62);if(style==='archive')box(out,x,.003,z,.56,.028,1.72,col);else if(style==='forge'){box(out,x,.003,z,.38,.028,1.82,col);for(let j=0;j<4;j++)box(out,x,.024,z-.66+j*.44,.58,.025,.055,dark);}else if(style==='ossuary')box(out,x,.003,z,.65,.028,1.43,rgb(104,113,94));else if(style==='belfry')for(let j=0;j<3;j++)box(out,x,.003,z-.52+j*.52,.71,.028,.1,col);else{box(out,x,.003,z,.9,.028,1.65,rgb(126,113,72));box(out,x,.02,z,.70,.025,1.43,dark);}}

    if(style==='cloister'&&!greenMoonEnabled(s.ritual?.stage))for(let i=0;i<12;i++){const a=i*Math.PI/6;if(Math.sin(a)>.35)continue;const x=6+5.7*Math.cos(a),z=5+4.8*Math.sin(a);box(out,x,.12,z,.82,.24,.82,trim);box(out,x,1.25,z,.38,2.2,.38,stone);box(out,x,2.4,z,.64,.20,.64,trim);crystal(out,x,2.55,z,.12,.34,i%2?gold:green);}
    if(greenMoonEnabled(s.ritual?.stage)){
      const cx=6,cz=5,stoneRing=rgb(43,49,42),rune=rgb(105,149,87),faint=rgb(61,86,55),iron=rgb(83,82,68);
      const point=(r,a,y)=>[cx+r*Math.cos(a),y,cz+r*Math.sin(a)];
      const band=(r,w,col,y,n=96)=>{for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri(out,point(r,a,y),point(r-w,b,y),point(r,b,y),col,true);tri(out,point(r,a,y),point(r-w,a,y),point(r-w,b,y),col,true);}};
      band(3.86,.18,stoneRing,.04);band(3.72,.024,rune,.045);band(3.48,.024,iron,.045);band(2.95,.020,faint,.045);band(1.12,.036,rune,.045);band(.84,.020,iron,.045);
      for(let i=0;i<36;i++){const a=i*Math.PI/18,b=a+.075;tri(out,point(3.64,a,.048),point(3.55,b,.048),point(3.53,a,.048),rune,true);if(i%3===0){const q=point(3.30,a,.05),u=point(3.14,a-.055,.05),v=point(3.14,a+.055,.05);tri(out,q,u,v,iron,true);}}
      for(let i=0;i<8;i++){const a=i*Math.PI/4;const a0=point(1.13,a,.048),a1=point(2.90,a+.055,.048),a2=point(2.90,a-.055,.048);tri(out,a0,a1,a2,faint,true);const x=cx+3.15*Math.cos(a),z=cz+3.15*Math.sin(a);ring(out,x,z,.26,iron);}
      for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,x=cx+4.45*Math.cos(a),z=cz+4.45*Math.sin(a);box(out,x,.08,z,.22,.16,.22,stoneRing);for(let j=0;j<3;j++){const dx=(j-1)*.08;box(out,x+dx,.20+j*.035,z,.045,.20+j*.07,.045,rgb(160,147,103));crystal(out,x+dx,.32+j*.07,z,.028,.075,rgb(229,158,69));}}
    }else{
    for(let r of s.ritual?.directorVersion===2?[3.82]:assetRenderer?.ready('ritual_dais_floor')?[3.6,3.82]:[2.05,2.35,3.6,3.82])ring(out,6,5,r,c);
    for(let i=0;i<8;i++){const a=i*Math.PI/4,x=6+3.1*Math.cos(a),z=5+3.1*Math.sin(a);if(s.ritual?.directorVersion!==2)ring(out,x,z,.31,gold);crystal(out,x,.02,z,.08,.18,c);}
    }
    if(style==='cloister')for(let x of [1,11]){box(out,x,.45,1,.8,.9,.8,edge);crystal(out,x,1.0,1,.25,.65,c);}
    for(let j=0;j<8;j++){let a=j*Math.PI/4;crystal(out,6+4.6*Math.cos(a),.06,5+3.7*Math.sin(a),.055,.16,gold);}
  }
  function rebuild(s){r14Lighting=!!s.resonant;rasterBackground=null;staticProjection=null;sceneLamps=[];staticChunks=[];const out=[];const ch=s.chapter;const floor=[rgb(77,94,81),rgb(89,98,103),rgb(106,90,71)][ch];const wall=[rgb(61,71,61),rgb(76,83,89),rgb(93,79,64)][ch];
    if(s.ritual)ritualScene(out,s);else if(s.district)districtScene(out,s);else if(s.town){if(s.interior)workshopScene(out,s);else settlementScene(out,s);}else if(s.coopTrial){if(s.wilderness)wildernessScene(out,s);else causewayScene(out,s);}else if(s.expedition){expeditionScene(out,s);}else{
    // Forest floor has shared-edge irregular triangles instead of visible grid squares.
    for(let z=-3;z<=11;z++)for(let x=-3;x<=15;x++){if(x>=0&&x<=12&&z>=0&&z<=8)continue;terrain(out,x,z,ch,false);if(ch===0&&z<=0&&hash(x,z,15)>.78)tree(out,x,z,7);}
    for(let z=0;z<9;z++)for(let x=0;x<13;x++){const n=(x*47+z*73+ch*13)%19,open=s.tiles[z*13+x];terrain(out,x,z,ch,open);if(!open){const edge=x===0||x===12||z===0||z===8;if(ch===0){tree(out,x+(hash(x,z,10)-.5)*.28,z+(hash(x,z,11)-.5)*.28,n);if(n%3===0)rock(out,x+.24,0,z+.25,.25,.29,.21,stone,n);}else{const h=edge?1.65:.82;for(let row=0;row<3;row++){let yy=(row+.5)*h/3;for(let b=0;b<2;b++)box(out,x+(b-.5)*.47,yy,z,.455,h/3-.025,.92,wall.map(v=>v*(.8+.27*hash(x+b,z,row))));}box(out,x,h+.04,z,.98,.08,.97,trim);if(n%3===0)model(out,'Column',x,h,z,.0058,stone);}}}
    // Shared landmarks: same R5 modular geometry, with clear objectives above terrain.
    model(out,'Portal',11,0,1,.0085,stone,0);model(out,'Column',10.2,0,1,.007,trim);model(out,'Column',11.8,0,1,.007,trim);ring(out,11,1,.43,green);
    for(let i=0;i<3;i++){const [x,z]=s.markers[i];model(out,'Shrine',x,0,z,.0038,trim);lantern(out,x+.38,z+.35);}
    for(const [x,z] of [[1,1],[3,1],[5,7],[9,7],[11,4]])if(s.tiles[z*13+x])lantern(out,x-.35,z-.35);
    // Distant jagged terrain provides a readable silhouette without collision claims.
    for(let i=0;i<12;i++){let x=-5+i*1.9;rock(out,x,-.5,-4.5,1.8,2.4+hash(i,0,2)*2.3,1.8,rgb(43,53,61),i);}
    }
    if(gl){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);}else {staticMesh=out;
      if(s.expedition){const chunks=new Map();for(let i=0;i<out.length;i+=18){let x=(out[i]+out[i+6]+out[i+12])/3,z=(out[i+2]+out[i+8]+out[i+14])/3,k=Math.floor(x/4)+':'+Math.floor(z/4);let part=chunks.get(k);if(!part){part={mesh:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};chunks.set(k,part);}for(let j=0;j<3;j++){for(let a=0;a<3;a++){let v=out[i+j*6+a];part.min[a]=Math.min(part.min[a],v);part.max[a]=Math.max(part.max[a],v);}}for(let j=0;j<18;j++)part.mesh.push(out[i+j]);}staticChunks=Array.from(chunks.values());}
    }staticCount=out.length/6;
  }
  function actor(out,x,z,kind,t,walking=false,heading=0,key=kind+':'+x+':'+z,override=null){
    if(kind==='player'&&assetRenderer){const elapsed=t-actionStart,clip=override?.clip||(elapsed>=0&&elapsed<.65?(actionKind===8?'Dodge':'Cast'):walking?'Walk':'Idle');if(assetRenderer.enqueue('returned-'+['ash','crimson','verdant'][styleIndex],x,0,z,1.02,heading,clip,override?.time??(clip==='Idle'||clip==='Walk'?t:elapsed),clip==='Idle'||clip==='Walk',key))return;}
const player=kind==='player',variant=['warden','stalker','sentinel','boss'].indexOf(kind),foe=kind==='enemy'||variant>=0,c=player?[rgb(43,52,54),rgb(104,48,57),rgb(42,91,65)][styleIndex]:foe?(variant<0?rgb(112,53,49):[rgb(117,53,39),rgb(63,82,123),rgb(112,87,46),rgb(97,39,53)][variant]):kind==='merchant'?rgb(99,74,44):kind==='craft'?rgb(57,82,96):rgb(81,104,82);let bob=walking?Math.sin(t*15)*.045:Math.sin(t*2.2)*.012;const size=variant===3?1.65:variant===2?1.32:foe?1.18:1;const elapsed=t-actionStart,pose=player&&elapsed>=0&&elapsed<.48?Math.sin(Math.PI*elapsed/.48):0,casting=player&&(actionKind===6||actionKind===7);if(player&&actionKind===8)bob-=pose*.15;let sn=Math.sin(heading),cs=Math.cos(heading);function local(a,b,d){return [x+a*cs+d*sn,b*size+bob,z-a*sn+d*cs]};
    if(state?.resonant)shadow(out,x,z,foe?.41:.34);
    ring(out,x,z,foe?.36:.29,foe?red:player?green:gold);
    // Hierarchical joint chains: each foot/hand inherits the upstream joint pose.
    // Geometry remains rigid low-poly pieces, not a professionally skinned mesh.
    let hip=.51,shoulder=.94,rightHand=null;for(let side of [-1,1]){let phase=walking?Math.sin(t*12+side*Math.PI/2):0,thigh=phase*.49,knee=Math.max(0,-phase)*.75;let a=[side*.10,hip,0],b=[a[0],a[1]-.24*Math.cos(thigh),a[2]+.24*Math.sin(thigh)],c1=[b[0],b[1]-.24*Math.cos(thigh-knee),b[2]+.24*Math.sin(thigh-knee)];limb(out,local(...a),local(...b),.066,.047,bone);limb(out,local(...b),local(...c1),.048,.034,bone);let p=local(c1[0],Math.max(.045,c1[1]),c1[2]+.045);box(out,...p,.13,.09,.23,dark);}
    model(out,'Mantle',x,.60*size+bob,z,.0058*size,c,heading);model(out,'Hood',x,1.03*size+bob,z,.0068*size,c,heading);
    // Sculpted face and jaw, shadowed eye sockets and glowing pupils.
    let face=local(0,1.02,.123);rock(out,face[0],face[1]-.075,face[2],.096*size,.19*size,.061*size,bone,4);let jaw=local(0,.963,.155);box(out,...jaw,.108,.062,.062,bone);for(let side of [-1,1]){let e=local(side*.046,1.065,.181);box(out,...e,.064,.040,.025,dark);let pupil=local(side*.046,1.066,.197);box(out,...pupil,.026,.015,.016,foe?red:player?green:gold,true);let swing=walking?Math.sin(t*12-side*Math.PI/2)*.48:0;let a=[side*.185,shoulder,0],b=[side*.23,shoulder-.19*Math.cos(swing+pose*.55),.19*Math.sin(swing+pose*.55)],w=[side*.245,b[1]-.17*Math.cos(swing+pose*1.8),b[2]+.17*Math.sin(swing+pose*1.8)];limb(out,local(...a),local(...b),.078,.051,trim);limb(out,local(...b),local(...w),.045,.031,bone);if(side===1)rightHand=w;let hand=local(...w);rock(out,hand[0],hand[1]-.025,hand[2],.039,.08,.039,bone,side);}
    if(state?.expedition){
      for(let side of [-1,1]){const a=local(side*.27,.98,0);cone(out,a[0],a[1],a[2],.10*size,.028*size,.15*size,trim,7);}
      if(state.resonant&&player){
        // Original Returned silhouette: dark segmented longcoat, metal headphones and illuminated spine motif.
        const coat=c.map(v=>v*.72),edge=rgb(92,106,98);
        for(let side of [-1,1]){let a=local(side*.17,.69,-.10),b=local(side*.18,.27,-.16),q=local(side*.32,.28,-.18),r=local(side*.25,.67,-.12);tri(out,a,b,q,coat);tri(out,a,q,r,coat);limb(out,b,q,.009,.009,edge,4);}
        // Curved, multi-row cloth with uneven hem and moving folds; decorative only.
        const sway=walking?Math.sin(t*11)*.045:Math.sin(t*2)*.012;
        const cols=14,rows=8,cp=(j,k)=>{let u=j/cols*2-1,v=k/rows,w=.245+.085*v;return local(u*w+sway*v*v,.91-v*.79+v*v*(.035*Math.sin(j*2.4)+.06*Math.abs(u)),-.18-.085*v-.045*(1-u*u)+.022*Math.cos(j*2.2+v*2.7)+.022*Math.sin(t*3+u*5)*v*v);};
        for(let j=0;j<cols;j++)for(let k=0;k<rows;k++){const a=cp(j,k),b=cp(j,k+1),d=cp(j+1,k+1),e=cp(j+1,k),shade=coat.map(v=>v*(.85+.33*hash(j,0,8)+.11*Math.sin(j*1.8)));tri(out,a,b,d,shade);tri(out,a,d,e,shade);}
        for(let j=0;j<cols;j++){limb(out,cp(j,rows),cp(j+1,rows),.006,.005,edge.map(v=>v*.52),4);}
        for(let side of [-1,1]){let k=side<0?0:cols;for(let j=0;j<rows;j++)limb(out,cp(k,j),cp(k,j+1),.008,.006,edge.map(v=>v*.72),4);
          // Circular metallic earcups and inset green LED around the outer rim.
          const a=local(side*.185,1.135,.015),b=local(side*.259,1.135,.015),d=local(side*.269,1.135,.015);limb(out,a,b,.087,.075,dark,16);limb(out,b,d,.072,.068,edge,16);
          for(let i=0;i<16;i++){let q=i*Math.PI/8,r=(i+1)*Math.PI/8;limb(out,local(side*.272,1.135+.052*Math.cos(q),.015+.052*Math.sin(q)),local(side*.272,1.135+.052*Math.cos(r),.015+.052*Math.sin(r)),.004,.004,green,4);}}
        // Ceremonial greatsword silhouette on the back, not a new combat weapon.
        const h=local(.245,.95,-.29),tip=local(-.29,.15,-.30),guard=local(.184,.86,-.30);
        limb(out,tip,guard,.016,.043,rgb(139,157,153),4);limb(out,local(-.285,.17,-.326),local(.178,.86,-.326),.006,.006,green,4);limb(out,local(.09,.92,-.30),local(.29,.80,-.30),.024,.024,trim,6);limb(out,guard,h,.025,.019,dark,8);crystal(out,h[0],h[1],h[2],.025,.06,green);
        for(let j=0;j<8;j++){const a=Math.PI*j/8,b=Math.PI*(j+1)/8;limb(out,local(.195*Math.cos(a),1.13+.21*Math.sin(a),.012),local(.195*Math.cos(b),1.13+.21*Math.sin(b),.012),.020,.020,dark,5);}
        for(let j=0;j<4;j++)for(let side of [-1,1])limb(out,local(0,.63+j*.052,-.295),local(side*.095,.66+j*.052,-.302),.008,.007,green,4);
        const sig=[local(0,.86,-.292),local(-.057,.795,-.292),local(0,.73,-.30),local(.057,.795,-.292)];tri(out,sig[0],sig[1],sig[2],green,true);tri(out,sig[0],sig[2],sig[3],green,true);
      }
      const badge=local(0,.81,-.19);crystal(out,badge[0],badge[1]-.07,badge[2],.058*size,.15*size,player?green:variant===1?rgb(160,166,255):gold);
      if(variant===2||variant===3)for(let j of [-1,1]){let horn=local(j*.14,1.25,0);cone(out,horn[0],horn[1],horn[2],.055*size,.008,.21*size,variant===3?red:gold,7);}
    }
    if(player&&casting&&pose>.08)ring(out,x,z,.33+pose*.36,green);if(player||foe){let p=local(.25,.47+(casting?pose*.2:0),.06+(casting?pose*.23:0));if(state?.resonant&&player){const [hx,hy,hz]=rightHand||[.25,.53,.06],a=local(hx,hy-.30,hz),b=local(hx,hy+.25,hz);limb(out,a,b,.037,.023,trim,6);for(let side of [-1,1]){let tip=local(hx+side*.105,hy+.52,hz);limb(out,b,tip,.025,.013,green,5);crystal(out,tip[0],tip[1],tip[2],.035,.14,green);}}else {box(out,...p,.05,.72,.06,foe?red:bone);let g=local(.25,.21,.06);box(out,...g,.19,.05,.07,trim);}}
  }
  function matrix(e,target,aspect){const f=unit(sub(target,e)),r=unit(cross(f,[0,1,0])),u=cross(r,f),near=.1,far=80,scale=1/Math.tan(Math.PI/7);const V=[r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,e),-dot(u,e),dot(f,e),1],P=[scale/aspect,0,0,0,0,scale,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];const m=[];for(let c=0;c<4;c++)for(let row=0;row<4;row++)m[c*4+row]=P[row]*V[c*4]+P[4+row]*V[c*4+1]+P[8+row]*V[c*4+2]+P[12+row]*V[c*4+3];return new Float32Array(m);}
  function drawBuffer(b,count){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(col);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,count);}
  // Software projection shares the exact triangle scene; painter sorting is a
  // fallback, not a substitute for the hardware depth buffer on supported GPUs.
  // Depth-buffered CPU renderer: visibility is evaluated per pixel, not by
  // triangle-centroid order. Cache the static color AND depth at a settled camera.
  const rasterCanvas=soft?document.createElement('canvas'):null,rasterCtx=soft?rasterCanvas.getContext('2d',{alpha:false}):null;
  let rasterImage=null,rasterDepth=null,rasterBackground=null;
  function drawSoftware(meshes,m,eye,fog,w,h){const started=performance.now();
    const scale=Math.min(1,Math.sqrt(1300000/(w*h))),rw=Math.max(1,Math.round(w*scale)),rh=Math.max(1,Math.round(h*scale));
    if(!rasterImage||rasterImage.width!==rw||rasterImage.height!==rh){rasterCanvas.width=rw;rasterCanvas.height=rh;rasterImage=rasterCtx.createImageData(rw,rh);rasterDepth=new Float32Array(rw*rh);rasterBackground=null;}
    const pixels=new Uint32Array(rasterImage.data.buffer),little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1,pack=(r,g,b)=>little?((255<<24)|(b<<16)|(g<<8)|r):((r<<24)|(g<<16)|(b<<8)|255);
    function background(){rasterDepth.fill(0);if(rasterBackground){pixels.set(rasterBackground);return;}if(state?.interior){for(let y=0;y<rh;y++){let v=Math.round(12+7*y/rh);pixels.fill(pack(v,v+4,v+3),y*rw,(y+1)*rw);}rasterBackground=pixels.slice();return;}
      function noise(x,y,seed){let ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(ix,iy,seed)*(1-a)+hash(ix+1,iy,seed)*a)*(1-b)+(hash(ix,iy+1,seed)*(1-a)+hash(ix+1,iy+1,seed)*a)*b;}
      const sky=lighting.sky||[[13,21,39],[49,64,77],[22,35,34]],orb=lighting.orb||{x:.72,y:.17,color:[214,219,228]};const cw=96,ch=64,cloud=new Float32Array(cw*ch);for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)cloud[y*cw+x]=.55*noise(x/13,y/7,9)+.3*noise(x/5,y/3,5)+.15*noise(x/2,y/2,8);
      for(let y=0;y<rh;y++){let a=y/rh,lo=a<.55?sky[0]:sky[1],hi=a<.55?sky[1]:sky[2],q=a<.55?a/.55:(a-.55)/.45,c=lo.map((v,i)=>v+(hi[i]-v)*q);for(let x=0;x<rw;x++){let d=Math.hypot((x-rw*orb.x)/rh,(y-rh*orb.y)/rh),moon=Math.max(0,1-d/.21)**3*.45+(d<.029?.58:0),n=cloud[Math.min(ch-1,Math.floor(y*ch/rh))*cw+Math.min(cw-1,Math.floor(x*cw/rw))],veil=(n-.45)*35*Math.max(0,1-a*1.5);pixels[y*rw+x]=pack(...c.map((v,i)=>Math.max(0,Math.min(255,Math.round(v+(orb.color[i]-v)*Math.min(1,moon)+veil)))));}}if(vista){const k=Math.max(rw/vista.width,rh/vista.height),dw=vista.width*k,dh=vista.height*k;rasterCtx.fillStyle='#0b151b';rasterCtx.fillRect(0,0,rw,rh);rasterCtx.drawImage(vista,(rw-dw)/2,(rh-dh)*.38,dw,dh);const img=rasterCtx.getImageData(0,0,rw,rh).data;for(let i=0;i<pixels.length;i++){let j=i*4;pixels[i]=pack(img[j]*.65|0,img[j+1]*.77|0,img[j+2]*.84|0);}}rasterBackground=pixels.slice();}
    function raster(mesh,material=false){let count=0;for(let i=0;i<mesh.length;i+=18){const p=[];let dist=0,valid=true;for(let j=0;j<3;j++){let k=i+j*6,x=mesh[k],y=mesh[k+1],z=mesh[k+2],cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<.12){valid=false;break;}let sx=(m[0]*x+m[4]*y+m[8]*z+m[12])/cw,sy=(m[1]*x+m[5]*y+m[9]*z+m[13])/cw;p.push([(sx*.5+.5)*rw,(.5-sy*.5)*rh,1/cw]);dist+=(x-eye[0])**2+(y-eye[1])**2+(z-eye[2])**2;}
      if(!valid)continue;const [a,b,c]=p,minx=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),maxx=Math.min(rw-1,Math.floor(Math.max(a[0],b[0],c[0])-.5)),miny=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),maxy=Math.min(rh-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));if(minx>maxx||miny>maxy)continue;
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(area)<1e-8)continue;++count;
      const f=Math.min(.85,1-Math.exp(-dist/3*(state?.expedition&&view==='overview'?.00017:.0016)*(lighting.densityScale||1))),bright=Math.max(mesh[i+3],mesh[i+4],mesh[i+5]),emission=Math.min(1,Math.max(0,(bright-.65)/.35)),base=[0,1,2].map(j=>Math.min(255,Math.round(255*(mesh[i+3+j]*(lighting.ambient[j]+(1-lighting.ambient[j])*emission)*(1-f)+fog[j]*f)))),color=pack(...base);
      const worldA=[mesh[i]*a[2],mesh[i+1]*a[2],mesh[i+2]*a[2]],worldB=[mesh[i+6]*b[2],mesh[i+7]*b[2],mesh[i+8]*b[2]],worldC=[mesh[i+12]*c[2],mesh[i+13]*c[2],mesh[i+14]*c[2]];
      const tx=worldA[0]-worldC[0],ty=worldA[1]-worldC[1],tz=worldA[2]-worldC[2],sx=worldB[0]-worldC[0],sy=worldB[1]-worldC[1],sz=worldB[2]-worldC[2],shade=material&&state?.resonant&&Math.max(...base)<180;
      const grain=(x,y,z)=>{let h=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))&255)/255;};
      const ux=(b[1]-c[1])/area,vx=(c[1]-a[1])/area,dx=ux*(a[2]-c[2])+vx*(b[2]-c[2]);
      for(let y=miny;y<=maxy;y++){const yy=y+.5,xx=minx+.5;let u=((b[0]-xx)*(c[1]-yy)-(b[1]-yy)*(c[0]-xx))/area,v=((c[0]-xx)*(a[1]-yy)-(c[1]-yy)*(a[0]-xx))/area,z=c[2]+u*(a[2]-c[2])+v*(b[2]-c[2]),idx=y*rw+minx;
        for(let x=minx;x<=maxx;x++,idx++,u+=ux,v+=vx,z+=dx){if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001&&z>rasterDepth[idx]){rasterDepth[idx]=z;if(shade){const inv=1/z,wx=(worldC[0]+u*tx+v*sx)*inv,wy=(worldC[1]+u*ty+v*sy)*inv,wz=(worldC[2]+u*tz+v*sz)*inv;let f1=grain(Math.floor(wx*36),Math.floor(wy*36),Math.floor(wz*36)),f2=grain(Math.floor(wx*7),Math.floor(wy*7),Math.floor(wz*7));let edge=1-Math.min(1,Math.abs(Math.sin(wx*3.14159*4))*9,Math.abs(Math.sin(wz*3.14159*4))*9);let k=.87+.16*f1+.10*f2-(Math.abs(wy)<.12?edge*.08:0);let glint=0;if(Math.abs(wy)<.035){const puddle=grain(Math.floor(wx*2),0,Math.floor(wz*2));if(puddle>.70){const vx=eye[0]-wx,vy=eye[1]-wy,vz=eye[2]-wz,invLen=1/Math.sqrt(vx*vx+vy*vy+vz*vz);let spec=Math.max(0,(.38*vx+.84*vy-.52*vz)*invLen);glint=Math.pow(spec,12)*18*(puddle-.70)/.30;}}pixels[idx]=pack(Math.min(255,base[0]*k+glint*.65|0),Math.min(255,base[1]*k+glint*.85|0),Math.min(255,base[2]*k+glint|0));}else pixels[idx]=color;}}}
    }return count;}
    const key=`${chapter}/${rw}/${rh}/${Array.from(m).join(',')}`,cacheHit=staticProjection?.key===key;let count=0;
    if(cacheHit){pixels.set(staticProjection.pixels);rasterDepth.set(staticProjection.depth);count=staticProjection.count;}
    else{background();function visible(chunk){const corners=[];for(let x of [chunk.min[0],chunk.max[0]])for(let y of [chunk.min[1],chunk.max[1]])for(let z of [chunk.min[2],chunk.max[2]])corners.push([m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[3]*x+m[7]*y+m[11]*z+m[15]]);return !corners.every(p=>p[2]<.12)&&!corners.every(p=>p[0]<-p[2])&&!corners.every(p=>p[0]>p[2])&&!corners.every(p=>p[1]<-p[2])&&!corners.every(p=>p[1]>p[2]);}
      if(staticChunks.length){const parts=staticChunks.filter(visible);for(let p of parts)count+=raster(p.mesh,true);canvas.dataset.visibleChunks=parts.length+'/'+staticChunks.length;}else count=raster(meshes[0],true);staticProjection={key,pixels:pixels.slice(),depth:rasterDepth.slice(),count};}
    count+=raster(meshes[1]);
    if(state?.resonant){const lamps=sceneLamps.map(l=>({l,d:(l[0]-eye[0])**2+(l[1]-eye[1])**2+(l[2]-eye[2])**2})).sort((a,b)=>a.d-b.d).slice(0,12);
      for(const {l} of lamps){let [x,y,z,c]=l,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<.22)continue;const px=((m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5)*rw,py=(.5-(m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5)*rh,cx=Math.round(px),cy=Math.round(py);if(cx<0||cy<0||cx>=rw||cy>=rh||rasterDepth[cy*rw+cx]>1/w+.06)continue;const r=Math.min(86,Math.max(5,rh*.19/w));for(let yy=Math.max(0,Math.floor(py-r));yy<=Math.min(rh-1,Math.ceil(py+r));yy++)for(let xx=Math.max(0,Math.floor(px-r));xx<=Math.min(rw-1,Math.ceil(px+r));xx++){const d=((xx-px)**2+(yy-py)**2)/(r*r);if(d>=1)continue;const index=yy*rw+xx,k=(1-d)**3*.24;if(rasterDepth[index]>1/w+.14)continue;const i=index*4;for(let j=0;j<3;j++)rasterImage.data[i+j]=Math.min(255,rasterImage.data[i+j]+Math.round(c[j]*255*k));}}
    }rasterCtx.putImageData(rasterImage,0,0);soft.drawImage(rasterCanvas,0,0,w,h);
    canvas.dataset.softwareFrameMs=(performance.now()-started).toFixed(2);canvas.dataset.visibleTriangles=String(count);canvas.dataset.staticProjectionCache=String(cacheHit);canvas.dataset.softwareDepth='true';
  }
  let orbit=0,zoom=1,drag=null,assetLayout='',cameraVelocity=[0,0,0];
  const canOrbit=()=>state?.town&&!state.ritual&&view!=='overview';
  const onWheel=e=>{if(!canOrbit())return;e.preventDefault();zoom=Math.max(.68,Math.min(1.65,zoom*Math.exp(e.deltaY*.001)));};
  const onDown=e=>{if(!canOrbit()||!(e.button===2||e.altKey&&e.button===0))return;e.preventDefault();drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture?.(e.pointerId);};
  const onMove=e=>{if(drag?.id!==e.pointerId)return;orbit=(orbit+(drag.x-e.clientX)*.009)%(Math.PI*2);drag.x=e.clientX;};
  const onUp=e=>{if(drag?.id===e.pointerId)drag=null;};const onMenu=e=>{if(canOrbit())e.preventDefault();};
  for(const [name,fn] of [['pointerdown',onDown],['pointermove',onMove],['pointerup',onUp],['pointercancel',onUp],['lostpointercapture',onUp],['contextmenu',onMenu]])canvas.addEventListener(name,fn);
  canvas.addEventListener('wheel',onWheel,{passive:false});
  function orbitEye(x,z,eye){const a=eye[0]-x,b=eye[2]-z;return [x+zoom*(a*Math.cos(orbit)+b*Math.sin(orbit)),1.05+zoom*(eye[1]-1.05),z+zoom*(-a*Math.sin(orbit)+b*Math.cos(orbit))];}
  function safeGardenEye(x,z,district){return ['garden','woodland'].includes(district)?[x+1.05,3.25,z+4.35]:district==='cathedral'?[x+.7,3.45,z+4.5]:[x+.55,2.75,z+3];}
  function frame(now){raf=0;if(!state||lost||canvas.hidden)return;if(soft&&now-last<65){raf=requestAnimationFrame(frame);return;}let dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;let t=now/1000;if(assetRenderer&&state.district){const key=state.district==='hall'?'gothic_fluted_pillar':state.district==='archive'?'archive_bookshelf':state.district==='cathedral'?'gothic_fluted_pillar':state.district==='woodland'?'hollowwood_gnarled_tree':'catacomb_sarcophagus',signature=state.district+':'+assetRenderer.ready(key)+':'+(state.district==='crypt'&&assetRenderer.ready('catacomb_ritual_brazier'))+':'+(state.district==='woodland'&&assetRenderer.ready('graveyard_headstone'))+':'+(state.district==='woodland'&&assetRenderer.ready('ruined_causeway_arch'))+':'+(state.district==='woodland'&&assetRenderer.ready('graveyard_mausoleum'));const extended=signature+':'+r2ArtPlacements(state).map(p=>p.id+':'+assetRenderer.ready(p.id)).join(',');if(extended!==assetLayout){assetLayout=extended;rebuild(state);}}if(assetRenderer&&state.ritual){const dk=ritualDaisKey(state.ritual.stage),signature='ritual:'+dk+':'+assetRenderer.ready(dk)+':'+assetRenderer.ready('ritual_dais_floor');if(signature!==assetLayout){assetLayout=signature;rebuild(state);}}const mix=1-Math.exp(-dt*13);const dx=state.x-display.x,dz=state.z-display.z,walking=Math.hypot(dx,dz)>.025;display.x=Math.abs(dx)<.0005?state.x:display.x+dx*mix;display.z=Math.abs(dz)<.0005?state.z:display.z+dz*mix;display.ex+=(state.ex-display.ex)*mix;display.ez+=(state.ez-display.ez)*mix;
    let directedShot=null;const narrow=state.resonant&&canvas.clientWidth<650;const cinematic=state.resonant&&view==='cinematic'&&!narrow;const target=state.expedition?(view==='overview'?[(state.width-1)/2,0,(state.height-1)/2]:[display.x+(cinematic?.35:0),cinematic?.92:narrow?.12:.65,display.z+(cinematic?-1.25:narrow?.7:-.85)]):view==='overview'?[6,0,4]:[display.x,.65,display.z-1.0];const desired=state.expedition?(view==='overview'?[(state.width-1)/2,state.interior?10:25,state.height+(state.interior?4:11)]:[display.x+(cinematic?1.05:narrow?.8:1.5),cinematic?2.25:narrow?4.4:3.6,display.z+(cinematic?3.50:narrow?5:3.8)]):view==='overview'?[6,10.8,14.0]:[display.x,2.8,display.z+2.8];if(state.ritual){const cue=ritualCue(state.ritual,t-actionStart),narrow=canvas.clientWidth/canvas.clientHeight<1.2;target.splice(0,3,6,.82,5.25);desired.splice(0,3,narrow?6.0:8.3,narrow?8.5:5.35,narrow?19.0:12.0);if(greenMoonEnabled(state.ritual.stage)&&!narrow){target[1]=1.38;desired[1]=3.85;desired[2]=12.9;}if(state.ritual.mode==='adaptive'){const n=Math.max(state.ritual.players.length,state.ritual.waveSize||1+(state.ritual.adds?.length||0)),wide=n>=5;target.splice(0,3,6,.75,5.1);desired.splice(0,3,6.0,narrow?(wide?14.6:11.4):(wide?8.8:7.2),narrow?(wide?28.5:22.5):(wide?16.8:14.2));}if(state.ritual.mode==='squad'){target.splice(0,3,6,.78,5.85);desired.splice(0,3,narrow?6.1:7.55,narrow?8.5:7.0,narrow?17.6:15.6);}if(cue&&view!=='overview'){const {e,q}=cue,arc=Math.sin(Math.PI*q)**2,side=e.actor===1?-1:1,look=ritualArt[e.artId];const env=cinematicEnvelope(q),reveal=look?env.reveal:arc*.55;target[0]+=(e.actor===1?.45:-.45)*arc;target[1]+=(look?.95:.35)*reveal;target[2]-=.55*reveal+.65*env.impact;const profile=spellCameraProfile(e.artId);desired[0]+=side*(narrow?Math.min(.35,profile[0]):profile[0])*reveal;desired[1]-=(narrow?.35:profile[1])*reveal;desired[2]-=(narrow?.35:profile[2])*reveal;target[1]+=profile[3]*reveal;desired[1]+=.28*env.impact;if(state.ritual.mode==='adaptive'){target[0]=6+(target[0]-6)*.2;target[1]=.75+(target[1]-.75)*.4;target[2]=5.1+(target[2]-5.1)*.2;desired[0]=6;desired[1]=Math.max(desired[1],narrow?9.6:7.2);desired[2]=Math.max(desired[2],narrow?18.5:14.2);}if(state.ritual.mode==='squad'){target[0]=6+(target[0]-6)*.25;target[1]=.78+(target[1]-.78)*.45;target[2]=5.85+(target[2]-5.85)*.28;desired[0]=narrow?6.1:7.55;desired[1]=Math.max(narrow?8.1:6.7,desired[1]);desired[2]=Math.max(narrow?17.1:15.1,desired[2]);}canvas.dataset.cinematicArt=e.artId||e.type;
      if(state.ritual.mode==='adaptive'&&view==='cinematic'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const foe=ritualFoeSeat(state.ritual,e.enemyTarget??-1),from=e.type==='enemy'?foe:ritualSeat(state.ritual,e.actor),to=e.type==='enemy'||['heal','ward','bless'].includes(e.type)?ritualSeat(state.ritual,e.target):foe;const boss=state.ritual.enemy.role==='boss'&&(e.enemyTarget??-1)===-1;directedShot=duelCameraPlan(from,to,q,e.artId,canvas.clientWidth/Math.max(1,canvas.clientHeight),boss);if(directedShot.eye){desired.splice(0,3,...directedShot.eye);target.splice(0,3,...directedShot.target);}}
    }else{canvas.dataset.cinematicArt='idle';canvas.dataset.cinematicBeat='idle';}canvas.dataset.duelShot=directedShot?.name||'formation';}if(state.district&&view!=='overview'){const x=display.x,z=display.z;target.splice(0,3,x,state.outdoor?1.7:state.district==='cathedral'?2.18:.92,z-(state.outdoor?1.35:state.district==='cathedral'?1.25:.35));const blocked=eye=>{for(let i=1;i<=24;i++){const q=i/24,a=Math.round(x+(eye[0]-x)*q),b=Math.round(z+(eye[2]-z)*q),h=1.05+(eye[1]-1.05)*q;if(a<0||b<0||a>=state.width||b>=state.height)return true;const top=b===0?3.7:a===0||b===state.height-1||a===state.width-1?1.5:state.district==='hall'?3.3:2.0;if(!state.tiles[b*state.width+a]&&h<top+.15)return true;const sx=x+(eye[0]-x)*q,sz=z+(eye[2]-z)*q;if(h<2.35&&state.sites.some(n=>['academy','inhabitant'].includes(n.role)&&Math.hypot(n.x-x,n.z-z)>.85&&Math.hypot(n.x-sx,n.z-sz)<.52||q>.33&&['district-exit','trial','district-passage'].includes(n.role)&&Math.hypot(n.x-sx,n.z-.45-sz)<.65))return true;}return false;};const nearPortal=state.sites.some(n=>['district-exit','trial','district-passage'].includes(n.role)&&Math.hypot(n.x-x,n.z-.45-z)<1.7),sideViews=[[x+2.8,2.95,z+.35],[x-2.8,2.95,z+.35],[x+1.65,3.25,z+.9],[x-1.65,3.25,z+.9]],candidates=nearPortal?[...sideViews,orbitEye(x,z,safeGardenEye(x,z,state.district)),[x,4.4,z+.45]]:[orbitEye(x,z,safeGardenEye(x,z,state.district)),[x-1.65,3.05,z+2.25],...sideViews,[x,4.4,z+.45]];desired.splice(0,3,...(candidates.find(p=>!blocked(p))||candidates[4]));const speaker=state.conversation&&!state.conversation.complete&&state.sites.find(n=>n.id===state.conversation.site);canvas.dataset.dialogueShot='none';if(speaker&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const dx=speaker.x-x,dz=speaker.z-z,len=Math.max(.1,Math.hypot(dx,dz)),ux=dx/len,uz=dz/len,mx=(x+speaker.x)*.5,mz=(z+speaker.z)*.5;const eyes=[[mx+uz*1.95-ux*.88,1.62,mz-ux*1.95-uz*.88],[mx-uz*1.95-ux*.88,1.62,mz+ux*1.95-uz*.88],[mx+uz*2.35,1.72,mz-ux*2.35],[mx-uz*2.35,1.72,mz+ux*2.35]];const safe=eyes.find(p=>!blocked(p));if(safe){desired.splice(0,3,...safe);target.splice(0,3,mx+ux*.12,1.26,mz+uz*.12);canvas.dataset.dialogueShot='two-shot';}}if(focus&&blocked(focus))focus=desired.slice();}if(state.town&&!state.district&&view!=='overview'){
      desired.splice(0,3,...orbitEye(display.x,display.z,desired));
      const occupied=(p)=>state.buildings.some(b=>Math.abs(p[0]-b.x)<b.w/2+.12&&Math.abs(p[2]-b.z)<b.d/2+.12&&p[1]<((b.x===19&&state.projects?.watchtower)?4.05:b.kind==='ruin'&&!(b.x===4&&state.house)?1.35:3.30));
      const blocked=(eye)=>{for(let i=1;i<=16;i++){const q=i/16,p=[display.x+(eye[0]-display.x)*q,1.35+(eye[1]-1.35)*q,display.z+(eye[2]-display.z)*q];if(occupied(p))return true;}return false;};
      if(blocked(desired)){const alternatives=[[display.x+.45,3.05,display.z+1.7],[display.x+.6,4.35,display.z+1.3],[display.x+.3,5.2,display.z+.6]];const safe=alternatives.find(p=>!blocked(p))||alternatives[2];desired.splice(0,3,...safe);target.splice(0,3,display.x,.82,display.z-.30);}
      if(focus&&blocked(focus))focus=desired.slice();
    }
    if(state.coopTrial&&view!=='overview'){
      const blocked=(eye)=>{for(let i=1;i<=16;i++){const q=i/16,x=Math.round(display.x+(eye[0]-display.x)*q),z=Math.round(display.z+(eye[2]-display.z)*q),y=1.35+(eye[1]-1.35)*q;if(x>=0&&z>=0&&x<state.width&&z<state.height&&!state.tiles[z*state.width+x]&&y<1.95)return true;}return false;};
      if(blocked(desired)){desired.splice(0,3,display.x+.35,4.1,display.z+1.9);target.splice(0,3,display.x,.72,display.z-.3);}if(focus&&blocked(focus))focus=desired.slice();
    }
    if(!focus){focus=desired.slice();cameraVelocity.fill(0);}if(state.ritual){if(directedShot?.eye||canvas.dataset.previousDuelShot&&canvas.dataset.previousDuelShot!=='formation'&&!directedShot?.eye){focus=desired.slice();cameraVelocity.fill(0);}else ritualCameraSpring(focus,cameraVelocity,desired,dt);canvas.dataset.previousDuelShot=directedShot?.name||'formation';}else{cameraVelocity.fill(0);focus=focus.map((v,i)=>Math.abs(desired[i]-v)<.0005?desired[i]:v+(desired[i]-v)*(1-Math.exp(-dt*8)));}const width=Math.max(1,Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio||1))),height=Math.max(1,Math.round(canvas.clientHeight*Math.min(2,devicePixelRatio||1)));if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    canvas.dataset.cameraOrbit=orbit.toFixed(3);canvas.dataset.cameraZoom=zoom.toFixed(3);const fog=lighting.fog||(state.town?[.18,.24,.245]:[.15,.195,.22]),mat=matrix(focus,target,width/height);if(gl)assetRenderer?.begin(t);let cueLight=null;
    const glow=[];const camF=unit(sub(target,focus)),camR=unit(cross(camF,[0,1,0])),camU=cross(camR,camF);
    function sparkle(x,y,z,r,color,energy=1,stretch=1){if(!glowProgram||energy<.005||glow.length>=8*6*720)return;const center=[x,y,z];for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){const p=center.map((v,i)=>v+camR[i]*a*r+camU[i]*b*r*stretch);glow.push(...p,...color.map(v=>v*energy),a,b);}}
    // R60 Translucent Ward Dome + Floating Runic Shield + Orbiting 3D Resonance Pips + 3D Rune Cast-Wheel + Physical Card-Fan Pluck
    function drawOrbitPips(cx,cz,count,tNow,powerCol,baseCol){
      for(let i=0;i<count;i++){
        const a=tNow*1.35+i*(Math.PI*2/Math.max(1,count)),r=.68,px=cx+Math.cos(a)*r,pz=cz+Math.sin(a)*r,py=.26+.07*Math.sin(tNow*3.4+i*1.3);
        const col=i%2===0?powerCol:baseCol;
        crystal(out,px,py,pz,.048,.11,col);
        sparkle(px,py+.03,pz,.16,col,.58+.18*Math.sin(tNow*4.2+i),1.05);
      }
    }
    function drawWardDome(cx,cz,rad,tNow,col,shatter=0){
      const segs=16,rings=4,crack=Math.max(0,Math.min(1,shatter));
      for(let r=0;r<rings;r++){
        const ph0=(r/rings)*Math.PI*.48,ph1=((r+1)/rings)*Math.PI*.48;
        const y0=.06+Math.sin(ph0)*rad*1.12,y1=.06+Math.sin(ph1)*rad*1.12;
        const r0=Math.cos(ph0)*rad*(1+crack*.28),r1=Math.cos(ph1)*rad*(1+crack*.28);
        for(let s=0;s<segs;s++){
          if(crack>.15&&(s+r)%3===0)continue;
          const a0=s*Math.PI*2/segs+tNow*.25*(r%2?1:-1),a1=(s+1)*Math.PI*2/segs+tNow*.25*(r%2?1:-1);
          const p0=[cx+Math.cos(a0)*r0,y0,cz+Math.sin(a0)*r0],p1=[cx+Math.cos(a1)*r0,y0,cz+Math.sin(a1)*r0],p2=[cx+Math.cos(a0)*r1,y1,cz+Math.sin(a0)*r1];
          limb(out,p0,p1,.009,.009,col.map(v=>v*(.90-crack*.45)),4);if(s%2===0)limb(out,p0,p2,.008,.008,col.map(v=>v*(.75-crack*.4)),4);
          if(r===1&&s%2===0)sparkle(p0[0],p0[1],p0[2],.26*(1-crack*.3),col,.26*(1-crack*.55),1.15);
        }
      }
      // Floating gothic rune shield crest on dome front
      const sy=1.02+.06*Math.sin(tNow*3),sz=cz+(cz<5?.82:-.82);
      for(const [dx,dy] of [[-.22,.22],[.22,.22],[.26,-.08],[0,-.34],[-.26,-.08]])sparkle(cx+dx,sy+dy,sz,.14,col,.48*(1-crack*.5),1.1);
      sparkle(cx,sy,sz,.36,col,.38*(1-crack*.45),1.3);
    }
    function drawRuneWheel(cx,cy,cz,dirX,dirZ,tNow,col,energy){
      const ux=dirX,uz=dirZ,rx=-uz,rz=ux,wx=cx+ux*.68,wz=cz+uz*.68;
      for(let k=0;k<2;k++){
        const rad=(k===0?.58:.38)*(.65+.35*energy),pts=12;
        for(let i=0;i<pts;i++){
          const a0=tNow*(k===0?2.6:-3.8)+i*Math.PI*2/pts,a1=tNow*(k===0?2.6:-3.8)+(i+1)*Math.PI*2/pts;
          const p0=[wx+rx*Math.cos(a0)*rad,cy+Math.sin(a0)*rad,wz+rz*Math.cos(a0)*rad];
          const p1=[wx+rx*Math.cos(a1)*rad,cy+Math.sin(a1)*rad,wz+rz*Math.cos(a1)*rad];
          limb(out,p0,p1,.018,.018,col,4);
          if(i%2===0)sparkle(p0[0],p0[1],p0[2],.14*energy,col,.62*energy,1.0);
        }
      }
      // 3D Physical Card-Fan & Plucked Signature Card floating right beside caster!
      for(let cIdx=-1;cIdx<=1;cIdx++){
        const pluck=cIdx===0?(.28+.24*energy):0;
        const fx=cx+ux*(.45+pluck)+rx*(cIdx*.22),fz=cz+uz*(.45+pluck)+rz*(cIdx*.22),fy=cy-.08+(cIdx===0?.18*energy:0);
        const cw=.11,ch=.16,cardCol=cIdx===0?rgb(255,216,120):rgb(122,96,68);
        const tl=[fx-rx*cw,fy+ch,fz-rz*cw],tr=[fx+rx*cw,fy+ch,fz+rz*cw],br=[fx+rx*cw,fy-ch,fz+rz*cw],bl=[fx-rx*cw,fy-ch,fz-rz*cw];
        tri(out,tl,tr,br,cardCol,cIdx===0);tri(out,tl,br,bl,cardCol,cIdx===0);
        if(cIdx===0){sparkle(fx,fy,fz,.34*energy,col,.82*energy,1.35);sparkle(fx,fy+.12,fz,.22*energy,rgb(255,244,200),.75*energy,1.0);}
      }
    }
    const out=[];if(directedShot?.eye)for(const v of ritualCloseWall)out.push(v);for(let i=0;i<3;i++)if(!(state.mask&(1<<i))){let [x,z]=state.markers[i];crystal(out,x,.58+Math.sin(t*2+i)*.055,z,.16,.47,green);ring(out,x,z,.42,green);}if(state.expedition){if(state.target>=0)ring(out,state.sx,state.sz,state.warningRadius,red);for(let g of state.guards){if(g.hp>0&&g.phase===2)ring(out,g.wx,g.wz,g.range,red);}}else if(state.target>=0){for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)if(Math.abs(dx)+Math.abs(dz)<=1)ring(out,state.sx+dx,state.sz+dz,.44,red);}
    if(state.ritual){canvas.dataset.ritualSeats=JSON.stringify(state.ritual.players.map(a=>ritualSeat(state.ritual,a.id)));const e=state.ritual.enemy,cue=ritualCue(state.ritual,t-actionStart),events=state.ritual.events.filter(e=>!['pass','reinforcement','support'].includes(e.type));let vitality=null;if(cue&&state.ritual.playback){const i=Math.floor((t-actionStart)/spellTime);vitality=cue.q>=.80?events[i]?.vitality:i>0?events[i-1]?.vitality:state.ritual.playback.before;}const bossId=['hollow-initiate','veiled-sentinel','keeper-of-the-threshold','inkbound-revenant','buried-bellkeeper','nameless-reliquary-guardian'][state.ritual.stage??0],[bx,bz]=ritualFoeSeat(state.ritual,-1);
    const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    const awaken=bossFrame(bossTransition,t,reduced),awakening=e.role==='boss'&&awaken.active&&!cue,enemyCast=cue?.e.type==='enemy'&&(cue.e.enemyTarget??-1)===-1;canvas.dataset.bossAwakening=String(awakening);
    const isAwakenedPhase=e.role==='boss'&&awaken.phase>1;
    const alternate='buried-bellkeeper-awakened';
    // Load the alternate before selecting it; do not substitute a procedural actor while loading.
    const hasAlternate=bossId==='buried-bellkeeper'&&!!globalThis.SKELL_CANDIDATES?.models?.[alternate];
    const alternateReady=hasAlternate&&!!assetRenderer?.ready(alternate);
    const activeBossModel=isAwakenedPhase&&alternateReady?alternate:bossId;
    canvas.dataset.bossModel=activeBossModel;canvas.dataset.bossForm=activeBossModel===alternate?'anatomical':isAwakenedPhase?'base-phase-fallback':'base';
    const bossClip=enemyCast?'Cast':awakening?(awaken.morph&&activeBossModel===alternate?'Awaken_Morph':activeBossModel===alternate?'Idle':'Awaken_Phase'):'Idle';
    // Dynamic Swinging Great Cathedral Bell in Bell Below (sways gently in Phase 1, tolls dramatically when Awakened!)
    if(arenaArchitecture(state.ritual.stage)==='belfry'){
      const swing=(isAwakenedPhase?.24:.07)*Math.sin(t*(isAwakenedPhase?3.1:1.35)),pivY=6.0,bellZ=-.65,bellBrass=rgb(174,132,74),bellIron=rgb(54,58,66),bellGlow=rgb(255,186,86);
      const rotBell=(lx,ly,lz)=>[6+lx*Math.cos(swing)-ly*Math.sin(swing),pivY+lx*Math.sin(swing)+ly*Math.cos(swing),bellZ+lz];
      const prof=[[-.45,.20],[-.92,.52],[-1.62,.72],[-2.22,.98],[-2.52,1.18],[-2.68,1.22]];
      for(let i=0;i<prof.length-1;i++)for(let j=0;j<24;j++){const a=j*Math.PI/12,b=(j+1)*Math.PI/12,[y0,r0]=prof[i],[y1,r1]=prof[i+1];const P=rotBell(r0*Math.cos(a),y0,r0*Math.sin(a)),Q=rotBell(r0*Math.cos(b),y0,r0*Math.sin(b)),R=rotBell(r1*Math.cos(b),y1,r1*Math.sin(b)),S=rotBell(r1*Math.cos(a),y1,r1*Math.sin(a));const sh=(i===4?bellGlow:bellBrass);tri(out,P,Q,R,sh,i===4&&isAwakenedPhase);tri(out,P,R,S,sh,i===4&&isAwakenedPhase);}
      limb(out,rotBell(0,-2.1,0),rotBell(0,-3.0,0),.08,.16,bellIron,10);
      if(isAwakenedPhase){const wave=(t*.9)%1,fade=.45+.55*(1-wave);ring(out,bx,bz,.95+wave*2.35,rgb(232,148,255).map(v=>v*fade));}
    }
    // R65 Volumetric Cathedral Clerestory God-Rays & Warm Amber Brazier Flame Pools
    if(arenaArchitecture(state.ritual.stage)==='belfry'){const amb=rgb(255,176,74),ray=rgb(222,172,255);for(const [lx,ly,lz,rad] of [[1.8,1.62,.65,.95],[10.2,1.62,.65,.95],[-1.9,4.35,2.2,.82],[13.9,4.35,2.2,.82],[-1.9,4.35,6.2,.78],[13.9,4.35,6.2,.78]]){const flick=.82+.18*Math.sin(t*5.4+lx*1.7+lz);sparkle(lx,ly,lz,rad*flick,amb,.42*flick,1.35);}for(let s=0;s<7;s++){const u=s/6;sparkle(4.6+u*2.8,4.6-u*2.9,-1.0+u*2.8,1.25+u*.55,ray,.14*(1-u*.35),0.62);}}
    else if(arenaArchitecture(state.ritual.stage)==='cloister'){const mist=greenMoonEnabled(state.ritual.stage)?rgb(107,176,109):rgb(138,218,212),moon=greenMoonEnabled(state.ritual.stage)?rgb(116,215,108):rgb(174,206,248);for(const [lx,ly,lz] of [[1.6,1.4,.8],[10.4,1.4,.8],[2.2,.9,8.4],[9.8,.9,8.4]])sparkle(lx,ly,lz,.88+.14*Math.sin(t*3.2+lx),mist,.36,1.25);for(let s=0;s<6;s++){const u=s/5;sparkle(4.2+u*3.6,3.8-u*2.4,-0.8+u*2.6,1.1+u*.5,moon,.14*(1-u*.3),0.72);}}
    else if(arenaArchitecture(state.ritual.stage)==='forge'){const lava=rgb(255,142,42),core=rgb(255,204,96);for(const [lx,ly,lz] of [[1.8,1.5,.7],[10.2,1.5,.7],[6.0,2.6,-.8],[3.2,3.4,1.2],[8.8,3.4,1.2]]){const fl=.8+.2*Math.sin(t*6.4+lx);sparkle(lx,ly,lz,1.05*fl,lava,.45*fl,1.35);}for(let s=0;s<14;s++){const sy=((t*.9+s*.37)%4.2);sparkle(2.2+hash(s,2,7)*7.6,.35+sy,.4+hash(s,5,9)*6.2,.09,core,.46*(1-sy/4.5),1.2);}}
    else if(arenaArchitecture(state.ritual.stage)==='ossuary'){const jade=rgb(92,238,162),cand=rgb(255,194,104);for(const [lx,ly,lz] of [[1.7,1.4,.9],[10.3,1.4,.9],[3.4,1.6,.4],[8.6,1.6,.4]]){const fl=.84+.16*Math.sin(t*5.1+lx);sparkle(lx,ly,lz,.82*fl,cand,.40*fl,1.3);}sparkle(6.0,2.5,-.9,1.25,jade,.34,1.0);}
    else if(arenaArchitecture(state.ritual.stage)==='archive'){const star=rgb(112,194,255),goldA=rgb(238,198,108);for(const [lx,ly,lz] of [[1.8,1.8,.8],[10.2,1.8,.8],[6.0,3.2,-.8]])sparkle(lx,ly,lz,1.1+.15*Math.sin(t*2.8+lx),star,.38,1.15);for(let s=0;s<7;s++){const u=s/6;sparkle(4.4+u*3.2,4.4-u*2.8,-0.9+u*2.7,1.15+u*.45,s%2?star:goldA,.15*(1-u*.3),0.65);}}
    // Living ambient arena motes (belfry violet embers / ossuary jade fireflies / warm sanctuary dust)
    {const aStyle=arenaArchitecture(state.ritual.stage),mCol=aStyle==='belfry'?rgb(228,154,255):aStyle==='ossuary'?rgb(104,245,172):rgb(246,198,118);for(let m=0;m<16;m++){const mx=1.2+hash(m,3,11)*9.6+Math.sin(t*.7+m)*.35,my=.4+((t*.32+hash(m,7,5)*4)%4.4),mz=.5+hash(m,9,2)*9.2+Math.cos(t*.6+m)*.35;sparkle(mx,my,mz,.075+.04*Math.sin(t*3+m),mCol,.36+.22*Math.sin(t*2.4+m),1.15);}}
    if(awakening||isAwakenedPhase){const c1=rgb(255,182,78),c2=rgb(212,118,255),ePow=awakening?awaken.energy:.65;sparkle(bx,1.65,bz,1.85,c1,.34,0.85);sparkle(bx,1.25,bz,1.35,c2,.38,1.1);for(let b=0;b<10;b++){const ba=b*Math.PI/5+t*1.8;sparkle(bx+Math.cos(ba)*1.15,1.2+Math.sin(t*3+b)*.45,bz+Math.sin(ba)*1.15,.22,c1,.72,1.65);}cueLight={pos:[bx,1.9,bz],color:awakening?c1:c2,strength:awakening?2.4*ePow:1.15};for(let i=0;i<12;i++){const a=i*Math.PI/6+t*1.1,r=.75+ePow*.95;sparkle(bx+r*Math.cos(a),.35+((t*.9+i*.3)%2.6),bz+r*Math.sin(a),.18,i%2?c1:c2,.68*ePow,1.6);}}
    if((vitality?.enemy??e.hp)>0&&!assetRenderer?.enqueue(activeBossModel,bx,0,bz,e.role==='boss'?awaken.scale:1.05,0,bossClip,enemyCast?cue.q*2.2:awakening?awaken.time:t,!enemyCast&&!awakening,'ritual-enemy:-1'))actor(out,bx,bz,'boss',t,false,0);
    if(e.role==='boss'&&(vitality?.enemy??e.hp)>0){const b=bossPresentation(awaken.phase);if(awaken.phase>1){ring(out,bx,bz,b.radius,rgb(219,124,69));drawOrbitPips(bx,bz,5,t*.85,rgb(255,188,82),rgb(214,126,255));drawWardDome(bx,bz,1.38,t,rgb(206,122,255),cue&&cue.e.type!=='enemy'&&cue.q>.72?(cue.q-.72)/.24:0);for(let j=0;j<9;j++){const a=j*Math.PI*2/9+t*.6;sparkle(bx+Math.cos(a)*b.radius,1.1+.32*Math.sin(t*2+j),bz+Math.sin(a)*b.radius,.14,rgb(224,129,72),b.energy,1.8);}}}
    if(state.ritual.add&&(vitality?.add??state.ritual.add.hp)>0&&!assetRenderer?.enqueue('bound-echo',7.4,0,2.5,1,0,'Idle',t))actor(out,7.4,2.5,'boss',t,false,0);const extraFoes=state.ritual.adds||[];const liveFoeSeats=[...( (vitality?.enemy??e.hp)>0?[ritualFoeSeat(state.ritual,-1)]:[]),...extraFoes.flatMap((f,i)=>(vitality?.adds?.[i]??f.hp)>0?[ritualFoeSeat(state.ritual,-2-i)]:[])];canvas.dataset.ritualFoeSeats=JSON.stringify(liveFoeSeats);if(state.ritual.mode==='adaptive'){if((vitality?.enemy??e.hp)>0)ring(out,bx,bz,.54,red);for(let i=0;i<extraFoes.length;i++){const f=extraFoes[i],id=-2-i,[fx,fz]=ritualFoeSeat(state.ritual,id),cast=cue?.e.type==='enemy'&&cue.e.enemyTarget===id;if((vitality?.adds?.[i]??f.hp)>0&&!assetRenderer?.enqueue((f.role==='guardian'?'veiled-sentinel':f.role==='mender'?'inkbound-revenant':'bound-echo'),fx,0,fz,state.ritual.waveSize?1.02:extraFoes.length>=6?.76:.92,0,cast?'Cast':'Idle',cast?cue.q*2.2:t,!cast,'ritual-enemy:'+id))actor(out,fx,fz,'boss',t,false,0);if((vitality?.adds?.[i]??f.hp)>0)ring(out,fx,fz,.54,red);}}for(const a of state.ritual.players){const [x,z]=ritualSeat(state.ritual,a.id);if((vitality?.players?.find(p=>p.id===a.id)?.hp??a.hp)>0){const saved=styleIndex;styleIndex=['ash','crimson','verdant'].indexOf(a.robe);if(styleIndex<0)styleIndex=0;const ownCue=cue?.e,cast=ownCue&&ownCue.type!=='enemy'&&ownCue.actor===a.id,hit=ownCue?.type==='enemy'&&ownCue.target===a.id&&cue.q>.66;actor(out,x,z,'player',t,false,Math.atan2(bx-x,bz-z)+(x<bx?0.24:-0.24),'ritual:'+a.id,cast?{clip:'Cast',time:Math.min(.75,cue.q*2.2)}:hit?{clip:'Hit',time:(cue.q-.66)*2.2}:{clip:'Idle',time:t});styleIndex=saved;}if((vitality?.players?.find(p=>p.id===a.id)?.hp??a.hp)>0){shadow(out,x,z,.46);ring(out,x,z,.62,a.robe==='crimson'?rgb(255,134,92):a.robe==='ash'?rgb(196,144,255):rgb(78,244,186));ring(out,x,z,.46,a.ready?gold:rgb(168,236,216));drawOrbitPips(x,z,a.ready?4:3,t+a.id*.7,gold,rgb(112,238,255));if(a.id===0&&(!cue||cue.e.type==='enemy'))drawWardDome(x,z,.88,t,rgb(96,214,255),cue?.e.type==='enemy'&&cue.q>.72?(cue.q-.72)/.24:0);}if(a.hp>0&&a.familiar&&!assetRenderer?.enqueue(a.familiar+'_rank'+(a.familiarRank>=5?5:a.familiarRank>=3?3:1),x+.75,0,z+.28,.8,Math.PI,cue?.e.actor===a.id&&cue.e.type!=='enemy'?'Follow':'Fly',t,true,'familiar:'+a.id)){const color=a.familiar==='lantern-wisp'?gold:a.familiar==='grave-raven'?rgb(151,164,220):green,px=x+.65,pz=z+.28,py=.65+.10*Math.sin(t*3);crystal(out,px,py,pz,.09,.21,color);if(a.familiar!=='lantern-wisp')for(const d of [-1,1])tri(out,[px,py+.08,pz],[px+d*.25,py+.12*Math.sin(t*9),pz+.05],[px+d*.13,py-.04,pz+.18],color,true);}}if(state.ritual.hazard&&!cue){for(const id of state.ritual.hazard.targets){const [x,z]=ritualSeat(state.ritual,id);ring(out,x,z,.85,rgb(236,157,61));}}if(cue){const {e:event,q}=cue,look=ritualArt[event.artId],c=look?rgb(...look[1]):event.type==='enemy'?red:event.type==='heal'?gold:green;const [x,z]=ritualSeat(state.ritual,event.actor),[tx,tz]=ritualSeat(state.ritual,event.target);if(!directedShot?.eye)for(let j=0;j<3;j++)ring(out,6,5,.8+q*2+j*.25,c);const [enemyX,enemyZ]=ritualFoeSeat(state.ritual,event.enemyTarget??-1);const src=event.type==='enemy'?[enemyX,1.2,enemyZ]:[x,1.1,z],dst=event.type==='enemy'?[tx,.8,tz]:['heal','ward','bless'].includes(event.type)?[tx,.8,tz]:[enemyX,1.1,enemyZ];
const impact=Math.exp(-Math.pow((q-.78)/.105,2)),invocation=Math.sin(Math.PI*Math.min(1,q/.45))**2;cueLight={pos:[src[0]+(dst[0]-src[0])*Math.min(1,q*1.35),1.55,src[2]+(dst[2]-src[2])*Math.min(1,q*1.35)],color:c,strength:.95*invocation+2.45*impact};
    canvas.dataset.cinematicBeat=q<.26?'1-invoke-card-pluck':q<.42?'2-mist-entrance':q<.69?'3-summon-hero-reveal':q<.80?'4-target-reaction':'5-impact-shatter';
    if(q<.38){const dLen=Math.max(.001,Math.hypot(dst[0]-src[0],dst[2]-src[2]));drawRuneWheel(src[0],1.18,src[2],(dst[0]-src[0])/dLen,(dst[2]-src[2])/dLen,t,c,Math.max(.35,invocation));}
    if(q>=.22&&q<.74){const sx=(src[0]+dst[0])/2,sz=(src[2]+dst[2])/2,mist=Math.sin(Math.PI*Math.min(1,(q-.22)/.52));for(let m=0;m<18;m++){const ma=m*2.399+t*.9,mr=.45+hash(m,5,2)*2.65;sparkle(sx+Math.cos(ma)*mr,.28+hash(m,3,7)*.55,sz+Math.sin(ma)*mr,.62+mist*.35,c.map(v=>.35+v*.65),.28*mist,0.68);}}
    if(q>.66&&q<.95){drawWardDome(dst[0],dst[2],1.12,t,c,(q-.66)/.29);}
    const effectCenter=q<.54?src:dst,energy=q<.54?invocation:impact;if(directedShot?.eye&&energy>.04){ring(out,effectCenter[0],effectCenter[2],.42+.36*energy,c);sparkle(effectCenter[0],effectCenter[1],effectCenter[2],.34,c,energy*.72,1.55);}for(let j=0;j<36;j++){const a=j*2.399963+t*.9,phase=hash(j,17,9),r=.2+energy*(.3+phase*1.1),y=effectCenter[1]+(hash(j,19,7)-.35)*energy*1.6,px=effectCenter[0]+Math.cos(a)*r,pz=effectCenter[2]+Math.sin(a)*r,sz=.018+energy*.036,shade=c.map(v=>v*(.55+.45*energy));if(energy>.035){if(directedShot?.eye&&glowProgram){sparkle(px,y,pz,.075+energy*.045,shade,.44+energy*.24,1.7);}else{tri(out,[px-sz,y,pz],[px+sz,y,pz],[px,y+.13+energy*.23,pz],shade,true);tri(out,[px,y,pz-sz],[px,y,pz+sz],[px,y+.13+energy*.23,pz],shade,true);}}}if(q>.68&&q<.98){const k=(q-.68)/.30;for(let j=0;j<3;j++)ring(out,dst[0],dst[2],.16+k*(.9+j*.32),c.map(v=>v*(1-k*.65)));}
    const env=cinematicEnvelope(q);if(look&&q>.70&&q<.99&&event.type!=='heal'){const u=(q-.70)/.29;for(let j=0;j<8;j++){const a=j*2.399,rr=.24+u*(.72+hash(j,3)*.65),yy=.05+Math.sin(Math.PI*u)*(.18+hash(j,7)*.32),size=.05+.07*hash(j,9);rock(out,dst[0]+Math.cos(a)*rr,yy,dst[2]+Math.sin(a)*rr,size,size*1.2,size,stone,j);}}
    if(look){const sx=(src[0]+dst[0])/2,sz=(src[2]+dst[2])/2,kind=look[0],whitehot=c.map(v=>Math.min(1,.35+v*.77));
      if(env.reveal>.035){const height=kind==='phoenix'?2.8:kind==='sun'?2.6:kind==='serpent'?2.2:1.75;const count=kind==='choir'?5:kind==='sun'?12:kind==='serpent'?10:kind==='phoenix'?12:8;for(let j=0;j<count;j++){const a=j*2*Math.PI/count+t*(kind==='serpent'?1.35:.75),r=(kind==='iron'?1.25:kind==='phoenix'?1.85:1.65)*env.reveal,twist=kind==='serpent'?1.8:kind==='phoenix'?.65:.95;const top=[sx+r*.55*Math.cos(a+twist),height*env.reveal,sz+r*.55*Math.sin(a+twist)];for(let k=0;k<8;k++){const f=k/7,theta=a+f*twist,rr=r*(1-f*.42),px=sx+rr*Math.cos(theta),pz=sz+rr*Math.sin(theta),py=.14+(height*env.reveal-.14)*f;sparkle(px,py,pz,(.10+.07*f)*(directedShot?.eye?.8:1),c,(directedShot?.eye?.40:.64)*env.reveal,kind==='sun'?2.2:1.8);}if(j%2===0)sparkle(top[0],top[1],top[2],.28,whitehot,.82*env.reveal);}sparkle(sx,height*.52*env.reveal,sz,.68*env.reveal,c,.52*env.reveal,1.1);}
      if(env.impact>.05){const r=.28+1.6*env.tail;for(let j=0;j<18;j++){const a=j*Math.PI/9,rad=r*(.7+hash(j,4,3)*.5),p=[dst[0]+Math.cos(a)*rad,.14+env.impact*(.28+hash(j,8)*.65),dst[2]+Math.sin(a)*rad],b=[dst[0]+Math.cos(a)*rad*.4,.18,dst[2]+Math.sin(a)*rad*.4];for(let k=0;k<3;k++){const f=k/2;sparkle(b[0]+(p[0]-b[0])*f,b[1]+(p[1]-b[1])*f,b[2]+(p[2]-b[2])*f,.13,whitehot,.8*env.impact,1.8);}}}
    }
    if(glowProgram){const travel=env.flight;for(let j=0;j<25;j++){const u=Math.max(0,travel-j*.017);if(u<=0)continue;const x=src[0]+(dst[0]-src[0])*u,z=src[2]+(dst[2]-src[2])*u,y=src[1]+(dst[1]-src[1])*u+Math.sin(Math.PI*u)*.85;const a=j*2.399+t*3;sparkle(x+.13*Math.cos(a),y+.13*Math.sin(a),z,.17*(1-j/28),c,.72*(1-j/26)*(1-env.tail*.5));}if(env.impact>.04)sparkle(dst[0],dst[1],dst[2],.65,c,env.impact*.95);}
    if(look&&q<.82&&(!directedShot?.eye||q>=.26&&q<.69)){const grand=majesticRitualEnvelope(q);const sx=(src[0]+dst[0])/2,sz=(src[2]+dst[2])/2;ring(out,sx,sz,.85+q*.4,c);if(grand.seal>.02){for(let k=0;k<3;k++)ring(out,sx,sz,1.05+k*.17,c.map(v=>v*(.3+.45*grand.seal)));}if(grand.crown>.06){for(let j=0;j<8;j++){const a=j*Math.PI/4;const x=sx+Math.cos(a)*1.3,z=sz+Math.sin(a)*1.3;crystal(out,x,.15+grand.crown*.16,z,.022,.28*grand.crown,c);}}const first=out.length,pose=summonPose(event.artId,q,src,dst,directedShot?.eye);if(!assetRenderer?.enqueue(event.artId==='ossuary'?'grave-host':event.artId,pose.x,.08*env.reveal+pose.y,pose.z,pose.scale,pose.angle,'Signature_Attack',pose.time,false))summon(out,look[0],sx,sz,q,t,c);const scale=look[0]==='choir'?1.3:look[0]==='serpent'||look[0]==='phoenix'?1.36:1.55;for(let i=first;i<out.length;i+=6){out[i]=sx+(out[i]-sx)*scale;out[i+1]*=scale;out[i+2]=sz+(out[i+2]-sz)*scale;}}
let prev=src;for(let j=1;j<=12;j++){const u=j/12;if(u>Math.max(0,(q-(look&&directedShot?.eye?.50:.25))*(look&&directedShot?.eye?4:1.8)))break;const p=[src[0]+(dst[0]-src[0])*u,src[1]+(dst[1]-src[1])*u+Math.sin(Math.PI*u)*.8,src[2]+(dst[2]-src[2])*u];limb(out,prev,p,.035,.035,c,5);prev=p;}for(let j=0;j<12;j++){let a=j*Math.PI/6+t*2;crystal(out,dst[0]+Math.cos(a)*q*.65,dst[1]+q*.6,dst[2]+Math.sin(a)*q*.65,.035,.16,c);}}}else if(state.town){for(const n of state.sites){if((!state.interior||state.district)&&['guide','merchant','craft','academy','inhabitant'].includes(n.role)){if(state.district){if(n.path&&masterLooks[n.path])masterActor(out,n,t);else{const saved=styleIndex;styleIndex=n.color??0;const near=Math.hypot(display.x-n.x,display.z-n.z)<2.0,heading=near?Math.atan2(display.x-n.x,display.z-n.z):0;actor(out,n.x,n.z,'player',t,false,heading,'resident:'+n.id,near&&n.role==='inhabitant'?{clip:'Interact',time:(t+n.x)%1.6}:null);styleIndex=saved;}}else actor(out,n.x,n.z,n.role,t,false,0);}if(n.id===state.site)ring(out,n.x,n.z,.55,gold);if(n.role==='housing')ring(out,n.x,n.z,.42,state.house?green:gold);if(n.role==='project')ring(out,n.x,n.z,.42,state.projects?.[n.id]?green:gold);if(n.role==='resource'&&n.available)crystal(out,n.x,.42+Math.sin(t*2)*.04,n.z,.055,.16,green);}if(state.lit&&!state.interior){crystal(out,11,.82,6,.18,.6,green);for(let r of [.5,.85,1.2])ring(out,11,6,r,green);for(let i=0;i<7;i++){let a=t*.85+i*Math.PI*2/7;crystal(out,11+Math.cos(a)*.44,.55+.35*(1+Math.sin(t*1.3+i)),6+Math.sin(a)*.44,.018,.065,green);}}}else if(state.expedition){for(let g of state.guards)if(g.hp>0)actor(out,g.x,g.z,['warden','stalker','sentinel'][g.id],t,g.phase===1,Math.atan2(state.x-g.x,state.z-g.z));if(state.enemyHp>0)actor(out,display.ex,display.ez,'boss',t,Math.abs(state.ex-display.ex)+Math.abs(state.ez-display.ez)>.03,Math.atan2(state.x-display.ex,state.z-display.ez));}else{if(state.x!==1||state.z!==1)actor(out,1,1,'guide',t,false,0);if(state.enemyHp>0)actor(out,display.ex,display.ez,'enemy',t,Math.abs(state.ex-display.ex)+Math.abs(state.ez-display.ez)>.03,0);}// Remote players are drawn only from authenticated, room-scoped presence.
    if(state.district){if(state.district==='woodland'){for(let i=0;i<28;i++){const x=display.x+Math.cos(i*2.399+t*.19)*(1.8+i*.18),z=display.z+Math.sin(i*2.399+t*.14)*(1.8+i*.16);sparkle(x,.25+.7*hash(i,8)+.12*Math.sin(t+i),z,.075,green,.16+.16*Math.sin(t*.8+i),1.2);}}if(state.district==='cathedral'){for(const px of [4,18])for(const pz of [5,9,13,17,21]){const fl=.76+.14*Math.sin(t*6.5+px+pz);sparkle(px,2.44,pz+.60,.42,gold,fl*.55,1.25);}sparkle(11,1.62,4.0,.52,green,.52+.12*Math.sin(t*3.2),1.3);for(let i=0;i<10;i++){const u=i/9;sparkle(11+(u-.5)*1.4,4.6-u*3.6,1.2+u*7.2,.46+u*.32,i%2?gold:rgb(168,94,142),.16*(1-u*.45),1.7);}for(let i=0;i<18;i++)sparkle(11+Math.cos(i*2.399+t*.13)*4.4,1.0+hash(i,4)*3.8,6.5+Math.sin(i*2.399+t*.10)*4.0,.065,gold,.26+.12*Math.sin(t+i),1.2);}districtAtmosphere(out,state,t);const a=state.district==='hall'?gold:state.district==='archive'?rgb(112,174,219):green;let nearest=null,best=Infinity;for(const n of state.sites){if(n.role!=='academy')continue;for(const d of [-1,1]){const x=n.x+d*.65,z=n.z-.45,dist=Math.hypot(display.x-x,display.z-z);if(dist<best){best=dist;nearest=[x,.96,z];}sparkle(x,.99,z,.27,a,.39+.09*Math.sin(t*7+x),1.3);}}if(nearest)cueLight={pos:nearest,color:a,strength:.68+.13*Math.sin(t*6)};}else canvas.dataset.ambientScholars='0';if(state.ritual){if(arenaArchitecture(state.ritual.stage)==='cloister')for(let x of greenMoonEnabled(state.ritual.stage)?[0,12]:[0,3,6,9,12]){hangingCloth(out,x,-1.08,t+x*.1,greenMoonEnabled(state.ritual.stage)?2.4:3.30,greenMoonEnabled(state.ritual.stage)?rgb(45,38,32):rgb(85,38,39));}if(arenaArchitecture(state.ritual.stage)==='cloister')for(const x of [1,11])brazierGlow(out,x,1.18,1,t,gold);}
    if(state.town&&!state.interior&&state.sharedProject?.complete){const c=rgb(111,215,175);crystal(out,12.8,.15,7.2,.26,1.25,c);ring(out,12.8,7.2,.53,c);ring(out,12.8,7.2,.82,gold);for(let j=0;j<4;j++){const a=t*.7+j*Math.PI/2;crystal(out,12.8+.45*Math.cos(a),.45+.17*Math.sin(t+j),7.2+.45*Math.sin(a),.035,.13,c);}}
    const presentPeers=new Set();for(const peer of state.peers||[]){if(!Number.isSafeInteger(peer.id)||peer.id<0||peer.id>5||!Number.isFinite(peer.x)||!Number.isFinite(peer.z))continue;presentPeers.add(peer.id);let p=remoteActors.get(peer.id);if(!p){p={x:peer.x,z:peer.z,heading:Math.PI};remoteActors.set(peer.id,p);}const dx=peer.x-p.x,dz=peer.z-p.z,moving=Math.hypot(dx,dz)>.025;if(moving)p.heading=Math.atan2(dx,dz);if(Math.hypot(dx,dz)>3){p.x=peer.x;p.z=peer.z;}else{p.x+=dx*mix;p.z+=dz*mix;}const save=[styleIndex,actionStart,actionKind];styleIndex=1;if(state.coopTrial){if(p.attack!==undefined&&peer.attack>p.attack){p.actionStart=t;p.actionKind=6;}if(p.dodge!==undefined&&peer.dodge>p.dodge){p.actionStart=t;p.actionKind=8;}p.attack=peer.attack;p.dodge=peer.dodge;actionStart=p.actionStart??-10;actionKind=p.actionKind??0;}else{actionStart=-10;actionKind=0;}actor(out,p.x,p.z,'player',t,moving,p.heading,'peer:'+peer.id);[styleIndex,actionStart,actionKind]=save;ring(out,p.x,p.z,.48,state.partyMembers?.includes(peer.id)?green:gold);}for(const id of remoteActors.keys())if(!presentPeers.has(id))remoteActors.delete(id);canvas.dataset.remotePlayers=String(presentPeers.size);if(!state.ritual)actor(out,display.x,display.z,'player',t,walking,display.heading,'local');if(state.town&&state.familiar&&['bone-moth','lantern-wisp','grave-raven'].includes(state.familiar.id)&&Number.isInteger(state.familiar.rank)&&state.familiar.rank>=1&&state.familiar.rank<=5){const f=state.familiar,rank=f.rank>=5?5:f.rank>=3?3:1;let x=display.x-.60*Math.sin(display.heading)+.45*Math.cos(display.heading),z=display.z-.60*Math.cos(display.heading)-.45*Math.sin(display.heading);const a=Math.round(x),b=Math.round(z);if(a<0||b<0||a>=state.width||b>=state.height||!state.tiles[b*state.width+a]){x=display.x;z=display.z;}if(!companion||companion.id!==f.id){companion={id:f.id,rank,oldRank:rank,x,z,changed:-10};}if(companion.rank!==rank){companion.oldRank=companion.rank;companion.rank=rank;companion.changed=t;}if(Math.hypot(companion.x-x,companion.z-z)>2.5){companion.x=x;companion.z=z;}else{const blend=1-Math.exp(-dt*7);companion.x+=(x-companion.x)*blend;companion.z+=(z-companion.z)*blend;}const phase=Math.max(0,Math.min(1,(t-companion.changed)/1.2)),morph=phase<.5?companion.oldRank:rank,asset=f.id+'_rank'+morph,scale=.77*(phase<1?.86+.14*Math.abs(phase*2-1):1),px=companion.x,pz=companion.z;if(!assetRenderer?.enqueue(asset,px,.12,pz,scale,display.heading,walking?'Follow':'Fly',t,true,'town-familiar')){crystal(out,px,.68+.08*Math.sin(t*3),pz,.09,.22,green);}if(phase<1){for(let i=0;i<10;i++){const a=i*Math.PI/5+t*3,rad=.2+.6*Math.sin(phase*Math.PI);crystal(out,px+rad*Math.cos(a),.4+.8*phase,pz+rad*Math.sin(a),.025,.09,gold);}ring(out,px,pz,.4+phase*.55,gold);}canvas.dataset.familiarRank=String(rank);canvas.dataset.familiarEvolution=phase<1?'active':'idle';}else{companion=null;canvas.dataset.familiarRank='';canvas.dataset.familiarEvolution='idle';}
    if(state.resonant&&view!=='overview'){for(let i=0;i<32;i++){const x=display.x+(hash(i,42,3)-.5)*10+Math.sin(t*.20+i)*.28,z=display.z+(hash(i,15,7)-.5)*10,y=.18+hash(i,9,8)*2.6+.12*Math.sin(t*.6+i);if(x<0||z<0||x>=state.width||z>=state.height)continue;let k=.35+.30*(1+Math.sin(t*1.7+i))*.5;const c=(i%5===0?gold:rgb(119,183,157)).map(v=>v*k);crystal(out,x,y,z,.011+.007*hash(i,0),.04,c);}}
    if(state.coopTrial&&t-waltzStart<1.15&&state.peers?.length){const peer=remoteActors.get(state.peers[0].id);if(peer){const q=Math.max(0,(t-waltzStart)/1.15),c=rgb(145,229,200),d=rgb(175,158,242);for(let j=0;j<3;j++){ring(out,display.x,display.z,.54+q*.65+j*.18,c);ring(out,peer.x,peer.z,.54+q*.65+j*.18,d);}let prev=[display.x,.48,display.z];for(let j=1;j<=12;j++){const u=j/12,p=[display.x+(peer.x-display.x)*u,.48+Math.sin(u*Math.PI)*(.7+.1*Math.sin(t*9)),display.z+(peer.z-display.z)*u];if(Math.hypot(p[0]-prev[0],p[1]-prev[1],p[2]-prev[2])>.0001)limb(out,prev,p,.025,.025,j%2?c:d,5);prev=p;}canvas.dataset.waltzEffect='active';}}else canvas.dataset.waltzEffect='inactive';
    if(state.resonant&&actionKind===7&&t-actionStart<.65){let q=Math.max(0,(t-actionStart)/.65),c=state.art===2?rgb(133,184,255):state.art===3?gold:green;for(let j=0;j<3;j++)ring(out,display.x,display.z,.42+q*(.75+j*.22)+j*.12,c);for(let j=0;j<7;j++){let a=t*3+j*Math.PI*2/7,r=.38+q*.72;crystal(out,display.x+r*Math.cos(a),.28+q*.76,display.z+r*Math.sin(a),.028,.12,c);}}

    if(gl){if(state.district==='hall'){for(const x of [4,14])for(const z of [5,9])assetRenderer?.enqueue('gothic_fluted_pillar',x,0,z,.65,0,'',0);for(const x of [3,7,11,15])assetRenderer?.enqueue('gothic_wall_lancet',x,0,.78,.77,0,'',0);}if(state.district==='archive')for(const x of [3,4,5,11,12,13])for(const z of [4,8])assetRenderer?.enqueue('archive_bookshelf',x,0,z,.45,0,'',0);if(state.district==='crypt')for(const x of [5,7,9])for(const z of [5,9])assetRenderer?.enqueue('catacomb_sarcophagus',x,0,z,.6,0,'',0);
    if(assetRenderer&&state.district==='hall'){for(let x=2;x<=17;x+=3)for(let z=2;z<=12;z+=3)assetRenderer.enqueue('gothic_floor_tile',x,.006,z,.75,0,'',0);for(const x of [1,17])assetRenderer.enqueue('gothic_lantern_post',x,0,.65,.64,0,'',0);}
    if(assetRenderer&&state.district==='cathedral'){for(const x of [4,18])for(const z of [5,9,13,17,21])assetRenderer.enqueue('gothic_fluted_pillar',x,0,z,1.1,0,'',0);for(const x of [2,20])for(const z of [5,9,13,17,21])assetRenderer.enqueue('gothic_ribbed_vault',x,3.98,z,1,0,'',0);}
    if(assetRenderer&&state.district==='woodland'){for(let z=1;z<state.height-1;z++)for(let x=1;x<state.width-1;x++)if(!state.tiles[z*state.width+x]){if(x>=15&&x<=17&&z>=11&&z<=12){if(x!==16||!assetRenderer.ready('graveyard_mausoleum'))assetRenderer.enqueue('graveyard_headstone',x,0,z,.64,0,'',0);}else if(!(assetRenderer.ready('gothic_weathered_angel_statue')&&r2ArtPlacements(state).some(p=>p.x===x&&p.z===z)))assetRenderer.enqueue('hollowwood_gnarled_tree',x,0,z,.58+.1*hash(x,z,79),hash(x,z,30)*6.28,'',0);}assetRenderer.enqueue('ruined_causeway_arch',16,0,-1.7,1.1,0,'',0);assetRenderer.enqueue('graveyard_mausoleum',16,0,11.5,.32,0,'',0);}
    if(assetRenderer&&state.district)for(const p of r2ArtPlacements(state))assetRenderer.enqueue(p.id,p.x,p.y,p.z,p.scale,0,'',0);
    if(assetRenderer&&state.district==='archive')assetRenderer.enqueue('archive_lectern',8,0,.74,.8,Math.PI,'',0);
    if(assetRenderer&&state.district==='crypt')for(const x of [4,14])for(const z of [3,12])assetRenderer.enqueue('catacomb_ritual_brazier',x,0,z,.88,0,'',0);
    if(assetRenderer&&state.ritual){const dk=ritualDaisKey(state.ritual.stage);if(!greenMoonEnabled(state.ritual.stage))assetRenderer.enqueue(assetRenderer.ready(dk)?dk:'ritual_dais_floor',6,-.31,5,1,0,'',0);for(const p of moonArenaProps(state.ritual.stage))assetRenderer.enqueue(p.id,p.x,0,p.z,p.scale,p.rotation||0,'',0);}
    const shadowOn=assetRenderer&&(state.ritual||state.district)&&assetRenderer.shadowPass(SkellAssetRenderer.shadowMatrix(state.ritual?6:(state.width-1)/2,state.ritual?5:(state.height-1)/2,Math.max(state.width,state.height)*.77),buffers[0],staticCount);
    if(state.district&&!state.ritual){
      const fCol=state.district==='woodland'?rgb(122,255,178):state.district==='crypt'?rgb(255,176,84):rgb(198,224,255);
      for(let m=0;m<18;m++){const fx=display.x+(hash(m,4,9)-.5)*14+Math.sin(t*.9+m)*.45,fy=.45+hash(m,8,3)*2.4+Math.sin(t*1.6+m)*.25,fz=display.z+(hash(m,6,2)-.5)*14+Math.cos(t*.8+m)*.45;sparkle(fx,fy,fz,.09+.04*Math.sin(t*3.5+m),fCol,.42+.28*Math.sin(t*2.8+m),1.1);}
    }
        gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,materialTexture);gl.viewport(0,0,width,height);gl.clearColor(...(state.interior&&!state.outdoor?[.047,.063,.059]:fog),(greenMoonEnabled(state.ritual?.stage)||vista&&(!state.interior||state.outdoor)||state.outdoor)?0:1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.uniformMatrix4fv(vp,false,mat);gl.uniform3fv(eyeU,focus);gl.uniform3fv(fogU,fog);gl.uniform3fv(ambientU,lighting.ambient);gl.uniform1f(materialU,greenMoonEnabled(state.ritual?.stage)?5:state.district==='woodland'?4:state.district==='cathedral'?3:state.outdoor?2:state.ritual||state.district||state.wilderness?1:0);gl.uniform1f(densityU,(state.expedition&&view==='overview'?.00017:.0016)*(lighting.densityScale||1));if(assetRenderer)assetRenderer.bindShadow(program,shadowOn);gl.uniform3fv(gl.getUniformLocation(program,'uCuePos'),cueLight?.pos||[0,0,0]);gl.uniform3fv(gl.getUniformLocation(program,'uCueColor'),cueLight?.color||[0,0,0]);gl.uniform1f(gl.getUniformLocation(program,'uCueStrength'),cueLight?.strength||0);drawBuffer(buffers[0],staticCount);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[1]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.DYNAMIC_DRAW);drawBuffer(buffers[1],out.length/6);
    if(assetRenderer){assetRenderer.draw(mat,focus,lighting.ambient,fog,.001*(lighting.densityScale||1),cueLight,shadowOn,greenMoonEnabled(state.ritual?.stage));const stats=assetRenderer.stats();canvas.dataset.assetDraws=String(stats.draws);canvas.dataset.assetTriangles=String(stats.triangles);canvas.dataset.skinnedActors=String(stats.skinned);canvas.dataset.assetIds=stats.assets;canvas.dataset.assetError=stats.errors;canvas.dataset.assetNormalMaps=String(stats.normalMaps);canvas.dataset.shadowDraws=String(stats.shadowDraws);canvas.dataset.shadowMap=String(!!shadowOn);canvas.dataset.animationBlends=String(stats.blended);canvas.dataset.footCorrection=stats.footCorrection.toFixed(4);canvas.dataset.assetBufferBytes=String(stats.bufferBytes);canvas.dataset.assetTextureBytes=String(stats.textureBytes);canvas.dataset.sharedTextures=String(stats.sharedHits);canvas.dataset.instancedDraws=String(stats.instancedDraws);canvas.dataset.animationTransitions=String(stats.transitionCount);canvas.dataset.beltClearanceVertices=String(stats.beltVertices);canvas.dataset.drawCalls=String(2+stats.draws+stats.shadowDraws);}else canvas.dataset.drawCalls='2';if(glow.length&&glowProgram){gl.useProgram(glowProgram);gl.uniformMatrix4fv(glowLoc.vp,false,mat);gl.bindBuffer(gl.ARRAY_BUFFER,glowBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(glow),gl.DYNAMIC_DRAW);for(const [loc,n,offset] of [[glowLoc.p,3,0],[glowLoc.c,3,12],[glowLoc.uv,2,24]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,32,offset);}gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,glow.length/8);canvas.dataset.drawCalls=String(Number(canvas.dataset.drawCalls)+1);gl.depthMask(true);gl.disable(gl.BLEND);for(const loc of [glowLoc.p,glowLoc.c,glowLoc.uv])gl.disableVertexAttribArray(loc);}canvas.dataset.glowParticles=String(glow.length/48);}else drawSoftware([staticMesh,out],mat,focus,fog,width,height);canvas.dataset.triangles=String((staticCount+out.length/6)/3);canvas.dataset.renderer=gl?'webgl':'software';if(!document.hidden&&!canvas.hidden)raf=requestAnimationFrame(frame);
  }
  function update(s){bossTransition=nextBossTransition(bossTransition,s.ritual,performance.now()/1000,spellTime);if(state?.ritual&&s.ritual&&(state.ritual.directorVersion!==s.ritual.directorVersion||state.ritual.stage!==s.ritual.stage)&&chapter===s.chapter)rebuild(s);if(s.coopTrial&&state?.coopTrial&&s.waltzes>state.waltzes)waltzStart=performance.now()/1000;if(s.town&&state?.town&&(s.lit!==state.lit||s.house!==state.house||s.sites?.length!==state.sites?.length||JSON.stringify(s.projects)!==JSON.stringify(state.projects)||JSON.stringify(s.furnishings)!==JSON.stringify(state.furnishings))){rebuild(s);}if(chapter!==s.chapter){chapter=s.chapter;rebuild(s);display={x:s.x,z:s.z,ex:s.ex,ez:s.ez,heading:Math.PI};focus=null;}else if(state&&(s.x!==state.x||s.z!==state.z)){display.heading=Math.atan2(s.x-state.x,s.z-state.z);if(Math.abs(s.x-state.x)+Math.abs(s.z-state.z)>2){display.x=s.x;display.z=s.z;}}state=s;const clock=s.worldClock;const minute=clock?.minute;const rawLight=s.ritual?{...worldLightForMinute(null),key:'ritual-'+arenaArchitecture(s.ritual.stage),ambient:[[.93,.84,.70],[1.08,.79,.58],[.75,.91,.79],[.76,.87,1.06],[.91,.72,1.02],[1.07,.98,.78]][s.ritual.stage]||[.93,.84,.70],fog:[[.105,.087,.075],[.14,.07,.04],[.07,.12,.10],[.065,.09,.15],[.13,.07,.14],[.15,.13,.08]][s.ritual.stage]||[.105,.087,.075],densityScale:.5}:s.outdoor?weatherLight(minute??1080,clock?.weather||'mist'):s.district?{...worldLightForMinute(null),key:'district-'+s.district,ambient:s.district==='hall'?[.94,.86,.73]:s.district==='archive'?[.84,.87,.83]:s.district==='cathedral'?[1.05,.96,.88]:[.78,.81,.67],fog:s.district==='hall'?[.15,.115,.085]:s.district==='archive'?[.10,.14,.14]:s.district==='cathedral'?[.18,.15,.12]:[.105,.13,.095],densityScale:.65}:weatherLight(minute,clock?.weather);const moonScene=greenMoonEnabled(s.ritual?.stage)||s.district==='woodland'&&globalThis.SKELL_CANDIDATES?.qualification?.r3GreenMoon===true;const nextLight=moonScene?greenMoonLight(graveyardLight(rawLight,s.ritual?'ritual':s.district)):graveyardLight(rawLight,s.ritual?'ritual':s.district);if(nextLight.key!==lighting.key){lighting=nextLight;staticProjection=null;rasterBackground=null;}if(gl&&moonScene&&!vista){canvas.style.backgroundImage=greenMoonSky();canvas.style.backgroundSize='clamp(104px,15vw,220px) clamp(104px,15vw,220px),cover,cover';canvas.style.backgroundPosition='78% 19%,center,center';canvas.style.backgroundRepeat='no-repeat';}else if(gl&&s.outdoor&&!vista){canvas.style.backgroundImage=outdoorSky(lighting);canvas.style.backgroundSize='cover';canvas.style.backgroundPosition='center';canvas.style.backgroundRepeat='no-repeat';}else if(gl&&!vista){canvas.style.backgroundImage='';canvas.style.backgroundSize='';canvas.style.backgroundPosition='';canvas.style.backgroundRepeat='';};canvas.style.filter='';canvas.dataset.lightKey=lighting.key;canvas.dataset.atmosphere=s.ritual||s.district==='woodland'?'graveyard':'original';canvas.dataset.worldPhase=clock?.phase||'local';canvas.dataset.weather=clock?.weather||'clear';if(!raf&&!lost&&!canvas.hidden){last=performance.now();raf=requestAnimationFrame(frame);}}
  function setView(v){view=v;focus=null;if(state&&!raf&&!lost){last=performance.now();raf=requestAnimationFrame(frame);}}
  const onLost=e=>{e.preventDefault();lost=true;cancelAnimationFrame(raf);raf=0;canvas.dispatchEvent(new Event('world3dfailed'));};const onVisibility=()=>{if(!document.hidden&&state&&!raf&&!lost){last=performance.now();raf=requestAnimationFrame(frame);}};canvas.addEventListener('webglcontextlost',onLost);document.addEventListener('visibilitychange',onVisibility);
  return {update,setView,dispose(){lost=true;cancelAnimationFrame(raf);raf=0;for(const [name,fn] of [['pointerdown',onDown],['pointermove',onMove],['pointerup',onUp],['pointercancel',onUp],['lostpointercapture',onUp],['contextmenu',onMenu],['wheel',onWheel]])canvas.removeEventListener(name,fn);canvas.removeEventListener('webglcontextlost',onLost);document.removeEventListener('visibilitychange',onVisibility);if(vistaImage)vistaImage.onload=null;if(gl){assetRenderer?.dispose();for(const b of buffers)gl.deleteBuffer(b);gl.deleteTexture(materialTexture);if(glowBuffer)gl.deleteBuffer(glowBuffer);if(glowProgram)gl.deleteProgram(glowProgram);gl.deleteProgram(program);}},setStyle(i){styleIndex=Math.max(0,Math.min(2,i|0));},animate(a,elapsed=0){if(a===6||a===7||a===8){actionKind=a;actionStart=performance.now()/1000-Math.max(0,Math.min(10,Number(elapsed)||0));}}};
}

// Expedition presentation recovery. A canvas cannot change context type after WebGL
// initialization; replace that canvas, retain the last authoritative visual snapshot.
// R2 opt-in asset placements; unchanged authoritative collision map.
function r2ArtPlacements(s){
 const result=[];
 if(!s||!Array.isArray(s.tiles)||!Number.isInteger(s.width)||!Number.isInteger(s.height)||s.tiles.length!==s.width*s.height)return result;
 function add(id,x,z,scale,hx,hz,y=0){
   const minX=x-hx*scale,maxX=x+hx*scale,minZ=z-hz*scale,maxZ=z+hz*scale;
   for(let b=Math.max(0,Math.ceil(minZ-.5));b<=Math.min(s.height-1,Math.floor(maxZ+.5));b++)for(let a=Math.max(0,Math.ceil(minX-.5));a<=Math.min(s.width-1,Math.floor(maxX+.5));a++)if(s.tiles[b*s.width+a])return;
   result.push({id,x,y,z,scale,minX,maxX,minZ,maxZ});
 }
 if(s.district==='cathedral')add('gothic_cathedral_altar_candelabra',11,4,.35,2.1,1.3);
 if(s.district==='woodland'){
   for(const x of [9,23])add('gothic_weathered_angel_statue',x,6,.24,1.939,.951);
   for(const x of [8,24])add('gothic_castle_belltower_spire',x,-5.5,.85,2.7,2.7);
 }
 return result;
}

function createResilientWorld3D(canvas,assets,art={}){
  let adapter=null,snapshot=null,mode='follow',style=0;
  function attach(force){
    if(force){adapter?.dispose();const next=canvas.cloneNode(false);for(const key of Object.keys(next.dataset))delete next.dataset[key];canvas.replaceWith(next);canvas=next;}
    adapter=createWorld3D(canvas,assets,art,force);adapter.setView(mode);adapter.setStyle(style);if(snapshot)adapter.update(snapshot);
    if(!force)canvas.addEventListener('world3dfailed',()=>attach(true),{once:true});
  }
  try{attach(false);}catch(e){console.warn('GPU initialization failed; using software rendering:',e.message);attach(true);}
  return {dispose(){adapter?.dispose();adapter=null;snapshot=null;},update(s){snapshot=s;adapter.update(s);},setView(v){mode=v;adapter.setView(v);},setStyle(i){style=i;adapter.setStyle(i);},animate(a,elapsed=0){adapter.animate(a,elapsed);}};
}

if(typeof module!=='undefined'&&module.exports)module.exports={worldLightForMinute,weatherLight,ritualCameraSpring,cinematicEnvelope,districtPatrol,spellCameraProfile,outdoorSky,duelCameraPlan,summonPose,arenaTheme,bossPresentation,arenaArchitecture,bossAwakening,nextBossTransition,bossFrame,woodlandPaths,graveyardLight,r2ArtPlacements,greenMoonLight,greenMoonSky,moonArenaProps,greenMoonEnabled,majesticRitualEnvelope};
