"""Run inside Blender 4.5 LTS, one asset per process. Never edit input GLB."""
import bpy, pathlib, argparse, json, sys, hashlib
p=argparse.ArgumentParser();p.add_argument('source',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);a=p.parse_args(sys.argv[sys.argv.index('--')+1:]);src=a.source.resolve();out=a.output.resolve()
if not src.is_file() or src.suffix.lower()!='.glb' or out.exists():raise RuntimeError('Use existing GLB and a new output directory')
if bpy.app.version < (4,5,0):raise RuntimeError('Blender 4.5+ required')
out.mkdir(parents=True);bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.unit_settings.system='METRIC';bpy.context.scene.unit_settings.scale_length=1;bpy.context.scene.render.fps=30
bpy.ops.import_scene.gltf(filepath=str(src)); meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']; actions=sorted(bpy.data.actions,key=lambda x:x.name)
if not meshes:raise RuntimeError('No mesh imported')
# Keep source transforms, UVs, weights, normals and existing clips. Do not decimate or apply armature transforms.
for image in bpy.data.images:
    if image.source=='FILE' and not image.packed_file:image.pack()
# Save editable source before export. FBX carries rig/animations; full PBR fidelity is qualified separately.
bpy.ops.wm.save_as_mainfile(filepath=str(out/(src.stem+'.blend')))
# FBX take names contain the armature object name. Short export-only names prevent 63-byte truncation on reimport.
# Editable .blend is saved before this; actual bone identities and animation names are unchanged.
for index, rig in enumerate(rigs):
    rig.name = 'Rig' if len(rigs) == 1 else f'Rig{index:02d}'
    rig.data.name = rig.name + '_Skeleton'
bpy.ops.export_scene.fbx(filepath=str(out/(src.stem+'.fbx')),use_selection=False,object_types={'ARMATURE','MESH','EMPTY'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,add_leaf_bones=False,use_armature_deform_only=False,bake_anim=bool(actions),bake_anim_use_all_actions=True,bake_anim_use_nla_strips=False,bake_anim_simplify_factor=0.0,path_mode='COPY',embed_textures=True)
report={'status':'blender_exported_unity_import_pending','source_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'blender':bpy.app.version_string,'mesh_objects':len(meshes),'bones':[[b.name for b in o.data.bones] for o in rigs],'actions':[{'name':x.name,'frame_range':list(x.frame_range)} for x in actions],'outputs':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in out.iterdir() if f.suffix in ('.blend','.fbx')}}
(out/'export.json').write_text(json.dumps(report,indent=2)+'\n')
