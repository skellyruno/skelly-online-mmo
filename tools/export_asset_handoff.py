"""Export tracked source, genuine generated fallback assets and a self-contained brief.
No account files, secrets, private art, build caches or local databases are read."""
import hashlib, io, json, pathlib, subprocess, sys, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from generate_character_rig import generate as rig, BONES
from generate_geometry import generate as geometry
from material_textures import material_maps
out=pathlib.Path(sys.argv[1]).resolve();out.mkdir(parents=True,exist_ok=True)
sha=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
paths=['AGENTS.md','README.md','CMakeLists.txt','SkellyOnline.uproject','Config','Source','THIRD_PARTY','third_party','desktop','docs','experiments','scripts','server','tests','tools','web']
source=subprocess.check_output(['git','archive','--format=zip','HEAD','--',*paths],cwd=ROOT)
(out/'SOURCE_SNAPSHOT.zip').write_bytes(source)
candidate=out/'baseline_assets'
rig(candidate/'characters'/'Returned.glb')
geometry(candidate/'geometry')
for kind in ['cloth','bone','metal','stone']:
    dest=candidate/'materials'/kind;dest.mkdir(parents=True,exist_ok=True)
    for name,value in material_maps(kind,256).items():(dest/(name+'.png')).write_bytes(value)
(out/'rig_contract.json').write_text(json.dumps({'source_commit':sha,'units':'metres','up':'Y','bones':[{'name':name,'parent':parent,'local_translation':list(t)} for name,parent,t in BONES],'required_clips':['Idle','Walk','Run','Cast','Dodge','Hit'],'status':'procedural baseline, not professional rig or verified Unreal import'},indent=2),encoding='utf-8')
(out/'START_HERE.md').write_text((ROOT/'docs'/'ASSET_AGENT_OFFLINE_PROMPT.md').read_text(encoding='utf-8')+'\n\nExact included source commit: '+sha+'\n',encoding='utf-8')
manifest=[]
for p in sorted(out.rglob('*')):
    if p.is_file() and p.name!='manifest.json':
        manifest.append({'path':p.relative_to(out).as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
(out/'manifest.json').write_text(json.dumps({'source_commit':sha,'files':manifest},indent=2),encoding='utf-8')
with zipfile.ZipFile(io.BytesIO(source)) as z:assert z.testzip() is None
assert (candidate/'characters'/'Returned.glb').read_bytes()[:4]==b'glTF'
print('OFFLINE_ASSET_HANDOFF_READY',sha,len(manifest),'files')
