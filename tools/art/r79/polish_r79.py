"""R79: non-destructive art pass on R78 Blender scene. New dressing is on perimeter/backdrop or existing blocked cells. No server edits."""
import bpy, math, random, sys, pathlib, json, bmesh
from mathutils import Vector, Matrix
from collections import defaultdict
from math import sin, cos, pi
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(exist_ok=True,parents=True)
sc=bpy.context.scene; rng=random.Random(7901)
geo=bpy.data.collections['01_Static_environment'];props=bpy.data.collections['02_Original_R71_props'];preview=bpy.data.collections['03_Preview_only'];lights=bpy.data.collections['04_Lighting_and_camera']
# Reuse exact R78 materials. New portable constant PBR colors complement the existing texture maps.
def mat(name,col,rough=.8,metal=0,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*col,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emit;return m
stone=[bpy.data.materials[f'Limestone_{i}'] for i in range(4)];iron=bpy.data.materials['Black_iron'];dark=bpy.data.materials['Deep_recess'];wood=bpy.data.materials['Dead_timber'];wax=bpy.data.materials['Old_wax'];flame=bpy.data.materials['Candle_flame']
trim=mat('R79_Cool_carved_stone',(.19,.205,.22),.75);roof=mat('R79_Oxidized_slate',(.045,.075,.085),.52,.12);moss=mat('R79_Moss',(.042,.095,.056),.98);grass=[mat('R79_Grass_'+str(i),c,.94) for i,c in enumerate([(.025,.058,.037),(.052,.10,.05),(.08,.10,.055)])];glass=mat('R79_Green_glass',(.045,.25,.115),.38,.1,1.3);gold=mat('R79_Aged_bronze',(.25,.15,.065),.46,.68);bone=mat('R79_Weathered_bone_stone',(.28,.285,.25),.88);cloth=mat('R79_Statue_hood',(.075,.09,.10),.95)
batches=defaultdict(lambda:[[],[]]); groups={}
def solid(g,m,v,f):
 a,b=batches[(g,m.name)];offset=len(a);a.extend(v);b.extend(tuple(offset+i for i in p) for p in f)
def box(g,m,x,y,z,sx,sy,sz,a=0):
 v=[]
 for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]:
  dx=i*sx/2;dy=j*sy/2;v.append((x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),z+k*sz/2))
 solid(g,m,v,[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)])
def tube(g,m,a,b,r1,r2,n=8):
 a,b=Vector(a),Vector(b);d=b-a
 if d.length<1e-6:return
 d.normalize();u=d.cross(Vector((0,0,1)))
 if u.length<.01:u=d.cross(Vector((0,1,0)))
 u.normalize();v=d.cross(u);vs=[tuple(p+(u*cos(i*2*pi/n)+v*sin(i*2*pi/n))*r) for p,r in [(a,r1),(b,r2)] for i in range(n)];solid(g,m,vs,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def path(g,m,pts,r=.035):
 for a,b in zip(pts,pts[1:]):tube(g,m,a,b,r,r,6)
def prism(g,m,poly,y,dep):
 n=len(poly);solid(g,m,[(x,y-dep/2,z) for x,z in poly]+[(x,y+dep/2,z) for x,z in poly],[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def ring(g,m,x,y,z,r,t=.035,n=28):path(g,m,[(x+r*cos(2*pi*i/n),y,z+r*sin(2*pi*i/n)) for i in range(n+1)],t)
def arch(g,m,x,y,z,w,h,t):
 # pointed lancet silhouette with round shoulders, independent design.
 pts=[(x-w/2,y,z),(x-w/2,y,z+h*.53)]
 for i in range(1,9):
  a=i*pi/16;pts.append((x-w/2*cos(a),y,z+h*.53+h*.47*sin(a)))
 for i in range(1,9):
  a=(8-i)*pi/16;pts.append((x+w/2*cos(a),y,z+h*.53+h*.47*sin(a)))
 pts.append((x+w/2,y,z));path(g,m,pts,t)
def lamp(name,loc,power,col,r=.5):
 d=bpy.data.lights.new(name,'POINT');d.energy=power;d.color=col;d.shadow_soft_size=r;o=bpy.data.objects.new(name,d);lights.objects.link(o);o.location=loc
# Cathedral silhouette: more slender buttresses, roof, pinnacles and original wheel tracery. Backdrop behind map.
g='Chapel_tracery';cx=16;fy=2.98
for s in (-1,1):
 for i in range(3):
  x=cx+s*(2.45+i*1.4);box(g,trim,x,fy,3.9,.22,.38,6.5);box(g,trim,x,fy,7.22,.48,.58,.32);tube(g,roof,(x,fy,7.37),(x,fy,9.5-i*.35),.32,.012,6)
 for x in [cx+s*5.6,cx+s*4.8]:
  for z in [2.5,5.5,8.1]:
   arch(g,trim,x,fy-.18,z,.62,1.48,.047);tube(g,glass,(x,fy-.22,z+.13),(x,fy-.22,z+1.13),.04,.04,6)
  for dx in [-.58,.58]:
   px=x+dx;box(g,trim,px,fy,10.6,.23,.26,1.05);tube(g,roof,(px,fy,11.1),(px,fy,12.9),.18,.01,6)
# Central rose and pointed stone surround, no imported Wizard101 artwork.
ring(g,trim,16,fy-.24,7.5,.92,.10);ring(g,gold,16,fy-.30,7.5,.69,.037);ring(g,glass,16,fy-.32,7.5,.25,.027)
for i in range(8):
 a=i*pi/4;pts=[(16+.24*cos(a),fy-.34,7.5+.24*sin(a)),(16+.68*cos(a-.16),fy-.34,7.5+.68*sin(a-.16)),(16+.86*cos(a),fy-.34,7.5+.86*sin(a)),(16+.68*cos(a+.16),fy-.34,7.5+.68*sin(a+.16)),(16+.24*cos(a),fy-.34,7.5+.24*sin(a))];path(g,glass,pts,.035)
for w,h,t in [(3.7,6.1,.11),(4.12,6.5,.08)]:arch(g,trim,16,fy-.27,.85,w,h,t)
ring(g,glass,16,fy-.40,3.8,.48,.044);path(g,glass,[(16,fy-.42,2.3),(16,fy-.42,5.1)],.045);path(g,glass,[(15.25,fy-.42,3.8),(16.75,fy-.42,3.8)],.037)
for s in [-1,1]:
 for i in range(3):
  x=16+s*(8+2*i);z=4.8-i*.42;box('Skyline',stone[0],x,7.0,2.6,1.05,1.3,5.2);tube('Skyline',roof,(x,7,5.2),(x,7,7.6-i*.6),.63,.025,7);arch('Skyline',trim,x,6.22,2.0,.50,1.7,.08)
# Stone memorial obelisks in existing blocked cells (positions <= .4m from center).
_layout=json.loads((out.parent/"base/Source/woodland_dense.json").read_text());assert all(not _layout["tiles"][z*_layout["width"]+x] for x,z in [(7,24),(21,24),(9,24),(25,24),(5,18),(27,18)])
for idx,(x,z) in enumerate([(7,24),(21,24),(9,24),(25,24),(5,18),(27,18)]):
 g='Memorial_obelisks';y=-z
 box(g,stone[0],x,y,.11,.76,.78,.22);box(g,trim,x,y,.29,.58,.60,.13);tube(g,stone[2],(x,y,.35),(x,y,1.57),.35,.22,4);tube(g,roof,(x,y,1.57),(x,y,2.05),.22,.008,4);ring(g,gold,x,y-.25,1.15,.11,.022,16);path(g,glass,[(x,y-.27,.94),(x,y-.27,1.34)],.025)
# Ornamental boundary trees, low foliage and moss kept within blocked cells; no hard ground decorations on open roads.
layout=json.loads((out.parent/'base/Source/woodland_dense.json').read_text());W=layout['width'];H=layout['height'];roads=set(layout['roads']);tiles=layout['tiles'];cells=[]
for z in range(1,H-1):
 for x in range(1,W-1):
  if tiles[z*W+x]:continue
  if 15<=x<=17 and 11<=z<=12:continue
  cells.append((x,z))
  for k in range(12):
   px=x+rng.uniform(-.43,.43);py=-z+rng.uniform(-.43,.43);h=rng.uniform(.11,.34);a=rng.uniform(0,2*pi);w=rng.uniform(.022,.055);dx=cos(a)*w;dy=sin(a)*w
   solid('Grave_grass',rng.choice(grass),[(px-dx,py-dy,0),(px+dx,py+dy,0),(px+dx*.9,py+dy*.9,h*.52),(px+rng.uniform(-.08,.08),py+rng.uniform(-.08,.08),h)],[(0,1,2,3),(3,2,1,0)])
  for k in range(3):
   px=x+rng.uniform(-.34,.34);py=-z+rng.uniform(-.34,.34);box('Moss_patches',moss,px,py,.015,.13,.12,.027,rng.random()*pi)
# Hero sentinel sculpture, outside north edge; carved faceted hood, wing ribs and plinth.
g='Sentinel';x=24.2;y=1.8
for z,s in [(.22,2.8),(.60,2.3),(.84,1.86)]:box(g,stone[0],x,y,z,s,s*.72,.36)
tube(g,cloth,(x,y,1.0),(x,y,3.8),.93,.44,10);tube(g,cloth,(x,y,3.4),(x,y,4.45),.50,.63,10);tube(g,cloth,(x,y,4.45),(x,y,5.13),.63,.07,10)
# face medallion and hollow eye sockets
prism(g,bone,[(x-.29,4.50),(x+.29,4.50),(x+.32,4.15),(x+.18,3.94),(x-.18,3.94),(x-.32,4.15)],y-.55,.24)
for s in [-1,1]:box(g,dark,x+s*.135,y-.69,4.30,.15,.045,.12)
box(g,dark,x,y-.70,4.06,.09,.04,.12)
for s in [-1,1]:
 path(g,trim,[(x+s*.33,y-.43,3.55),(x+s*.52,y-.55,3.05),(x+s*.18,y-.68,2.80)],.13)
 # stylized layered stone feathers with swept-back silhouette
 for i in range(8):
  xx=x+s*(.40+i*.22);zz=4.05+i*.12;end=(x+s*(1.05+i*.18),y+.28,1.5+i*.28)
  tube(g,stone[(i+1)%4],(xx,y+.24,zz),end,.23,.045,6)
path(g,gold,[(x,y-.78,1.14),(x,y-.78,3.65)],.047);ring(g,glass,x,y-.78,3.77,.16,.03,20)
# Add sculptural path framing branches at exterior edges; no hero asset on the walkable grid.
for side in [-1,1]:
 x=16+side*17;y=-20;g='Gnarled_canopy';a=(x,y,0);b=(x-side*.65,y,4.0);c=(x-side*2.0,y+.2,7.1);tube(g,wood,a,b,.83,.48,11);tube(g,wood,b,c,.48,.24,10)
 for j in range(4):
  e=(x-side*(3.8+j*.85),y+rng.uniform(-2,2),7.5+j*.18);tube(g,wood,c,e,.18,.047,8)
  for s in [-1,1]:tube(g,wood,e,(e[0]-side*rng.uniform(1,2),e[1]+s*1.2,e[2]+.5),.045,.008,6)
# Mesh generation: grouped by module and material; UV coordinates and normals are valid.
for (g,m),(verts,faces) in batches.items():
 mesh=bpy.data.meshes.new('R79_'+g+'_'+m);mesh.from_pydata(verts,[],faces);mesh.update();bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free();mesh.materials.append(bpy.data.materials[m]);o=bpy.data.objects.new(mesh.name,mesh);geo.objects.link(o);groups.setdefault(g,[]).append(o)
 uv=mesh.uv_layers.new(name='UVMap')
 for p in mesh.polygons:
  axis=max(range(3),key=lambda i:abs(p.normal[i]));axes=[i for i in range(3) if i!=axis]
  for li in p.loop_indices:
   co=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(co[axes[0]]*.5,co[axes[1]]*.5)
# Existing grave props are kept but reduce the uniform glowing pinpoints by lowering common emissive intensity.
for m in bpy.data.materials:
 if m.use_nodes:
  p=m.node_tree.nodes.get('Principled BSDF')
  if p and m.name.startswith('graveyard') and p.inputs['Emission Strength'].default_value>0:p.inputs['Emission Strength'].default_value*=.55
# Refine visual hierarchy: brighter local accents and colder silhouettes; less uniform fog veil.
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.17
fog=bpy.data.materials.get('Preview_mist');fog.node_tree.nodes.get('Volume Scatter').inputs['Density'].default_value=.0045
for name,factor in [('Moonlight',.70),('Moon_bounce',.65),('Low_soft_rim',1.35)]:
 if name in bpy.data.lights:bpy.data.lights[name].energy*=factor
lamp('R79_Rose_glow',(16,1.95,6.7),380,(.31,.70,.44),1.5);lamp('R79_Sentinel_rim',(24,-.5,4.8),360,(.65,.78,1),1.6)
for x,z in [(7,24),(21,24),(9,24),(25,24)]:lamp('R79_Memorial_warm',(x,-z-.15,.75),55,(1,.44,.16),.35)
# More readable third-person camera. Preserve character mesh, bones, and original preview controls.
cam=sc.camera;cam.location=(18.1,-26.4,2.95);cam.rotation_euler=(Vector((16,-5,4.1))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=29
# remove only the preview book from render if it is a separate mesh; no exported character geometry modified.
for o in preview.objects:
 if o.type=='MESH' and 'book' in o.name.lower():o.hide_render=True
# Moon appears smaller and nearer central skyline, not a flat white oversized disk.
moon=bpy.data.objects.get('Preview_moon');moon.location=(23,18,17);moon.scale=(.8,.8,.8)
sc.view_settings.exposure=.1;sc.cycles.samples=12;sc.render.resolution_x=1152;sc.render.resolution_y=648;sc.render.resolution_percentage=100;sc.render.threads=4;sc.cycles.use_denoising=True
bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R79.blend'))
# Export static environment; no preview objects, lights, or original source characters included.
bpy.ops.object.select_all(action='DESELECT')
for o in list(geo.objects)+list(props.objects):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'Memorial_Woodland_R79.glb'),use_selection=True,export_apply=True,export_animations=False)
bpy.ops.export_scene.fbx(filepath=str(out/'Memorial_Woodland_R79.fbx'),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,bake_anim=False,path_mode='COPY',embed_textures=True)
# Separate reusable grouped modules; sentinel uses a local ground-centered pivot.
mods=out/'Modules';mods.mkdir(exist_ok=True);stats={}
for g in ['Chapel_tracery','Sentinel','Memorial_obelisks','Gnarled_canopy','Grave_grass','Skyline']:
 objects=groups[g];bpy.ops.object.select_all(action='DESELECT');base=Vector((0,0,0))
 # Whole grouped module retains original positions relative to first module origin; explicit metadata provided.
 if g=='Sentinel':base=Vector((24.2,1.8,0))
 for o in objects:o.location-=base;o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(mods/(g+'.glb')),use_selection=True,export_animations=False)
 tris=sum(len(o.data.loop_triangles) for o in objects for _ in [o.data.calc_loop_triangles()]);stats[g]={'triangles':tris,'mesh_objects':len(objects),'origin_offset_blender':list(base)}
 for o in objects:o.location+=base
(out/'modules.json').write_text(json.dumps(stats,indent=2)+'\n');(out/'layout_note.json').write_text(json.dumps({'baseline':'R78 proposed map; unchanged','decorated_block_cells':cells,'protected_roads':len(roads),'landmarks':len(layout['sites']),'module_note':'Non-sentinel grouped modules retain scene-space layout; not individual prefab placements.'},indent=2)+'\n')
sc.render.filepath=str(out/'R79_Graveyard.png');bpy.ops.render.render(write_still=True)
