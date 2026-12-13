"""Optional Unreal editor commandlet. Import and qualify the original R9 GLB rig.
No replacement of approved assets. Fails if the exact six clips are not imported.
"""
import sys, uuid
from pathlib import Path
import unreal
sys.path.insert(0,str(Path(__file__).resolve().parent))
from generate_character_rig import generate
assets=unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
base='/Game/Generated/Awakening/Character'
clips=('Idle','Walk','Run','Cast','Dodge','Hit')
expected={'Returned':unreal.SkeletalMesh,**{x:unreal.AnimSequence for x in clips}}

def qualified(objects):
    if set(objects)!=set(expected) or any(not isinstance(objects[name],typ) for name,typ in expected.items()):return False
    skeleton=objects['Returned'].get_editor_property('skeleton')
    return skeleton is not None and all(objects[x].get_editor_property('skeleton')==skeleton for x in clips)

present={name:unreal.load_asset(base+'/'+name) for name in expected if assets.does_asset_exist(base+'/'+name)}
if present:
    if not qualified(present):raise RuntimeError('Partial or incompatible rig assets; preserve them and resolve manually')
else:
    temp=base+'/Import_'+uuid.uuid4().hex
    source=Path(unreal.Paths.project_saved_dir())/'GeneratedRig'/'Returned.glb';source.parent.mkdir(parents=True,exist_ok=True);generate(source)
    task=unreal.AssetImportTask();task.set_editor_property('filename',str(source.resolve()));task.set_editor_property('destination_path',temp)
    task.set_editor_property('automated',True);task.set_editor_property('save',True);task.set_editor_property('replace_existing',False)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    loaded=task.get_objects();meshes=[x for x in loaded if isinstance(x,unreal.SkeletalMesh)];anims=[x for x in loaded if isinstance(x,unreal.AnimSequence)]
    if len(meshes)!=1:raise RuntimeError('Expected exactly one imported skeletal mesh')
    selected={'Returned':meshes[0]}
    for clip in clips:
        matches=[x for x in anims if x.get_name()==clip or x.get_name().endswith('_'+clip)]
        if len(matches)!=1:raise RuntimeError('Expected exactly one animation named '+clip)
        selected[clip]=matches[0]
    if not qualified(selected):raise RuntimeError('Imported skeleton/animation compatibility check failed')
    for name,obj in selected.items():
        old=obj.get_path_name().split('.')[0];new=base+'/'+name
        if assets.does_asset_exist(new) or not assets.rename_asset(old,new):raise RuntimeError('Could not establish canonical asset: '+name)
    present={name:unreal.load_asset(base+'/'+name) for name in expected}
    if not qualified(present):raise RuntimeError('Canonical assets did not reload')
    if not all(assets.save_loaded_asset(x) for x in present.values()):raise RuntimeError('Could not save rig assets')
unreal.log('SKELLY_RIG_CANDIDATE_READY mesh=1 clips=6')
