"""Final preview camera; no live gameplay alterations."""
import bpy,sys,pathlib
from mathutils import Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);sc=bpy.context.scene;cam=sc.camera
cam.location=(18.45,-27.9,2.2);cam.rotation_euler=(1.59901201725,0,0.10658151656);cam.data.lens=26
# Move the moon out of the new roof's silhouette, not part of static export.
moon=bpy.data.objects.get('Preview_moon');moon.location=(28.5,20,18)
sc.view_settings.exposure=.32;sc.cycles.samples=18;sc.render.filepath=str(out/'R80_Graveyard.png');bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R80.blend'));bpy.ops.render.render(write_still=True)
