#!/usr/bin/env python3
"""Install source overlay into a NEW Unity project directory, preserving all pre-existing files."""
import argparse,pathlib,shutil,json,hashlib,tempfile,os
HERE=pathlib.Path(__file__).resolve().parent
p=argparse.ArgumentParser();p.add_argument('project',type=pathlib.Path);p.add_argument('--exports',type=pathlib.Path,required=True);a=p.parse_args();project=a.project.resolve();ex=a.exports.resolve();dst=project/'Assets/SkellOnline'
if not (project/'ProjectSettings/ProjectVersion.txt').is_file() or not (project/'Assets').is_dir():raise SystemExit('Create a new Unity 6 3D project first; no automatic editor/license installation')
if dst.exists():raise SystemExit('Existing SkellOnline assets: refuse overwrite')
meta=json.loads((ex/'batch.json').read_text());names=meta['assets'];
if not (len(names)==len(set(names)) and names and all(n.isascii() and n.replace('-','').replace('_','').isalnum() for n in names)):raise ValueError('Invalid asset names')
with tempfile.TemporaryDirectory(dir=project/'Assets') as t:
 tmp=pathlib.Path(t)/'SkellOnline';shutil.copytree(HERE.parent/'Assets/SkellOnline',tmp);models=tmp/'Imported';models.mkdir(); expected=[]
 for n in names:
  f=ex/n/(n+'.fbx');r=json.loads((ex/n/'export.json').read_text());
  if hashlib.sha256(f.read_bytes()).hexdigest()!=r['outputs'][f.name]:raise ValueError('FBX hash mismatch: '+n)
  shutil.copy2(f,models/f.name);expected.append({'name':n,'clips':r['source_clips'], 'rigged':bool(r['bones'])})
 (models/'expected.json').write_text(json.dumps({'models':expected},indent=2));os.rename(tmp,dst)
print('Source and hash-checked FBX staged; open Unity and run Skell Online/Build Candidate Arena')
