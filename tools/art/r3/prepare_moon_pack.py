"""Create a reversible first-arena overlay from the bounded R2 pack and original R81 maps."""
import argparse,base64,hashlib,io,json,pathlib,struct,zipfile
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('runtime',type=pathlib.Path);p.add_argument('r81',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);a=p.parse_args()
if a.output.exists():raise FileExistsError(a.output)
raw=a.runtime.read_text().strip();prefix='globalThis.SKELL_CANDIDATES=';assert raw.startswith(prefix) and raw.endswith(';');pack=json.loads(raw[len(prefix):-1]);key='ritual_dais_graveyard';before=base64.b64decode(pack['models'][key]);n=struct.unpack_from('<I',before,12)[0];j=json.loads(before[20:20+n]);b=bytearray(before[28+n:]);prims=j['meshes'][0]['primitives'];old=len(prims);names=[j['materials'][q['material']]['name'] for q in prims];assert names.count('r66_cathedral_stained_glass_apse')==1 and names.count('r66_cathedral_flagstone_floor')==1
j['meshes'][0]['primitives']=[q for q in prims if j['materials'][q['material']]['name']!='r66_cathedral_stained_glass_apse'];assert len(j['meshes'][0]['primitives'])==old-1
floor=next(m for m in j['materials'] if m['name']=='r66_cathedral_flagstone_floor');pb=floor['pbrMetallicRoughness'];pb['baseColorFactor']=[.33,.42,.32,1];pb['roughnessFactor']=.52;pb['metallicFactor']=0.;floor.pop('emissiveTexture',None);floor['emissiveFactor']=[0,0,0]
# Keep the existing flagstone pattern; add the verified rainstone normal map for damp surface relief.
with zipfile.ZipFile(a.r81) as z:
 im=Image.open(io.BytesIO(z.read('Textures/R81_Rainstone_normal.png'))).convert('RGB');im.thumbnail((256,256),Image.Resampling.LANCZOS);buf=io.BytesIO();im.save(buf,format='PNG',optimize=True);data=buf.getvalue()
b.extend(b'\0'*(-len(b)%4));off=len(b);b.extend(data);j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(data)});j['images'].append({'bufferView':len(j['bufferViews'])-1,'mimeType':'image/png','name':'R81_Rainstone_normal'});j['textures'].append({'source':len(j['images'])-1});floor['normalTexture']={'index':len(j['textures'])-1,'scale':.55};b.extend(b'\0'*(-len(b)%4));j['buffers'][0]['byteLength']=len(b);h=json.dumps(j,separators=(',',':')).encode();h+=b' '*(-len(h)%4);after=struct.pack('<4sII',b'glTF',2,28+len(h)+len(b))+struct.pack('<I4s',len(h),b'JSON')+h+struct.pack('<I4s',len(b),b'BIN\0')+b;pack['models'][key]=base64.b64encode(after).decode();pack.setdefault('qualification',{})['r3GreenMoon']=True
for mid,shade in [('gothic_weathered_angel_statue',[.52,.59,.51,1]),('gothic_castle_belltower_spire',[.63,.67,.57,1])]:
 src=base64.b64decode(pack['models'][mid]);size=struct.unpack_from('<I',src,12)[0];doc=json.loads(src[20:20+size]);payload=src[28+size:];assert len(payload)%4==0
 for mat in doc['materials']:
  if any(word in mat.get('name','') for word in ('granite','wings','plinth','castle_stone','castle_slate')):
   mat.setdefault('pbrMetallicRoughness',{})['baseColorFactor']=shade
 hdr=json.dumps(doc,separators=(',',':')).encode();hdr+=b' '*(-len(hdr)%4);dest=struct.pack('<4sII',b'glTF',2,28+len(hdr)+len(payload))+struct.pack('<I4s',len(hdr),b'JSON')+hdr+struct.pack('<I4s',len(payload),b'BIN\0')+payload;pack['models'][mid]=base64.b64encode(dest).decode()
out=prefix+json.dumps(pack,separators=(',',':'))+';';assert len(out.encode())<126*1024*1024;a.output.write_text(out);print(json.dumps({'asset':key,'before':hashlib.sha256(before).hexdigest(),'after':hashlib.sha256(after).hexdigest(),'removedPrimitive':'r66_cathedral_stained_glass_apse','preservedPrimitives':len(j['meshes'][0]['primitives']),'models':len(pack['models']),'audio':len(pack['audio']),'bytes':len(out)},indent=2))
