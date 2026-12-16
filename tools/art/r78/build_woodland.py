"""R78 editable Memorial Woodland scene from the authoritative collision grid."""
import bpy,sys,json,math,random,hashlib,pathlib,bmesh
from mathutils import Vector,Matrix
from collections import defaultdict
from math import sin,cos,pi
source,layout,out=map(pathlib.Path,sys.argv[sys.argv.index('--')+1:]);out.mkdir(exist_ok=True,parents=True)
M=json.loads(layout.read_text());W,H=M['width'],M['height'];tiles=M['tiles'];roads=set(M['roads']);rng=random.Random(7815)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.unit_settings.system='METRIC';sc.render.fps=30

def collection(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
geo=collection('01_Static_environment');props=collection('02_Original_R71_props');preview=collection('03_Preview_only');lighting=collection('04_Lighting_and_camera')
def move(o,c):
 for x in list(o.users_collection):x.objects.unlink(o)
 c.objects.link(o)
def mat(name,color,rough=.8,metal=0,noise=0,glow=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;n=m.node_tree.nodes;p=n.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if glow:p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=glow
 if noise:
  # Periodic, reusable 256px PBR maps. Portable UVs rather than engine-only procedural nodes.
  import numpy as np
  sz=256;rr=np.random.default_rng(int.from_bytes(hashlib.sha256(name.encode()).digest()[:4],'little'));yy,xx=np.mgrid[:sz,:sz]/sz
  height=np.zeros((sz,sz),dtype=np.float32)
  for f,amp in [(3,.22),(7,.16),(15,.10),(31,.055),(53,.028)]:
   for j in range(6):
    a=int(rr.integers(-f,f+1));b=int(rr.integers(-f,f+1));height+=amp/3*np.sin(2*pi*(a*xx+b*yy)+rr.uniform(0,2*pi))
  height+=rr.normal(0,.012,height.shape);height=np.clip(.5+height,0,1);factor=.55+.85*height
  rgb=np.clip(factor[:,:,None]*np.array(color)[None,None,:],0,1);rgb=np.where(rgb<=.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
  dx=(np.roll(height,-1,1)-np.roll(height,1,1))*noise*24;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*noise*24;normal=np.stack((-dx,-dy,np.ones_like(dx)),axis=-1);normal/=np.linalg.norm(normal,axis=-1,keepdims=True);normal=normal*.5+.5
  def texture(label,values,space):
   img=bpy.data.images.new(name+'_'+label,width=sz,height=sz,alpha=True);img.colorspace_settings.name=space;rgba=np.concatenate([values,np.ones((sz,sz,1))],axis=-1).astype(np.float32);img.pixels.foreach_set(rgba.ravel());img.pack();node=n.new('ShaderNodeTexImage');node.image=img;node.interpolation='Linear';node.extension='REPEAT';return node
  tc=n.new('ShaderNodeTexCoord');albedo=texture('albedo',rgb,'sRGB');nm=texture('normal',normal,'Non-Color');normal_node=n.new('ShaderNodeNormalMap');normal_node.inputs['Strength'].default_value=.72;l=m.node_tree.links;l.new(tc.outputs['UV'],albedo.inputs['Vector']);l.new(tc.outputs['UV'],nm.inputs['Vector']);l.new(albedo.outputs['Color'],p.inputs['Base Color']);l.new(nm.outputs['Color'],normal_node.inputs['Color']);l.new(normal_node.outputs['Normal'],p.inputs['Normal'])
 return m
stone=[mat(f'Limestone_{i}',(v,v*1.04,v*1.08),.83,noise=.075) for i,v in enumerate([.085,.115,.145,.18])];mortar=mat('Dark_joints',(.029,.033,.035),.94,noise=.04);earth=mat('Woodland_earth',(.035,.052,.039),.98,noise=.10);wet=[mat(f'Rain_dark_setts_{i}',(v,v*1.08,v*1.13),.28,noise=.025) for i,v in enumerate([.055,.075,.095,.13])];iron=mat('Black_iron',(.043,.048,.052),.45,.8);void=mat('Deep_recess',(.008,.011,.012));wax=mat('Old_wax',(.42,.34,.24),.7);wood=mat('Dead_timber',(.046,.033,.025),.94,noise=.08);flame=mat('Candle_flame',(.95,.46,.12),glow=8);green=mat('Ritual_glass',(.12,.42,.21),glow=1.8)
batches=defaultdict(lambda:[[],[]]);colliders=[];records=[]
def solid(group,material,verts,faces):
 v,f=batches[(group,material.name)];base=len(v);v.extend(verts);f.extend(tuple(base+i for i in p) for p in faces)
def box(g,m,x,y,z,sx,sy,sz,angle=0):
 verts=[]
 for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]:
  dx=a*sx/2;dy=b*sy/2;verts.append((x+dx*cos(angle)-dy*sin(angle),y+dx*sin(angle)+dy*cos(angle),z+c*sz/2))
 solid(g,m,verts,[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)])
def prism(g,m,poly,y,depth):
 n=len(poly);solid(g,m,[(x,y-depth/2,z) for x,z in poly]+[(x,y+depth/2,z) for x,z in poly],[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def taper(g,m,a,b,r1,r2,sides=7):
 a,b=Vector(a),Vector(b);d=b-a
 if d.length<1e-5:return
 d.normalize();u=d.cross(Vector((0,0,1)))
 if u.length<.01:u=d.cross(Vector((0,1,0)))
 u.normalize();v=d.cross(u);verts=[tuple(p+(u*cos(i*2*pi/sides)+v*sin(i*2*pi/sides))*r) for p,r in [(a,r1),(b,r2)] for i in range(sides)];solid(g,m,verts,[tuple(reversed(range(sides))),tuple(range(sides,2*sides))]+[(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)])
def cylinder(g,m,x,y,z,r,h,sides=10):taper(g,m,(x,y,z),(x,y,z+h),r,r,sides)
def profile(cx,z0,w,h):
 r=w*.75;half=w*.5;off=r-half;rise=math.sqrt(r*r-off*off);spring=z0+h-rise;theta=math.acos(off/r);pts=[(cx-half,z0),(cx-half,spring)]
 for i in range(1,13):
  a=pi-theta*i/12;pts.append((cx+off+r*cos(a),spring+r*sin(a)))
 for i in range(11,-1,-1):
  a=theta*i/12;pts.append((cx-off+r*cos(a),spring+r*sin(a)))
 pts.append((cx+half,z0));return pts
def arch(g,cx,y,z0,w,h,t,depth,fill=True):
 inner=profile(cx,z0,w,h);outer=profile(cx,z0-t,w+2*t,h+2*t)
 if fill:prism(g,void,inner,y+.10,.08)
 for i in range(len(inner)-1):prism(g,stone[(i+1)%4],[inner[i],inner[i+1],outer[i+1],outer[i]],y,depth)
def lamp(name,loc,power,col,radius=.35):
 d=bpy.data.lights.new(name,'POINT');d.energy=power;d.color=col;d.shadow_soft_size=radius;o=bpy.data.objects.new(name,d);lighting.objects.link(o);o.location=loc
box('Terrain',earth,(W-1)/2,-(H-1)/2,-.21,W,H,.36)
shoulders=set(roads)
for k in roads:
 x,z=k%W,k//W
 for xx in [x-1,x+1]:
  if 0<=xx<W and tiles[z*W+xx]:shoulders.add(z*W+xx)
for k in sorted(shoulders):
 x,z=k%W,k//W
 for row in range(3):
  for j in range(3):box('Road_setts',rng.choice(wet),x+(j-1)*.32,-z+(row-1)*.32,-.018,.304,.304,.05,rng.uniform(-.025,.025))
cache={}
def instance(name,x,z,scale=1,rot=0):
 if name not in cache:
  before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(source/'models'/f'{name}.glb'));loaded=[o for o in bpy.data.objects if o not in before];bpy.context.view_layer.update();cache[name]=[(o.data,o.matrix_world.copy()) for o in loaded if o.type=='MESH']
  for o in loaded:bpy.data.objects.remove(o,do_unlink=True)
 transform=Matrix.Translation((x,-z,0))@Matrix.Rotation(rot,4,'Z')@Matrix.Scale(scale,4)
 for i,(mesh,matrix) in enumerate(cache[name]):
  o=bpy.data.objects.new(f'{name}_{len(records):03d}_{i}',mesh.copy());props.objects.link(o);o.matrix_world=transform@matrix
 records.append(dict(asset=name,x=x,z=z,scale=scale,rotation=rot))
candidate={tuple(v) for v in M.get('candidate_blocks',[])}
for z in range(1,H-1):
 for x in range(1,W-1):
  if tiles[z*W+x] or (15<=x<=17 and 11<=z<=12):continue
  if (x,z) in candidate or (x+z)%3==0:
   # Varied original grave meshes, restrained moss-dark stone crosses, and plinths.
   if (x+z)%4==0:
    box('Grave_crosses',stone[1],x,-z,.67,.16,.18,1.34);box('Grave_crosses',stone[1],x,-z,1.00,.65,.20,.16);box('Grave_crosses',stone[2],x,-z,.10,.52,.60,.20)
   else:instance('graveyard_headstone',x,z,.72,rng.uniform(-.20,.20))
   box('Grave_plinth',stone[1],x,-z,.075,.76,.86,.15)
  else:box('Dead_stumps',wood,x,-z,.36,.34,.35,.72,.3)
  colliders.append([x,z])
instance('graveyard_mausoleum',16,11.5,.41,0)
for x,z in [(15,11),(16,11),(17,11),(15,12),(16,12),(17,12)]:colliders.append([x,z])
# New chapel skyline sits beyond the north boundary and never changes server collision.
cx=16;y=4.0;g='Chapel';base=.9
box(g,mortar,cx,y-.6,-.05,14,4,.5)
for i in range(6):box(g,stone[i%4],cx,y-3.7+i*.48,.13+i*.13,7.8,.55,.26+i*.26)
for s in [-1,1]:
 xx=cx+s*3.65
 for r in range(19):
  for j in range(5):box(g,stone[(r+j)%4],xx+(j-2)*.65+(r%2)*.11,y,base+r*.42,.63,1.0,.40)
 for k in range(3):
  bx=cx+s*(2.25+k*1.35);box(g,stone[1],bx,y-.62,base+3,.32,.45,6);box(g,stone[2],bx,y-.66,base+6.15,.53,.57,.35)
 tx=cx+s*5.6
 for r in range(23):box(g,stone[r%4],tx,y+.2,base+r*.42,1.75,1.9,.405)
 for j in range(4):box(g,stone[j%4],tx,y+.2,base+9.7+j*.23,2.0-j*.20,2.1-j*.20,.22)
 taper(g,stone[0],(tx,y+.2,base+10.6),(tx,y+.2,base+14),.91,.04,8);cylinder(g,iron,tx,y+.2,base+13.9,.045,.65,6)
 for h in [2.5,5.5,8.0]:arch(g,tx,y-1.0,base+h,.64,1.6,.12,.18)
 for bx in [cx+s*6.6,cx+s*2.5]:
  for h in range(8):box(g,stone[(h+1)%4],bx,y-.9,base+h*.54,.70-.05*h,1.0-.055*h,.52)
arch(g,cx,y-.7,base,3.3,5.8,.36,.72)
for i in range(9):box(g,stone[i%4],cx,y,base+6+i*.40,4.8-i*.43,.95,.39)
arch(g,cx,y-.58,base+6.1,1.2,2.3,.17,.2)
for dx in [-.75,0,.75]:box(g,iron,cx+dx,y-.82,base+2.1,.06,.06,3.8)
box(g,green,cx,y-.87,base+2.6,.055,.06,1.18);box(g,green,cx,y-.87,base+2.92,.58,.06,.048)
# Boundary stone and ironwork. Gate remains open at the passage.
for x in range(1,W-1,2):
 for z in [0,H-1]:
  if z==H-1 and 14<=x<=18:continue
  box('Perimeter',stone[0],x,-z,.28,1.88,.28,.55);box('Perimeter',stone[2],x,-z,.65,.34,.38,.27)
  for j in range(4):
   xx=x-.75+j*.5;cylinder('Railings',iron,xx,-z,.56,.025,1.0,6);taper('Railings',iron,(xx,-z,1.56),(xx,-z,1.78),.075,.001,5)
  box('Railings',iron,x,-z,1.12,1.95,.06,.06)
def tree(x,z,h,seed):
 r=random.Random(seed);origin=Vector((x,-z,0));p=origin;points=[p.copy()]
 for i in range(5):
  q=p+Vector((r.uniform(-.38,.38),r.uniform(-.35,.35),h/5));taper('Silhouette_trees',wood,p,q,.32*(1-i/6),.32*(1-(i+1)/6),8);p=q;points.append(p.copy())
 def branch(a,v,length,radius,depth):
  b=a+v.normalized()*length;taper('Silhouette_trees',wood,a,b,radius,radius*.53,6)
  if depth:
   for s in [-1,1]:branch(b,Vector((v.x+s*r.uniform(.25,.8),v.y+r.uniform(-.45,.45),max(.18,v.z+r.uniform(-.15,.4)))),length*r.uniform(.50,.72),radius*.53,depth-1)
 for i in range(1,5):
  for s in [-1,1]:branch(points[i],Vector((s*r.uniform(.7,1.4),r.uniform(-.65,.65),r.uniform(.3,.95))),h*r.uniform(.23,.33),.12*(1-i/7),2)
for i,(x,z) in enumerate([(0,-1),(5,-2),(10,-2),(23,-2),(29,-1),(33,4),(-1,8),(33,12),(-1,17),(33,22),(0,29),(31,29),(3,28),(29,28),(2,28),(30,28),(2,0),(30,0)]):tree(x,z,rng.uniform(5,8),7815+i)
for i,(x,z) in enumerate([(15.35,12.2),(16.65,12.2),(13.3,-1.5),(18.7,-1.5),(5,24),(27,16)]+[(x,z) for i,(x,z) in enumerate(sorted(candidate)) if z>=17 and 9<=x<=23 and i%3==0]):
 for j in range(4):
  dx=(j-1.5)*.12;h=rng.uniform(.12,.28);yy=-z+rng.uniform(-.05,.05);cylinder('Candles',wax,x+dx,yy,0,.045,h,8);taper('Candles',flame,(x+dx,yy,h),(x+dx,yy,h+.08),.035,.001,8)
 lamp('Candle_pool_'+str(i),(x,-z,.55),85,(1,.47,.19),.22)
lamp('Chapel_door_glow',(16,2.5,2.3),180,(.28,.72,.36),.8)
for site in M['sites']:
 x,z=site['x'],site['z']
 for i in range(20):
  a=i*2*pi/20;box('Landmark_markers',green,x+.36*cos(a),-z+.36*sin(a),.014,.085,.026,.008,a+pi/2)
for (g,m),(verts,faces) in batches.items():
 mesh=bpy.data.meshes.new(g+'_'+m);mesh.from_pydata(verts,[],faces);mesh.update();bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free();mesh.materials.append(bpy.data.materials[m]);o=bpy.data.objects.new(mesh.name,mesh);geo.objects.link(o)
 uv=mesh.uv_layers.new(name='UVMap')
 for poly in mesh.polygons:
  axis=max(range(3),key=lambda i:abs(poly.normal[i]));axes=[i for i in range(3) if i!=axis]
  for li in poly.loop_indices:
   co=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(co[axes[0]]*.5,co[axes[1]]*.5)
 if g in ['Chapel','Road_setts','Grave_plinth','Perimeter']:
  b=o.modifiers.new('Weathered_edges','BEVEL');b.width=.018 if g=='Road_setts' else .025;b.segments=1
# Actor is an original reference, not exported as scenery.
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(source/'models/returned-ash.glb'));actors=[o for o in bpy.data.objects if o not in before]
for o in actors:move(o,preview)
for o in actors:
 if o.parent is None:o.location+=Vector((15.1,-21.8,0));o.rotation_euler.z+=0
world=bpy.data.worlds.new('Cold_night');world.use_nodes=True;sc.world=world;world.node_tree.nodes['Background'].inputs[0].default_value=(.024,.033,.048,1);world.node_tree.nodes['Background'].inputs[1].default_value=.27
sun=bpy.data.lights.new('Moonlight','SUN');sun.energy=2.8;sun.color=(.63,.76,1);sun.angle=.10;so=bpy.data.objects.new('Moonlight',sun);lighting.objects.link(so);so.rotation_euler=Vector((-.4,-.7,-.65)).to_track_quat('-Z','Y').to_euler()
volume=bpy.data.materials.new('Preview_mist');volume.use_nodes=True;n=volume.node_tree.nodes;n.clear();outn=n.new('ShaderNodeOutputMaterial');v=n.new('ShaderNodeVolumeScatter');v.inputs['Color'].default_value=(.58,.66,.78,1);v.inputs['Density'].default_value=.007;v.inputs['Anisotropy'].default_value=.18;volume.node_tree.links.new(v.outputs[0],outn.inputs['Volume']);bpy.ops.mesh.primitive_cube_add(size=1,location=(16,-10,2.2));fog=bpy.context.object;fog.name='Preview_mist';fog.scale=(39,38,5.0);fog.data.materials.append(volume);move(fog,preview)
moonmat=mat('Moon',(.68,.78,.94),glow=2.2);bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=2.4,location=(30,18,16));moon=bpy.context.object;moon.name='Preview_moon';moon.data.materials.append(moonmat);move(moon,preview)
def camera(name,loc,target,lens):
 d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);lighting.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=150;return o
sc.camera=camera('Player_eye',(17.8,-25.5,2.1),(16,-5,3.2),26);camera('Map_overview',(16,-14,37),(16,-14,0),32)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24;sc.cycles.use_denoising=True;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.render.resolution_x=1280;sc.render.resolution_y=720;sc.render.resolution_percentage=100;sc.view_settings.view_transform='AgX';sc.view_settings.exposure=.25
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R78.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in list(geo.objects)+list(props.objects):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'Memorial_Woodland_R78.glb'),use_selection=True,export_apply=True,export_animations=False)
bpy.ops.export_scene.fbx(filepath=str(out/'Memorial_Woodland_R78.fbx'),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,bake_anim=False,path_mode='COPY',embed_textures=True)
assert all(not tiles[z*W+x] for x,z in colliders);assert all(tiles[k] for k in roads)
report={'source_layout_sha256':hashlib.sha256(layout.read_bytes()).hexdigest(),'width':W,'height':H,'roads':sorted(roads),'landmarks':[{k:s[k] for k in ['id','x','z']} for s in M['sites']],'blocked_decor_cells':colliders,'original_prop_instances':records,'static_mesh_objects':len(geo.objects)+len(props.objects),'blender':bpy.app.version_string,'coordinate_mapping':'game(x,z) -> Blender(x,-z,height); Unity import unverified','material_status':'new material maps are packed UV PBR textures; engine import parity unverified','candidate_blocks':M.get('candidate_blocks',[]),'map_status':M.get('status','authoritative'),'source_unchanged':True}
(out/'layout_report.json').write_text(json.dumps(report,indent=2)+'\n');sc.render.filepath=str(out/'R78_Graveyard_Render.png');bpy.ops.render.render(write_still=True)
