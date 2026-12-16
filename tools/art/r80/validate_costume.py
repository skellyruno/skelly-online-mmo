"""Actual reimport check for both rigged costume formats."""
import bpy,json,pathlib,sys,math
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);expected=set(json.loads((out/'topology_and_pose_report.json').read_text())['animation_names']);res={}
for fmt in ['glb','fbx']:
 bpy.ops.wm.read_factory_settings(use_empty=True);p=out/('Returned_Ash_Mourning_R80.'+fmt)
 if fmt=='glb':bpy.ops.import_scene.gltf(filepath=str(p))
 else:bpy.ops.import_scene.fbx(filepath=str(p))
 rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];assert len(rigs)==1;rig=rigs[0];assert len(rig.data.bones)==17
 cape=[o for o in bpy.context.scene.objects if o.type=='MESH' and 'Mourning_mantle' in o.name];assert len(cape)==1;cape=cape[0];assert any(m.type=='ARMATURE' and m.object==rig for m in cape.modifiers)
 weights=[sum(g.weight for g in v.groups) for v in cape.data.vertices];assert all(abs(x-1)<.0001 for x in weights)
 names=[a.name for a in bpy.data.actions];missing=[name for name in expected if not any(name==a or a.endswith('|'+name) or a.endswith('::'+name) for a in names)];print(fmt,names,missing,flush=True);assert not missing
 res[fmt]={'bones':len(rig.data.bones),'cape_vertices':len(weights),'max_weight_error':max(abs(x-1) for x in weights),'actions':names,'missing':missing,'root_translation':list(rig.matrix_world.translation)}
(out/'costume_reimport.json').write_text(json.dumps(res,indent=2)+'\n')
