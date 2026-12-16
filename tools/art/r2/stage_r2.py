#!/usr/bin/env python3
"""Build private, bounded, opt-in asset overlay. Never modifies source runtime or game rules."""
import argparse,base64,hashlib,json,pathlib,struct,io,sys
import numpy as np
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent.parent/'r1'))
from audit_topology import arr
from PIL import Image
from check_glb import inspect,load
PREFIX='globalThis.SKELL_CANDIDATES='
LIMIT=126*1024*1024
WORLD={'gothic_cathedral_altar_candelabra':(2.1,1.3),'gothic_weathered_angel_statue':(1.939,.951),'gothic_castle_belltower_spire':(2.7,2.7)}
CHAR={'returned-ash','returned-ash-low','veiled-sentinel','buried-bellkeeper','buried-bellkeeper-low','buried-bellkeeper-awakened','buried-bellkeeper-awakened-low'}

def encode(j,b):
 j['buffers'][0]['byteLength']=len(b); raw=json.dumps(j,separators=(',',':')).encode(); raw+=b' '*(-len(raw)%4); b+=b'\0'*(-len(b)%4)
 return struct.pack('<4sII',b'glTF',2,28+len(raw)+len(b))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(b),b'BIN\0')+b

def compact(p,limit):
 j,data=load(p); b=bytearray(); iv={im['bufferView'] for im in j.get('images',[])}; refs={a['bufferView'] for a in j['accessors'] if 'bufferView' in a}; assert not iv&refs
 for i,v in enumerate(j['bufferViews']):
  old=data[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]; b.extend(b'\0'*(-len(b)%4)); v['byteOffset']=len(b)
  if i in iv:
   im=Image.open(io.BytesIO(old)); im.load(); assert im.width&(im.width-1)==0 and im.height&(im.height-1)==0, 'renderer requires POT'
   if max(im.size)>limit:
    im.thumbnail((limit,limit),Image.Resampling.LANCZOS); buf=io.BytesIO(); im.save(buf,format='PNG',optimize=True); old=buf.getvalue()
    for image in j['images']:
     if image['bufferView']==i:image['mimeType']='image/png'
  v['byteLength']=len(old);b.extend(old)
 return encode(j,bytes(b))

def run(base,models,out,tex=256,full_base=None):
 raw=base.read_text().strip();assert raw.startswith(PREFIX) and raw.endswith(';'); d=json.loads(raw[len(PREFIX):-1]); full=d if full_base is None else json.loads(full_base.read_text().strip()[len(PREFIX):-1]); assert set(p.stem for p in models.glob('*.glb'))==CHAR|set(WORLD), 'expected exact R2 asset selection'; assert not out.exists();out.mkdir(); rows=[]
 for p in sorted(models.glob('*.glb')):
  key=p.stem; old=full['models'].get(key); original=inspect(p); j,b=load(p)
  if key in CHAR:
   assert old, 'missing immutable original rig baseline: '+key
   tmp=out/(key+'.baseline.glb');tmp.write_bytes(base64.b64decode(old)); baseline=inspect(tmp);tmp.unlink()
   assert original['skins']==baseline['skins'], key+' skeleton mismatch'
   assert original['animations']==baseline['animations'], key+' animation mismatch'
  else:
   assert key in WORLD and not original['skins'] and not original['animations'] and len(j['nodes'])==1 and len(j['meshes'])==1
   node=j['nodes'][0]; assert not any(k in node for k in ('matrix','translation','rotation','scale')), 'unqualified node transform'
   positions=np.concatenate([arr(j,b,pr['attributes']['POSITION']) for m in j['meshes'] for pr in m['primitives']]);hx,hz=WORLD[key];assert np.max(np.abs(positions[:,0]))<=hx+1e-5 and np.max(np.abs(positions[:,2]))<=hz+1e-5, 'placement footprint mismatch: '+key
  q=out/(key+'.glb');q.write_bytes(compact(p,128 if key in WORLD or key.endswith('-low') else tex)); new=inspect(q);assert new['skins']==original['skins'] and new['animations']==original['animations'] and new['triangles']==original['triangles']
  d['models'][key]=base64.b64encode(q.read_bytes()).decode();rows.append({'key':key,'source':original['sha256'],'runtime':new['sha256'],'bytes':q.stat().st_size,'triangles':new['triangles']})
 q=d.setdefault('qualification',{});q['partial']=True;q['r2AssetCandidates']=rows;q['r2TextureLimit']={'high':tex,'lowAndWorld':128};q['r2OmittedOptionalLods']=[];q['r2OmittedAudio']=[]
 def payload():return PREFIX+json.dumps(d,separators=(',',':'))+';\n'
 # Preserve all primary models. Optional LODs first, then optional audio tails.
 keep={x['key'] for x in rows}
 for k in sorted((k for k in d['models'] if k.endswith('-low') and k not in keep and q.get('modelProvenance',{}).get(k,{}).get('revision')!='R70 preserved'),key=lambda x:len(d['models'][x]),reverse=True):
  if len(payload().encode())<=LIMIT:break
  del d['models'][k];q['r2OmittedOptionalLods'].append(k)
 for k in sorted(k for k in d['audio'] if k.endswith('/tail')):
  if len(payload().encode())<=LIMIT:break
  del d['audio'][k];q['r2OmittedAudio'].append(k)
 data=payload().encode();assert len(data)<=LIMIT, 'candidate exceeds existing bounded pack; choose a smaller texture limit'
 (out/'r2_preview_pack.js').write_bytes(data);(out/'report.json').write_text(json.dumps({'assets':rows,'models':len(d['models']),'audio':len(d['audio']),'packBytes':len(data),'omittedLods':q['r2OmittedOptionalLods'],'omittedAudio':q['r2OmittedAudio']},indent=2));print('STAGED',len(rows),len(d['models']),len(d['audio']),len(data))
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('base',type=pathlib.Path);p.add_argument('models',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);p.add_argument('--texture-limit',type=int,choices=[128,256,512],default=256);p.add_argument('--full-baseline',type=pathlib.Path,required=True,help='verified full R71 runtime including low variants');a=p.parse_args();run(a.base,a.models,a.output,a.texture_limit,a.full_baseline)
