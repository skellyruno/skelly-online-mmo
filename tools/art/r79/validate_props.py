import bpy,sys,pathlib,json,math,hashlib
from mathutils import Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);report={};spec=json.loads((out/'props.json').read_text());
for name,expected in spec.items():
 report[name]={}
 for fmt in ('glb','fbx'):
  path=out/'Props'/f'{name}.{fmt}';bpy.ops.wm.read_factory_settings(use_empty=True)
  if fmt=='glb':bpy.ops.import_scene.gltf(filepath=str(path))
  else:bpy.ops.import_scene.fbx(filepath=str(path))
  bpy.context.view_layer.update();meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];vs=[];tris=0
  for o in meshes:
   o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles);vs.extend(o.matrix_world@v.co for v in o.data.vertices)
  assert len(meshes)==expected['meshes'] and tris==expected['triangles'];assert all(math.isfinite(c) for v in vs for c in v);assert abs(min(v.z for v in vs))<.01
  report[name][fmt]={'triangles':tris,'meshes':len(meshes),'height_m':round(max(v.z for v in vs),4),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
 assert abs(report[name]['glb']['height_m']-report[name]['fbx']['height_m'])<.001
(out/'prop_reimport_report.json').write_text(json.dumps(report,indent=2)+'\n');print('8 format imports passed',flush=True)
