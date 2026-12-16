import bpy, pathlib, json, sys, math
args=sys.argv[sys.argv.index('--')+1:]; root=pathlib.Path(args[0]); out=pathlib.Path(args[1]); rows=[]
for f in sorted(root.glob('*.glb')):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f)); meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']; rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']; assert meshes
 for o in meshes:o.data.calc_loop_triangles()
 row={'asset':f.name,'triangles':sum(len(o.data.loop_triangles) for o in meshes),'bones':[len(o.data.bones) for o in rigs],'actions':sorted(a.name for a in bpy.data.actions),'finite':all(math.isfinite(v) for o in meshes for x in o.data.vertices for v in x.co)}
 assert row['finite']; rows.append(row); print('AUDIT',row,flush=True)
out.write_text(json.dumps(rows,indent=2))
