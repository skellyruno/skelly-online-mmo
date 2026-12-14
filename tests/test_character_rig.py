"""Independent binary structure/skin/animation validation, not an Unreal import."""
import json, math, pathlib, struct, subprocess, sys, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 p=pathlib.Path(tmp)/'rig.glb';subprocess.run([sys.executable,str(root/'scripts/generate_character_rig.py'),str(p)],check=True);b=p.read_bytes();magic,v,size=struct.unpack_from('<4sII',b);assert (magic,v,size)==(b'glTF',2,len(b));n,kind=struct.unpack_from('<I4s',b,12);assert kind==b'JSON';d=json.loads(b[20:20+n]);length,kind=struct.unpack_from('<I4s',b,20+n);binary=b[28+n:];assert kind==b'BIN\0' and length==len(binary)==d['buffers'][0]['byteLength']
 def read(i):
  a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];fmt={5123:'H',5126:'f'}[a['componentType']];return list(struct.iter_unpack('<'+fmt*n,binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))
 skin=d['skins'][0];joints=skin['joints'];assert len(joints)==17 and len(set(joints))==17
 # Verify global bind translations exactly invert the joint hierarchy.
 parents={child:i for i,node in enumerate(d['nodes']) for child in node.get('children',[])};world=[]
 for j,m in zip(joints,read(skin['inverseBindMatrices'])):
  t=d['nodes'][j]['translation'];expected=[t[k]+(world[parents[j]][k] if j in parents else 0) for k in range(3)];world.append(expected);assert all(abs(m[12+k]+expected[k])<1e-6 for k in range(3))
 vertices=0
 for primitive in d['meshes'][0]['primitives']:
  a=primitive['attributes'];positions=read(a['POSITION']);normals=read(a['NORMAL']);js=read(a['JOINTS_0']);ws=read(a['WEIGHTS_0']);assert len(read(a['TEXCOORD_0']))==len(positions) and all(math.isfinite(v) for uv in read(a['TEXCOORD_0']) for v in uv)
  assert len(positions)==len(normals)==len(js)==len(ws) and len(positions)%3==0;vertices+=len(positions)
  assert all(all(math.isfinite(x) for x in p) for p in positions)
  assert all(abs(sum(x*x for x in n)-1)<1e-5 for n in normals)
  assert all(all(0<=j<len(joints) for j in x) for x in js)
  assert all(abs(sum(w)-1)<1e-6 and min(w)>=0 for w in ws)
 assert {a['name'] for a in d['animations']}=={'Idle','Walk','Run','Cast','Dodge','Hit'}
 for anim in d['animations']:
  for channel in anim['channels']:
   sampler=anim['samplers'][channel['sampler']];times=read(sampler['input']);rots=read(sampler['output']);expected=33 if anim['name'] in ('Walk','Run') else 5
   assert len(times)==len(rots)==expected and all(times[i]<times[i+1] for i in range(expected-1));assert channel['target']['node'] in joints
   if channel['target']['path']=='rotation':assert all(abs(sum(x*x for x in q)-1)<1e-5 for q in rots)
   else:assert channel['target']['path']=='translation' and channel['target']['node']==1 and all(len(q)==3 for q in rots)
   assert rots[0]==rots[-1];assert len(set(rots))>1
 # Independently reconstruct ankle position and check stance height at every sampled key.
 for anim in (a for a in d['animations'] if a['name'] in ('Walk','Run')):
  channels={(ch['target']['node'],ch['target']['path']):read(anim['samplers'][ch['sampler']]['output']) for ch in anim['channels']}
  for base,offset in ((8,0),(14,.5)):
   for i in range(33):
    phase=(i/32+offset)%1
    hip,knee,ankle=[2*math.atan2(channels[(j,'rotation')][i][0],channels[(j,'rotation')][i][3]) for j in (base,base+1,base+2)]
    y=channels[(1,'translation')][i][1]-.38*math.cos(hip)-.36*math.cos(hip+knee)
    assert abs(hip+knee+ankle)<1e-5
    if phase<.60:assert abs(y-.08)<1e-5
    else:assert y>=.079
 assert vertices//3>1200
 assert len(d['images'])==len(d['textures'])==9
 import zlib
 for i,im in enumerate(d['images']):
  bv=d['bufferViews'][im['bufferView']];raw=binary[bv['byteOffset']:bv['byteOffset']+bv['byteLength']];assert raw[:8]==b'\x89PNG\r\n\x1a\n';offset=8;idat=b''
  while offset<len(raw):
   n,tag=struct.unpack_from('>I4s',raw,offset);data=raw[offset+8:offset+8+n];assert zlib.crc32(tag+data)&0xffffffff==struct.unpack_from('>I',raw,offset+8+n)[0];offset+=12+n
   if tag==b'IHDR':assert struct.unpack('>IIBBBBB',data)==(128,128,8,2,0,0,0)
   if tag==b'IDAT':idat+=data
  pixels=zlib.decompress(idat);assert len(pixels)==128*(128*3+1);assert len(set(pixels))>4
  assert d['textures'][i]['source']==i
 for i,mat in enumerate(d['materials']):
  assert mat['pbrMetallicRoughness']['baseColorTexture']['index']==3*i and mat['normalTexture']['index']==3*i+2
 print(f'GLB validated: {len(joints)} joints, {vertices//3} triangles, {len(d["animations"])} clips, normalized weights, valid inverse bind transforms, UVs and nine embedded PBR maps')
