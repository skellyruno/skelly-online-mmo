#!/usr/bin/env python3
"""Recover pinned R71 source assets into a NEW artist workspace; no engine claims."""
import argparse,hashlib,json,struct,zipfile,pathlib,math,tempfile,os,shutil
ROOT=pathlib.Path(__file__).resolve().parent

def sha(b): return hashlib.sha256(b).hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def glb_info(b):
    magic,ver,size=struct.unpack_from('<4sII',b)
    if (magic,ver,size)!=(b'glTF',2,len(b)): raise ValueError('GLB header')
    n,k=struct.unpack_from('<II',b,12)
    if k!=0x4E4F534A or n+20>len(b):raise ValueError('GLB JSON chunk')
    d=json.loads(b[20:20+n]); nodes=d.get('nodes',[]); acc=d['accessors']; bounds=[]; triangles=0
    for m in d['meshes']:
        for p in m['primitives']:
            if p.get('mode',4)!=4:raise ValueError('Non-triangle primitive')
            a=acc[p['attributes']['POSITION']]; v=a['count']; low=a['min'];high=a['max']
            if any(not math.isfinite(x) for x in low+high) or any(x>y for x,y in zip(low,high)):raise ValueError('Invalid bounds')
            bounds.append([low,high]); count=acc[p['indices']]['count'] if 'indices' in p else v
            if count%3:raise ValueError('Triangle index count')
            triangles+=count//3
    rigs=[[nodes[j].get('name','') for j in s['joints']] for s in d.get('skins',[])]
    clips=[a.get('name','') for a in d.get('animations',[])]
    if len(clips)!=len(set(clips)):raise ValueError('Duplicate animation names')
    for a in d.get('animations',[]):
        for ch in a['channels']:
            require(0<=ch['sampler']<len(a['samplers']) and 0<=ch['target']['node']<len(nodes),'Invalid animation channel')
    return dict(triangles=triangles,mesh_count=len(d['meshes']),skin_joint_names=rigs,clips=clips,local_bounds=bounds,materials=len(d.get('materials',[])),textures=len(d.get('textures',[])))

def prepare(zips,dest,manifest):
    if dest.exists():raise FileExistsError(dest)
    m=json.loads(manifest.read_text()); dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as td:
        temp=pathlib.Path(td)/'source';temp.mkdir(); seen=set(); report={}
        for part in m['parts']:
            p=zips/part['name']; require(sha(p.read_bytes())==part['sha256'],str(p))
            with zipfile.ZipFile(p) as z:
                require(set(z.namelist())==set(part['members']),str(p))
                for name in z.namelist():
                    if name in seen or name not in m['files'] or '..' in pathlib.PurePosixPath(name).parts or name.startswith('/'):raise ValueError(name)
                    seen.add(name); b=z.read(name);meta=m['files'][name]
                    require(len(b)==meta['bytes'] and sha(b)==meta['sha256'],name)
                    q=temp/name;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(b)
                    if name.endswith('.glb'):report[name]={'sha256':meta['sha256'],**glb_info(b)}
        require(seen==set(m['files']),'Missing assets'); a=report['models/buried-bellkeeper.glb']; b=report['models/buried-bellkeeper-awakened.glb'];require(a['skin_joint_names']==b['skin_joint_names'] and 'Awaken_Morph' in b['clips'],'Bellkeeper rig/clip mismatch')
        out={'status':'source_preflight_only','models':len(report),'audio':len(seen)-len(report),'clips':sum(len(x['clips']) for x in report.values()),'models_detail':report,'engine_import_verified':False};(temp/'preflight.json').write_text(json.dumps(out,indent=2)+'\n');os.rename(temp,dest)
    return out
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archives',type=pathlib.Path);p.add_argument('destination',type=pathlib.Path);p.add_argument('--manifest',type=pathlib.Path,default=ROOT/'R71_ASSET_MANIFEST.json');a=p.parse_args();r=prepare(a.archives.resolve(),a.destination.resolve(),a.manifest);print({k:v for k,v in r.items() if k!='models_detail'})
