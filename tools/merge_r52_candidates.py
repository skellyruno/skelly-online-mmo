"""Build a private R52 candidate overlay, leaving both input archives unchanged.
Usage: python tools/merge_r52_candidates.py R44.zip R52.zip merged.zip
Only the eight reviewed GLBs and their optional OBJ exports are eligible.
"""
import argparse, hashlib, json, pathlib, tempfile, zipfile

BASE = '8298a83cd6fccd935add93b3ce658f1de7cfa778'
# Pin exact qualified inputs, not filenames; newer candidates require requalification.
R44_SHA = 'e343e897a3e31aa46c1e1aa3469cd5804339b662da2eba9a050f3bb1faa514ca'
R52_SHA = '47d3d6e79c4cf15c8e33bb8f6a5c81a270db8f8e1ecd3c4636105377eb0e1e03'
STEMS = ['characters/Returned/Returned_'+s for s in ('Ash','Crimson','Verdant','LOD1')] + [
    'environment/academy_kit/gothic_fluted_pillar',
    'environment/academy_kit/gothic_lantern_post',
    'environment/graveyard_hollowwood_kit/hollowwood_gnarled_tree',
    'environment/ritual_chamber_kit/ritual_dais_floor']
ALLOWED = {'Candidates/'+s+ext for s in STEMS for ext in ('.glb','.obj')}

def sha(b): return hashlib.sha256(b).hexdigest()
def file_sha(p):
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()

def records(z):
    names=z.namelist()
    if len(names)!=len(set(names)): raise ValueError('Duplicate archive path')
    for name in names:
        p=pathlib.PurePosixPath(name)
        if p.is_absolute() or '..' in p.parts or '\\' in name: raise ValueError('Unsafe archive path '+name)
    m=json.loads(z.read('manifest.json')); rows={}
    for r in m['files']:
        path=r['path']
        if path in rows or path not in names: raise ValueError('Invalid manifest path '+path)
        b=z.read(path)
        if len(b)!=r['bytes'] or sha(b)!=r['sha256']: raise ValueError('Integrity error '+path)
        rows[path]=r
    if set(rows)!=(set(names)-{'manifest.json'}): raise ValueError('Unexpected manifest coverage')
    return m,rows

def merge(base,candidate,out):
    base,candidate,out=map(pathlib.Path,(base,candidate,out))
    if out.exists() or out.resolve() in (base.resolve(),candidate.resolve()): raise FileExistsError('Use a new output path')
    if file_sha(base)!=R44_SHA or file_sha(candidate)!=R52_SHA: raise ValueError('Unqualified input archive SHA-256')
    with zipfile.ZipFile(base) as old,zipfile.ZipFile(candidate) as new:
        m,rows=records(old); n,changes=records(new)
        if n['base_commit']!=BASE: raise ValueError('Wrong candidate base')
        selected={p:r for p,r in changes.items() if r['category'] in ('candidate_glb','candidate_obj_fallback')}
        if set(selected)!=ALLOWED: raise ValueError('Unexpected candidate selection')
        for p,r in selected.items():
            if p.endswith('.glb') and p not in rows: raise ValueError('Unexpected new GLB '+p)
            q=dict(rows.get(p,{}));q.pop('validation',None)
            q.update(path=p,bytes=r['bytes'],sha256=r['sha256'],license='Skell Online original (R52 supplied license notice)',r52_overlay=True,r52_candidate_metadata={k:v for k,v in r.items() if k not in ('path','bytes','sha256')})
            rows[p]=q
        m['baseline_summary']=m.pop('summary',{})
        m['release']='R52-qualified-overlay';m['source_commit']=BASE;m['files']=list(rows.values());m['r52_provenance']={'base_archive_sha256':R44_SHA,'candidate_archive_sha256':R52_SHA,'overlay_paths':sorted(selected)}
        license_path='R52_LICENSES.txt';license_bytes=new.read('LICENSES');m['files'].append({'path':license_path,'bytes':len(license_bytes),'sha256':sha(license_bytes),'license':'R52 supplied notice'})
        with tempfile.NamedTemporaryFile(dir=out.parent,prefix='.r52-',suffix='.zip',delete=False) as f: temp=pathlib.Path(f.name)
        try:
            with zipfile.ZipFile(temp,'w',zipfile.ZIP_DEFLATED,compresslevel=1) as dest:
                for p in rows: dest.writestr(p,new.read(p) if p in selected else old.read(p))
                dest.writestr(license_path,license_bytes);dest.writestr('manifest.json',json.dumps(m,indent=2)+'\n')
            with zipfile.ZipFile(temp) as dest: records(dest)
            # Exclusive creation prevents accidental overwrite if a target appears during the build.
            with out.open('xb') as dst,temp.open('rb') as src:
                import shutil;shutil.copyfileobj(src,dst)
        finally: temp.unlink(missing_ok=True)
    print('Verified private overlay: 8 GLBs, 8 OBJ exports; original archives untouched.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('base');p.add_argument('candidate');p.add_argument('output');a=p.parse_args();merge(a.base,a.candidate,a.output)
