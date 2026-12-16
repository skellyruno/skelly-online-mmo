#!/usr/bin/env python3
"""Qualification of offline orchestration, not Blender/Unity execution."""
import json,hashlib,pathlib,subprocess,sys,tempfile,zipfile,shutil
from prepare_assets import glb_info, prepare
HERE=pathlib.Path(__file__).resolve().parent
archives=pathlib.Path(sys.argv[1]); assets=pathlib.Path(sys.argv[2]);m=HERE/'R71_ASSET_MANIFEST.json';r=json.loads((assets/'preflight.json').read_text());assert r['models']==80 and r['audio']==41 and r['clips']==231
with tempfile.TemporaryDirectory() as d:
 p=pathlib.Path(d)
 def rejects(fn):
  try:fn()
  except (ValueError,FileExistsError,AssertionError):return
  raise AssertionError('Expected rejection')
 rejects(lambda:glb_info(b'bad header bytes'+b'\0'*30));rejects(lambda:prepare(archives,assets,m))
 # Verify an altered ZIP cannot enter a destination; new workspace remains absent.
 bad=p/'bad';bad.mkdir();source=json.loads(m.read_text())['parts'][0]['name'];(bad/source).write_bytes(b'corrupt');rejects(lambda:prepare(bad,p/'not-created',m));assert not (p/'not-created').exists()
 def run(tool,*args):return subprocess.run([sys.executable,str(HERE/tool),*map(str,args)],capture_output=True,text=True)
 noengine=run('export_batch.py','--blender','__missing_blender__','--source',assets,'--output',p/'exports');assert noengine.returncode!=0 and not (p/'exports').exists()
 # Synthetic files test staging integrity only; never presented as actual FBX or imported.
 ex=p/'fixture';ex.mkdir();n='returned-ash';(ex/n).mkdir();f=ex/n/(n+'.fbx');f.write_bytes(b'fixture-not-fbx');h=hashlib.sha256(f.read_bytes()).hexdigest();(ex/n/'export.json').write_text(json.dumps({'outputs':{f.name:h},'source_clips':['Idle'],'bones':[['Root']]}));(ex/'batch.json').write_text(json.dumps({'assets':[n]}))
 project=p/'project';(project/'Assets').mkdir(parents=True);(project/'ProjectSettings').mkdir();(project/'ProjectSettings/ProjectVersion.txt').write_text('fixture');(project/'Assets/keep.txt').write_text('keep')
 good=run('stage_project.py',project,'--exports',ex);assert good.returncode==0,good.stderr;assert (project/'Assets/keep.txt').read_text()=='keep';assert (project/'Assets/SkellOnline/Imported'/f.name).read_bytes()==f.read_bytes()
 duplicate=run('stage_project.py',project,'--exports',ex);assert duplicate.returncode!=0
 shutil.rmtree(project/'Assets/SkellOnline');f.write_bytes(b'bad');bad=run('stage_project.py',project,'--exports',ex);assert bad.returncode!=0 and not (project/'Assets/SkellOnline').exists()
print('R76 asset pipeline: 80 GLBs + 41 WAVs, 231 clips; 7 negative/positive orchestration gates passed (no engine execution).')
