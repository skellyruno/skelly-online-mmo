"""Apply R58 GLB delta to a verified R57 asset archive without mutating either input."""
import hashlib,json,sys,zipfile
from pathlib import Path

def merge(base,delta,out):
    base,delta,out=map(Path,(base,delta,out));assert out.resolve() not in (base.resolve(),delta.resolve()) and not out.exists(), 'choose a new output path'
    with zipfile.ZipFile(base) as z,zipfile.ZipFile(delta) as d:
        manifest=json.loads(z.read('manifest.json'));rows={r['path']:r for r in manifest['files']};changes=json.loads(d.read('r58_delta_manifest.json'));table={r['path']:r for r in changes};assert len(table)==len(changes)==29
        assert set(table)<=set(rows) and set(d.namelist())==set(table)|{'r58_delta_manifest.json'}
        with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=3) as o:
            for i in z.infolist():
                if i.filename=='manifest.json':continue
                b=z.read(i.filename);r=rows.get(i.filename);q=table.get(i.filename)
                if r:assert len(b)==r['bytes'] and hashlib.sha256(b).hexdigest()==r['sha256'],i.filename
                if q:
                    assert r['sha256']==q['base'];b=d.read(i.filename);assert len(b)==q['bytes'] and hashlib.sha256(b).hexdigest()==q['sha256'];r.update(bytes=q['bytes'],sha256=q['sha256'])
                o.writestr(i,b)
            manifest['release']='R58 regional arenas and original skeletal attack candidates from R57';o.writestr('manifest.json',json.dumps(manifest,indent=2))
    print('Applied 29 checksum-pinned GLB replacements; originals preserved.')
if __name__=='__main__':merge(*sys.argv[1:])
