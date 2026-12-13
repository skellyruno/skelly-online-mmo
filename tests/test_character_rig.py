"""Independent binary structure/skin/animation validation, not an Unreal import."""
import json, math, pathlib, struct, subprocess, sys, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 p=pathlib.Path(tmp)/'rig.glb';subprocess.run([sys.executable,str(root/'scripts/generate_character_rig.py'),str(p)],check=True);b=p.read_bytes();magic,v,size=struct.unpack_from('<4sII',b);assert (magic,v,size)==(b'glTF',2,len(b));n,kind=struct.unpack_from('<I4s',b,12);assert kind==b'JSON';d=json.loads(b[20:20+n]);length,kind=struct.unpack_from('<I4s',b,20+n);binary=b[28+n:];assert kind==b'BIN\0' and length==len(binary)==d['buffers'][0]['byteLength']
 def read(i):
  a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];fmt={5123:'H',5126:'f'}[a['componentType']];return list(struct.iter_unpack('<'+fmt*n,binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))
 skin=d['skins'][0];joints=skin['joints'];assert len(joints)==17 and len(set(joints))==17
 # Verify global bind translations exactly invert the joint hierarchy.
 parents={child:i for i,node in enumerate(d['nodes']) for child in node.get('children',[])};world=[]
 for j,m in zip(joints,read(skin['inverseBindMatrices'])):
  t=d['nodes'][j]['translation'];expected=[t[k]+(world[parents[j]][k] if j in parents else 0) for k in range(3)];world.append(expected);assert all(abs(m[12+k]+expected[k])<1e-6 for k in range(3))
 vertices=0
 for primitive in d['meshes'][0]['primitives']:
  a=primitive['attributes'];positions=read(a['POSITION']);normals=read(a['NORMAL']);js=read(a['JOINTS_0']);ws=read(a['WEIGHTS_0']);assert len(positions)==len(normals)==len(js)==len(ws) and len(positions)%3==0;vertices+=len(positions)
  assert all(all(math.isfinite(x) for x in p) for p in positions)
  assert all(abs(sum(x*x for x in n)-1)<1e-5 for n in normals)
  assert all(all(0<=j<len(joints) for j in x) for x in js)
  assert all(abs(sum(w)-1)<1e-6 and min(w)>=0 for w in ws)
 assert {a['name'] for a in d['animations']}=={'Idle','Walk','Run','Cast','Dodge','Hit'}
 for anim in d['animations']:
  for channel in anim['channels']:
   sampler=anim['samplers'][channel['sampler']];times=read(sampler['input']);rots=read(sampler['output']);assert len(times)==len(rots)==5 and all(times[i]<times[i+1] for i in range(4));assert channel['target']['node'] in joints
   assert all(abs(sum(x*x for x in q)-1)<1e-5 for q in rots);assert rots[0]==rots[-1];assert len(set(rots))>1
 print(f'GLB validated: {len(joints)} joints, {vertices//3} triangles, {len(d["animations"])} clips, normalized weights and valid inverse bind transforms')
