"""Export a separate character candidate at origin, retaining the original rig and animation identities."""
import bpy,sys,pathlib,json,math,hashlib
from mathutils import Matrix,Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);sc=bpy.context.scene;rig=bpy.data.objects['returned-ash_Skeleton'];hero=bpy.data.objects['returned-ash'];cape=bpy.data.objects['R80_Mourning_mantle'];objects=[rig,hero,cape]
# Ensure skin relationships, without altering the archived scene.
for o in [hero,cape]:
 old=o.matrix_world.copy();o.parent=rig;o.matrix_world=old
# Parent transforms carry children. Preserve skeleton and bone names.
rig.location=Vector((0,0,0));bpy.context.view_layer.update();assert rig.matrix_world.translation.length<.001
# The cloth has five bone groups and normalized weights. Make thickness real mesh geometry without applying skinning.
bpy.context.view_layer.objects.active=cape;bpy.ops.object.select_all(action='DESELECT');cape.select_set(True)
for mod in list(cape.modifiers):
 if mod.type=='SOLIDIFY':
  bpy.ops.object.modifier_apply(modifier=mod.name)
for v in cape.data.vertices:assert abs(sum(g.weight for g in v.groups)-1)<1e-5
# Name the temporary export rig to avoid FBX take truncation; bones and action names unchanged.
rig.name='Rig';rig.data.name='Rig_Skeleton';bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
# Keep a separate editable source containing only these three objects and their actions.
for o in list(bpy.context.scene.objects):
 if o not in objects:bpy.data.objects.remove(o,do_unlink=True)
sc.camera=None;bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(out/'Returned_Ash_Mourning_R80.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Returned_Ash_Mourning_R80.glb'),use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_anim_single_armature=True)
bpy.ops.export_scene.fbx(filepath=str(out/'Returned_Ash_Mourning_R80.fbx'),use_selection=True,object_types={'ARMATURE','MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,add_leaf_bones=False,bake_anim=True,bake_anim_use_all_actions=True,bake_anim_use_nla_strips=False,bake_anim_simplify_factor=0.0,path_mode='COPY',embed_textures=True)
