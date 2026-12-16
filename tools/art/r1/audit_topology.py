#!/usr/bin/env python3
"""Conservative GLB face audit. Retains all vertex/rig/animation data; only removes
provably collapsed edges and identical oriented faces within a single primitive.
Opposite winding is retained by default. Experimental --repair-pairs only removes
exact matching opaque double-sided pairs with unambiguous normal orientation.
Visual validation is still required before promotion. Requires NumPy.
"""
import argparse, hashlib, json, pathlib, struct
import numpy as np
from check_glb import load, inspect
T={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}; D={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
def arr(g,b,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];d=np.dtype(D[a['componentType']]);n=T[a['type']];return np.ndarray((a['count'],n),dtype=d,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*d.itemsize),d.itemsize))
def run(src,dst,repair_pairs=False):
 g,b=load(src); old=inspect(src); out=bytearray(b[:g['buffers'][0]['byteLength']]); stats=dict(collapsed=0,duplicate=0,opposite_winding=0,other_zero_area=0,oriented_pairs_removed=0); edits=0
 for m in g['meshes']:
  for p in m['primitives']:
   attrs=p['attributes']; pos=arr(g,b,attrs['POSITION']); idx=arr(g,b,p['indices']).reshape(-1,3); keys=sorted(attrs); morph=p.get('targets',[]); k_arrays=[arr(g,b,attrs[k]) for k in keys]+[arr(g,b,v) for t in morph for k,v in sorted(t.items())]; deform=[pos]+[arr(g,b,attrs[k]) for k in keys if k.startswith(('JOINTS_','WEIGHTS_'))]+[arr(g,b,t['POSITION']) for t in morph if 'POSITION' in t];
   vk=[b''.join(a[i].tobytes() for a in k_arrays) for i in range(len(pos))]; dk=[b''.join(a[i].tobytes() for a in deform) for i in range(len(pos))]; keep=[]; seen=set(); undirected=set(); pair_index={}; normals=arr(g,b,attrs['NORMAL']) if 'NORMAL' in attrs else None; material=g['materials'][p['material']] if 'material' in p else {}; can_pair=repair_pairs and normals is not None and material.get('doubleSided',False) and material.get('alphaMode','OPAQUE')=='OPAQUE' and not morph
   for tri in idx:
    a,c,d=map(int,tri); x,y,z=vk[a],vk[c],vk[d]; orient=min((x,y,z),(y,z,x),(z,x,y)); und=tuple(sorted((x,y,z)))
    if dk[a]==dk[c] or dk[c]==dk[d] or dk[d]==dk[a]:stats['collapsed']+=1;continue
    if orient in seen:stats['duplicate']+=1;continue
    if und in undirected:
     stats['opposite_winding']+=1
     if can_pair and und in pair_index:
      prior=keep[pair_index[und]]; pa,pb,pc=map(int,prior)
      n0=float(np.dot(np.cross(pos[pb]-pos[pa],pos[pc]-pos[pa]),normals[prior].sum(axis=0)))
      n1=float(np.dot(np.cross(pos[c]-pos[a],pos[d]-pos[a]),normals[tri].sum(axis=0)))
      if n0*n1<0:
       if n1>0:keep[pair_index[und]]=tri
       stats['oriented_pairs_removed']+=1;seen.add(orient);continue
    seen.add(orient);undirected.add(und);pair_index[und]=len(keep);keep.append(tri)
    if np.linalg.norm(np.cross(pos[c]-pos[a],pos[d]-pos[a]))==0:stats['other_zero_area']+=1
   if len(keep)==len(idx):continue
   if not keep:raise ValueError('would erase primitive')
   a=g['accessors'][p['indices']]; data=np.asarray(keep,dtype=idx.dtype).reshape(-1);out.extend(b'\0'*((-len(out))%4)); off=len(out);out.extend(data.tobytes());v=len(g['bufferViews']);g['bufferViews'].append(dict(buffer=0,byteOffset=off,byteLength=data.nbytes,target=34963));a={**a,'bufferView':v,'byteOffset':0,'count':len(data)};a.pop('min',None);a.pop('max',None);p['indices']=len(g['accessors']);g['accessors'].append(a);edits+=1
 dst.parent.mkdir(parents=True,exist_ok=True)
 if edits:
  g['buffers'][0]['byteLength']=len(out);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);out+=b'\0'*((-len(out))%4);dst.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(j)+len(out))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(out),b'BIN\0')+out)
 else:dst.write_bytes(src.read_bytes())
 new=inspect(dst); orig,bb=load(src); q,dd=load(dst); assert new['skins']==old['skins'] and new['animations']==old['animations']; assert all(np.array_equal(arr(orig,bb,i),arr(q,dd,i)) for i in range(len(orig['accessors'])));assert old['triangles']-new['triangles']==stats['collapsed']+stats['duplicate']+stats['oriented_pairs_removed'];return {'asset':src.name,'source_sha256':old['sha256'],'output_sha256':new['sha256'],'before':old['triangles'],'after':new['triangles'],**stats,'protected_accessors':True,'rig_animation_identical':True}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('source',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);p.add_argument('--repair-pairs',action='store_true');a=p.parse_args();a.output.mkdir(parents=True,exist_ok=False);rows=[run(f,a.output/f.name,a.repair_pairs) for f in sorted(a.source.glob('*.glb'))];(a.output/'topology_audit.json').write_text(json.dumps(rows,indent=2));print(json.dumps(rows,indent=2))
