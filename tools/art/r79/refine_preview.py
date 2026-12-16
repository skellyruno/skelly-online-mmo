import bpy,sys,pathlib,math,json
from mathutils import Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);sc=bpy.context.scene
print('PREVIEW',[(o.name,o.type,tuple(round(x,2) for x in o.location),tuple(round(x,2) for x in o.dimensions)) for o in bpy.data.collections['03_Preview_only'].objects],flush=True)
cam=sc.camera;cam.location=(18.45,-27.9,2.20);cam.rotation_euler=(Vector((16,-5,2.85))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=27
# move only preview actor by its root to a more readable left-of-path foreground position.
for o in bpy.data.collections['03_Preview_only'].objects:
 if o.parent is None and o.type in {'ARMATURE','EMPTY'}:o.location+=Vector((-.9,-.8,0))
moon=bpy.data.objects.get('Preview_moon');moon.location=(15,20,18);moon.scale=(.95,.95,.95)
# Slightly warmer accent light on the foreground; green remains reserved for magic.
col=bpy.data.collections['04_Lighting_and_camera'];d=bpy.data.lights.new('R79_Foreground_amber','AREA');d.energy=110;d.color=(1,.59,.31);d.shape='DISK';d.size=3;o=bpy.data.objects.new(d.name,d);col.objects.link(o);o.location=(12.5,-24,2.8);o.rotation_euler=(Vector((15,-21,1))-o.location).to_track_quat('-Z','Y').to_euler()
sc.render.resolution_x=1280;sc.render.resolution_y=720;sc.cycles.samples=16;sc.render.threads=4;sc.view_settings.exposure=.25
bpy.context.preferences.filepaths.save_version=0;sc.render.filepath=str(out/'R79_Graveyard_Final.png');bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R79.blend'));bpy.ops.render.render(write_still=True)
