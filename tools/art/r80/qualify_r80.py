"""Normalize static mesh topology before export; qualify cape weights and sampled motion."""
import bpy,bmesh,json,sys,pathlib,math
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);sc=bpy.context.scene;geo=bpy.data.collections['01_Static_environment'];props=bpy.data.collections['02_Original_R71_props'];objs=list(geo.objects)+list(props.objects)
rep={'repaired_meshes':[],'source_triangles':0,'normalized_triangles':0};seen=set()
for o in objs:
 m=o.data
 if m in seen:continue
 seen.add(m);m.calc_loop_triangles();rep['source_triangles']+=len(m.loop_triangles)
 if m.validate(verbose=False,clean_customdata=False):rep['repaired_meshes'].append(m.name)
 # triangulate once in editable source to avoid per-export tessellation drift
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.triangulate(bm,faces=list(bm.faces));bm.to_mesh(m);bm.free();m.update();m.calc_loop_triangles();rep['normalized_triangles']+=len(m.loop_triangles)
 assert not m.validate(verbose=False,clean_customdata=False),m.name
# Skin weights and actual pose sampling on all original animations.
rig=bpy.data.objects['returned-ash_Skeleton'];cape=bpy.data.objects['R80_Mourning_mantle'];hero=bpy.data.objects['returned-ash'];saved=cape.matrix_world.copy();cape.parent=rig;cape.matrix_world=saved
assert len(rig.data.bones)==17
for v in cape.data.vertices:assert abs(sum(g.weight for g in v.groups)-1)<1e-5
anim=rig.animation_data;prev=anim.action;slot=anim.action_slot;frame=sc.frame_current;samples=0;max_move=0;unique=[]
for a in sorted(bpy.data.actions,key=lambda a:a.name):
 anim.action=a
 if a.slots:anim.action_slot=a.slots[0]
 for i in range(5):
  f=round(a.frame_range[0]+(a.frame_range[1]-a.frame_range[0])*i/4);sc.frame_set(f);dg=bpy.context.evaluated_depsgraph_get();ev=cape.evaluated_get(dg);m=ev.to_mesh();assert len(m.vertices)>0
  coords=[ev.matrix_world@v.co for v in m.vertices];assert all(math.isfinite(t) for v in coords for t in v);assert max(v.length for v in coords)<100
  ev.to_mesh_clear();samples+=1
 unique.append(a.name)
anim.action=prev
if slot and prev:anim.action_slot=slot
sc.frame_set(frame);bpy.context.view_layer.update();rep.update({'bones':len(rig.data.bones),'cape_weighted_vertices':len(cape.data.vertices),'animation_names':unique,'pose_samples':samples,'pose_test_scope':'finite evaluated mesh vertices; does not certify clipping, cloth realism or equivalence'});
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R80.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in objs:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'Memorial_Woodland_R80.glb'),use_selection=True,export_apply=True,export_animations=False)
bpy.ops.export_scene.fbx(filepath=str(out/'Memorial_Woodland_R80.fbx'),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,bake_anim=False,path_mode='COPY',embed_textures=True)
(out/'topology_and_pose_report.json').write_text(json.dumps(rep,indent=2)+'\n');print(rep,flush=True)
