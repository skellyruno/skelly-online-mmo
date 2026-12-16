import bpy,sys,pathlib
from mathutils import Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);sc=bpy.context.scene
# The camera and actor are presentation-only, not part of the validated environment export.
for o in bpy.data.collections['03_Preview_only'].objects:
 if o.parent is None and o.type in {'ARMATURE','EMPTY'}:
  o.location+=Vector((1.25,1.0,0))
# Soft reflected moonlight on chapel stone and the character; preserve the dark mood.
lights=bpy.data.collections['04_Lighting_and_camera'];d=bpy.data.lights.new('Moon_bounce','AREA');d.energy=950;d.shape='DISK';d.size=13;d.color=(.68,.78,1);o=bpy.data.objects.new(d.name,d);lights.objects.link(o);o.location=(10,-13,11);o.rotation_euler=(Vector((16,1,4))-o.location).to_track_quat('-Z','Y').to_euler()
d=bpy.data.lights.new('Low_soft_rim','AREA');d.energy=160;d.shape='DISK';d.size=4;d.color=(.78,.85,1);o=bpy.data.objects.new(d.name,d);lights.objects.link(o);o.location=(13,-20,3.8);o.rotation_euler=(Vector((16.5,-20.8,1.1))-o.location).to_track_quat('-Z','Y').to_euler()
sc.camera.rotation_euler=(Vector((16,-5,2.8))-sc.camera.location).to_track_quat('-Z','Y').to_euler();sc.cycles.samples=16;sc.render.filepath=str(out/'R78_Graveyard_Render.png');bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R78.blend'));bpy.ops.render.render(write_still=True)
