#!/usr/bin/env python3
"""Blender runner. Fail closed on missing engine or changed GLB; stage atomically."""
import argparse, pathlib, json, hashlib, subprocess, tempfile, os, shutil
HERE=pathlib.Path(__file__).resolve().parent
# First Echo + Bell Below + gothic environment. Other verified assets stay available.
FIRST=['returned-ash','returned-crimson','returned-verdant','hollow-initiate','veiled-sentinel','keeper-of-the-threshold','inkbound-revenant','buried-bellkeeper','buried-bellkeeper-awakened','nameless-reliquary-guardian','bound-echo','graveyard_mausoleum','graveyard_headstone','hollowwood_gnarled_tree','gothic_lantern_post','gothic_pointed_archway','ritual_dais_graveyard','ritual_dais_floor','ritual_dais_lantern','ritual_dais_archive','ritual_dais_ossuary']
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def require(ok,msg):
 if not ok:raise ValueError(msg)
def main():
 p=argparse.ArgumentParser();p.add_argument('--blender',required=True);p.add_argument('--source',required=True,type=pathlib.Path);p.add_argument('--output',required=True,type=pathlib.Path);p.add_argument('--all',action='store_true');a=p.parse_args();src=a.source.resolve();dest=a.output.resolve();exe=shutil.which(a.blender)
 if not exe:raise SystemExit('Blender executable not available. No conversion performed.')
 if dest.exists():raise SystemExit('Refusing to overwrite export workspace')
 report=json.loads((src/'preflight.json').read_text());meta=report['models_detail'];names=sorted(pathlib.Path(k).stem for k in meta) if a.all else FIRST;dest.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(dir=dest.parent) as td:
  root=pathlib.Path(td)/'export';root.mkdir()
  for name in names:
   path=src/'models'/(name+'.glb');expected=meta['models/'+name+'.glb'];require(sha(path)==expected['sha256'],name+' source hash');out=root/name
   subprocess.run([exe,'--background','--factory-startup','--python-exit-code','1','--python',str(HERE/'blender_export.py'),'--',str(path),str(out)],check=True,timeout=600)
   r=json.loads((out/'export.json').read_text());require(r['source_sha256']==expected['sha256'] and r['mesh_objects']>0,name+' export metadata')
   # Blender may namespace names; preserve all source action names as exact or suffix tokens.
   imported=[x['name'] for x in r['actions']];missing=[c for c in expected['clips'] if not any(c==n or n.endswith('|'+c) or n.endswith('_'+c) for n in imported)]
   if missing:raise RuntimeError(f'{name}: missing source animation names {missing}; inspect export manually')
   for f,h in r['outputs'].items():require(sha(out/f)==h,name+' output hash')
   r['source_clips']=expected['clips'];(out/'export.json').write_text(json.dumps(r,indent=2)+'\n')
  (root/'batch.json').write_text(json.dumps({'status':'blender_exported_unity_import_pending','assets':names},indent=2));os.rename(root,dest)
 print(f'{len(names)} exported; Unity import and PBR/animation parity still required')
if __name__=='__main__':main()
