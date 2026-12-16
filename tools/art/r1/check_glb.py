#!/usr/bin/env python3
"""Offline GLB structural/rig regression preflight. No Blender or third-party dependencies.
Not a renderer, collision validator, or substitute for Khronos glTF Validator.
"""
import argparse, collections, hashlib, json, math, pathlib, struct
TYPES={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
COMP={5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'}

def load(path):
    b=path.read_bytes(); magic,v,n=struct.unpack_from('<4sII',b)
    if magic!=b'glTF' or v!=2 or n!=len(b): raise ValueError('invalid GLB header')
    chunks={}; p=12
    while p<len(b):
        sz,kind=struct.unpack_from('<I4s',b,p); p+=8
        if p+sz>len(b) or sz%4 or kind in chunks: raise ValueError('invalid GLB chunk')
        chunks[kind]=b[p:p+sz];p+=sz
    j=json.loads(chunks[b'JSON']); data=chunks.get(b'BIN\0',b'')
    if len(j.get('buffers',[]))!=1 or 'uri' in j['buffers'][0] or j['buffers'][0]['byteLength']>len(data):raise ValueError('expected self-contained single buffer')
    for view in j.get('bufferViews',[]):
        if view['buffer']!=0 or view.get('byteOffset',0)<0 or view['byteLength']<0 or view.get('byteOffset',0)+view['byteLength']>j['buffers'][0]['byteLength']:raise ValueError('view bounds')
    for im in j.get('images',[]):
        if 'bufferView' not in im: raise ValueError('expected embedded images')
        j['bufferViews'][im['bufferView']]
    return j,data

def inspect(path):
    j,data=load(path); nodes=j.get('nodes',[]); meshes=j.get('meshes',[]); views=j['bufferViews']; access=j['accessors']; cache={}
    def read(i):
        if i in cache:return cache[i]
        a=access[i]
        if 'sparse' in a or a['type'] not in TYPES:raise ValueError('unsupported accessor layout; use full validator')
        v=views[a['bufferView']]; fmt='<'+COMP[a['componentType']]*TYPES[a['type']]; size=struct.calcsize(fmt); stride=v.get('byteStride',size); off=a.get('byteOffset',0); count=a['count']; start=v.get('byteOffset',0)+off
        if count<1 or stride<size or off<0 or off+stride*(count-1)+size>v['byteLength']:raise ValueError('accessor bounds')
        values=[struct.unpack_from(fmt,data,start+k*stride) for k in range(count)]
        if a['componentType']==5126 and not all(math.isfinite(x) for row in values for x in row):raise ValueError('nonfinite accessor')
        cache[i]=values;return values
    def fingerprint(i):
        a=access[i];fmt='<'+COMP[a['componentType']]*TYPES[a['type']];h=hashlib.sha256()
        for row in read(i):h.update(struct.pack(fmt,*row))
        return [a['type'],a['componentType'],a['count'],a.get('normalized',False),h.hexdigest()]
    for i in range(len(access)):read(i)
    tris=0
    for m in meshes:
        for p in m['primitives']:
            if p.get('mode',4)!=4:raise ValueError('nontriangle primitive')
            attrs=p['attributes']; positions=read(attrs['POSITION']); n=len(positions)
            if any(len(read(i))!=n for i in attrs.values()):raise ValueError('attribute count mismatch')
            idx=[x[0] for x in read(p['indices'])] if 'indices' in p else range(n)
            if len(idx)%3 or any(not isinstance(x,int) or x<0 or x>=n for x in idx):raise ValueError('invalid triangle indices')
            tris+=len(idx)//3
            if 'WEIGHTS_0' in attrs:
                a=access[attrs['WEIGHTS_0']]; factor={5121:255,5123:65535,5126:1}.get(a['componentType'])
                if factor is None or any(min(x)<0 or abs(sum(x)/factor-1)>0.025 for x in read(attrs['WEIGHTS_0'])):raise ValueError('invalid weight sum')
    parents={}
    for i,n in enumerate(nodes):
        for child in n.get('children',[]):
            if child<0 or child>=len(nodes) or child in parents:raise ValueError('invalid node parent')
            parents[child]=i
    def name(i):return nodes[i].get('name',f'@{i}')
    skins=[]
    for s in j.get('skins',[]):
        ids=s['joints']; names=[name(i) for i in ids]
        if len(names)!=len(set(names)):raise ValueError('duplicate joint names')
        skins.append({'joints':names,'parents':[name(parents[i]) if i in parents else None for i in ids], 'rest':[ {k:nodes[i][k] for k in ('translation','rotation','scale','matrix') if k in nodes[i]} for i in ids], 'inverse_bind':fingerprint(s['inverseBindMatrices']) if 'inverseBindMatrices' in s else None})
    for n in nodes:
        if 'skin' in n and 'mesh' in n:
            limit=len(j['skins'][n['skin']]['joints'])
            for p in meshes[n['mesh']]['primitives']:
                if 'JOINTS_0' in p['attributes'] and any(x<0 or x>=limit for row in read(p['attributes']['JOINTS_0']) for x in row):raise ValueError('joint index outside skin')
    animations={}
    for a in j.get('animations',[]):
        key=a.get('name',''); channels=[]
        if not key or key in animations:raise ValueError('ambiguous animation name')
        for c in a['channels']:
            s=a['samplers'][c['sampler']]; t=c['target']; ts=read(s['input']);
            if any(x[0]>=y[0] for x,y in zip(ts,ts[1:])):raise ValueError('animation times not increasing')
            channels.append([name(t['node']),t['path'],s.get('interpolation','LINEAR'),fingerprint(s['input']),fingerprint(s['output'])])
        animations[key]=sorted(channels,key=lambda x:(x[0],x[1]))
    return {'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'meshes':len(meshes),'triangles':tris,'materials':len(j.get('materials',[])),'images':len(j.get('images',[])),'skins':skins,'animations':animations}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('asset',type=pathlib.Path);p.add_argument('--baseline',type=pathlib.Path);args=p.parse_args();r=inspect(args.asset)
    if args.baseline:
        b=inspect(args.baseline)
        for k in ('skins','animations'):
            if r[k]!=b[k]:raise SystemExit('FAIL: protected '+k+' changed; separate experiment required')
    print(json.dumps({'asset':str(args.asset),**{k:v for k,v in r.items() if k not in ('skins','animations')},'joints':[len(s['joints']) for s in r['skins']],'clips':sorted(r['animations']),'protected_comparison':bool(args.baseline)},indent=2))
if __name__=='__main__':main()
