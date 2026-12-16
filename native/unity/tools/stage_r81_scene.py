#!/usr/bin/env python3
"""Stage the authorized R81 FBX without modifying any existing candidate."""
import argparse,hashlib,pathlib,shutil,os,tempfile
p=argparse.ArgumentParser();p.add_argument('project',type=pathlib.Path);p.add_argument('fbx',type=pathlib.Path);p.add_argument('--sha256',required=True);a=p.parse_args()
root=a.project.resolve();source=a.fbx.resolve();dst=root/'Assets/SkellOnline/Imported/R81_Environment.fbx'
if not (root/'ProjectSettings/ProjectVersion.txt').is_file() or not dst.parent.is_dir():raise SystemExit('Stage the existing SkellOnline Unity overlay first')
if dst.exists():raise SystemExit('Existing R81 environment preserved')
if source.suffix.lower()!='.fbx' or not source.is_file():raise SystemExit('Verified FBX required')
if source.stat().st_size>1024**3:raise SystemExit('FBX exceeds 1 GiB budget')
with tempfile.TemporaryDirectory(dir=dst.parent) as t:
 tmp=pathlib.Path(t)/'scene.fbx';shutil.copyfile(source,tmp)
 with tmp.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
 if digest!=a.sha256.lower():raise SystemExit('R81 FBX hash mismatch')
 os.link(tmp,dst)
print('R81 verified FBX staged; use Skell Online/Preview R81 Environment. No Unity execution implied.')
