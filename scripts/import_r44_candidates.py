"""Opt-in Unreal candidate qualification, never replace canonical content.
Set SKELL_R44_ASSET_PACK to the supplied ZIP; run using UnrealEditor-Cmd -run=pythonscript.
Unreal execution is required to establish import compatibility.
"""
import hashlib,json,os,uuid,zipfile
from pathlib import Path
import unreal
archive=Path(os.environ['SKELL_R44_ASSET_PACK']).resolve()
folder=Path(unreal.Paths.project_saved_dir())/'R44Candidates';folder.mkdir(parents=True,exist_ok=True)
base='/Game/Generated/Awakening/R44Candidates/Import_'+uuid.uuid4().hex
with zipfile.ZipFile(archive) as z:
    records={f['path']:f for f in json.loads(z.read('manifest.json'))['files']}
    selected=[p for p in records if p.endswith('_LOD0.glb') and p.split('/')[1] in ('masters','enemies','summons')]
    selected+=['Candidates/characters/Returned/Returned_Ash.glb']
    for p in records:
        if p.endswith('.glb') and ('/environment/' in p or '/familiars/' in p):selected.append(p)
    report=[]
    for p in selected:
        row=records[p];blob=z.read(p)
        if len(blob)!=row['bytes'] or hashlib.sha256(blob).hexdigest()!=row['sha256']:raise RuntimeError('Asset integrity failure '+p)
        path=folder/Path(p).name;path.write_bytes(blob)
        task=unreal.AssetImportTask();task.set_editor_property('filename',str(path));task.set_editor_property('destination_path',base+'/'+Path(p).stem.replace('-','_'));task.set_editor_property('automated',True);task.set_editor_property('save',True);task.set_editor_property('replace_existing',False)
        unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task]);objs=task.get_objects()
        if '/environment/' in p:
            if not any(isinstance(o,unreal.StaticMesh) for o in objs):raise RuntimeError('Static mesh absent: '+p)
        else:
            meshes=[o for o in objs if isinstance(o,unreal.SkeletalMesh)];animations=[o for o in objs if isinstance(o,unreal.AnimSequence)]
            if len(meshes)!=1 or not animations:raise RuntimeError('Skeletal mesh or clips absent: '+p)
            skeleton=meshes[0].get_editor_property('skeleton')
            if skeleton is None or not all(a.get_editor_property('skeleton')==skeleton for a in animations):raise RuntimeError('Skeleton mismatch: '+p)
            if 'Returned_Ash' in p:
                for clip in ['Idle','Walk','Run','Cast','Dodge','Hit']:
                    if not any(a.get_name()==clip or a.get_name().endswith('_'+clip) for a in animations):raise RuntimeError('Required clip missing: '+clip)
        report.append({'source':p,'objects':[o.get_path_name() for o in objs]})
(folder/'unreal_import_report.json').write_text(json.dumps(report,indent=2))
unreal.log('SKELL_R44_CANDIDATES_QUALIFIED '+str(len(report)))
