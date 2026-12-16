"""Actual Blender reimport of both static scene exports. Check geometry and protected travel samples."""
import bpy,json,sys,pathlib,math,hashlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
layout,folder=map(pathlib.Path,sys.argv[sys.argv.index('--')+1:]);m=json.loads(layout.read_text());W=m['width'];roads=set(m['roads']);targets=roads|{s['z']*W+s['x'] for s in m['sites']}|{m['spawn'][1]*W+m['spawn'][0]}
def metrics():
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];tris=0;verts=[];faces=[];matnames=set();images=set();base=0
 for o in meshes:
  o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
  assert all(math.isfinite(c) for v in o.data.vertices for c in v.co)
  for mat in o.data.materials:
   if mat:
    matnames.add(mat.name)
    if mat.use_nodes:
     images.update(n.image.name for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.image.size[0]>0)
  # passable floor and tiny ground decals are excluded; all actual solid dressing checked.
  if o.name.startswith(('Terrain','Road_setts','Landmark_markers')):continue
  for v in o.data.vertices:verts.append(o.matrix_world@v.co)
  for t in o.data.loop_triangles:faces.append(tuple(base+i for i in t.vertices))
  base+=len(o.data.vertices)
 tree=BVHTree.FromPolygons(verts,faces,all_triangles=True);blocked=[];count=0
 for k in sorted(targets):
  x,z=k%W,k//W
  for dx in (-.25,0,.25):
   for dz in (-.25,0,.25):
    count+=1;hit=tree.ray_cast(Vector((x+dx,-z+dz,.07)),Vector((0,0,1)),1.85)
    if hit[0] is not None:blocked.append([x,z,dx,dz,round(hit[0].z,3)])
 return {'mesh_objects':len(meshes),'triangles':tris,'material_names':len(matnames),'loaded_image_names':len(images),'route_clearance_samples':count,'blocked_samples':blocked}
results={}
for fmt in ['glb','fbx']:
 p=folder/('Memorial_Woodland_R81.'+fmt);bpy.ops.wm.read_factory_settings(use_empty=True)
 if fmt=='glb':bpy.ops.import_scene.gltf(filepath=str(p))
 else:bpy.ops.import_scene.fbx(filepath=str(p),use_image_search=True)
 bpy.context.view_layer.update();results[fmt]=metrics();results[fmt]['sha256']=hashlib.sha256(p.read_bytes()).hexdigest()
 print(fmt,results[fmt],flush=True)
(folder/'reimport_report.json').write_text(json.dumps(results,indent=2)+'\n')
assert results['glb']['triangles']==results['fbx']['triangles'] and results['glb']['triangles']>0
assert not results['glb']['blocked_samples'] and not results['fbx']['blocked_samples'], 'Protected route clearance failed'
