/* Original draft layout authoring. Never mutates the shipped game or server. */
(function(root){'use strict';
function validate(r){
 const errors=[];if(!r||!Array.isArray(r.rows)||r.rows.length<3||r.rows.length>64||typeof r.rows[0]!=='string')return ['Map must contain 3–64 rows'];
 const h=r.rows.length,w=r.rows[0].length;if(w<3||w>64||r.rows.some(x=>typeof x!=='string'||x.length!==w||/[^.#]/.test(x)))return ['Map must be rectangular, 3–64 columns, with . and # only'];
 const inside=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isInteger)&&p[0]>=0&&p[0]<w&&p[1]>=0&&p[1]<h;
 const open=p=>inside(p)&&r.rows[p[1]][p[0]]==='.';
 if(!Array.isArray(r.objectives)||r.objectives.length!==3)return ['Exactly three objectives required'];
 const points=[r.spawn,r.guardian,...r.objectives],names=['Spawn','Guardian','Objective 1','Objective 2','Objective 3'];const uniq=new Set();
 points.forEach((p,i)=>{if(!open(p))errors.push(names[i]+' must be on walkable ground');else if(uniq.has(p.join(',')))errors.push(names[i]+' overlaps another marker');else uniq.add(p.join(','));});
 if(!Number.isInteger(r.guardianHP)||r.guardianHP<1||r.guardianHP>100000)errors.push('Guardian health must be 1–100000');
 if(open(r.spawn)){const q=[r.spawn],seen=new Set([r.spawn.join(',')]);for(let i=0;i<q.length;i++){let [x,y]=q[i];for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let n=[x+dx,y+dy],k=n.join(',');if(open(n)&&!seen.has(k)){seen.add(k);q.push(n);}}}let total=r.rows.reduce((n,row)=>n+[...row].filter(c=>c==='.').length,0);if(total!==seen.size)errors.push(`${total-seen.size} unreachable walkable tiles`);}
 return errors;
}
function paint(r,x,y,mode){if(!Number.isInteger(x)||!Number.isInteger(y)||y<0||y>=r.rows.length||x<0||x>=r.rows[0].length)return false;let p=[x,y];if(mode==='wall'||mode==='floor'){const row=r.rows[y];r.rows[y]=row.slice(0,x)+(mode==='wall'?'#':'.')+row.slice(x+1);}else if(mode==='spawn'||mode==='guardian')r[mode]=p;else if(/^objective[0-2]$/.test(mode))r.objectives[Number(mode.at(-1))]=p;else return false;return true;}
function resize(r,w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<3||h<3||w>64||h>64)return false;r.rows=Array.from({length:h},(_,y)=>(r.rows[y]||'').slice(0,w).padEnd(w,'#'));return true;}
const api={validate,paint,resize};if(typeof module!=='undefined')module.exports=api;else root.WorldEditor=api;
})(typeof globalThis!=='undefined'?globalThis:this);
