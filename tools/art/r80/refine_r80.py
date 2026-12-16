"""R80: additive scene candidate; preserves source R79 and its collision proposal."""
import bpy,math,random,sys,pathlib,json,bmesh
from mathutils import Vector
from collections import defaultdict,Counter
from math import sin,cos,pi
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);sc=bpy.context.scene;rng=random.Random(80219)
geo=bpy.data.collections['01_Static_environment'];props=bpy.data.collections['02_Original_R71_props'];preview=bpy.data.collections['03_Preview_only'];lights=bpy.data.collections['04_Lighting_and_camera']
def mat(name,col,rough=.8,metal=0,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*col,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emit;return m
stone=[bpy.data.materials[f'Limestone_{i}'] for i in range(4)];iron=bpy.data.materials['Black_iron'];dark=bpy.data.materials['Deep_recess'];wood=bpy.data.materials['Dead_timber'];wax=bpy.data.materials['Old_wax'];flame=bpy.data.materials['Candle_flame']
trim=bpy.data.materials['R79_Cool_carved_stone'];roof=bpy.data.materials['R79_Oxidized_slate'];glass=bpy.data.materials['R79_Green_glass'];gold=bpy.data.materials['R79_Aged_bronze']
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
layout=json.loads((out.parent/'base/woodland_dense.json').read_text());W=layout['width'];tiles=layout['tiles'];changes=[]
for i,o in enumerate(sorted([o for o in props.objects if o.name.startswith('graveyard_headstone')],key=lambda o:o.name)):
 x,z=round(o.location.x),round(-o.location.y);assert not tiles[z*W+x];angle=rng.uniform(-.22,.22);dx=rng.uniform(-.035,.035);dy=rng.uniform(-.035,.035)
 if i%7==2 or i%11==5:
  bpy.data.objects.remove(o,do_unlink=True);g='Recumbent_memorials';box(g,stone[i%4],x+dx,-z+dy,.10,.70,.65,.20,angle);box(g,stone[(i+1)%4],x+dx,-z+dy,.26,.55,.48,.15,angle);box(g,trim,x+dx,-z+dy,.36,.62,.50,.08,angle);kind='recumbent'
 else:
  kind='worn' if i%5==0 else 'upright';o.location.x+=dx;o.location.y+=dy;o.rotation_euler.z+=angle;o.scale.x*=rng.uniform(.80,1.0);o.scale.y*=rng.uniform(.80,1.0);o.scale.z*=rng.uniform(.60,1.24)*(.74 if kind=='worn' else 1)
 changes.append({'cell':[x,z],'kind':kind})
for m in bpy.data.materials:
 if m.name.startswith('env_green_em') and m.use_nodes:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value*=.38
# Side chapel depth, roof gables, stone buttresses and arcades entirely beyond map.
g='Cathedral_depth'
for side in [-1,1]:
 x=16+side*8.6;box(g,stone[0],x,4.9,1.7,3.25,5.4,3.4);box(g,stone[2],x,4.9,3.48,3.52,5.62,.20);prism(g,roof,[(x-1.82,3.60),(x,5.45),(x+1.82,3.60)],4.9,5.85)
 for off in [-.89,0,.89]:
  wx=x+off;box(g,dark,wx,2.15,2,.42,.09,1.55);arch(g,trim,wx,2.08,1.17,.65,2.05,.055);path(g,glass,[(wx,2.05,1.46),(wx,2.05,2.84)],.038)
 for i in range(3):
  yy=3.25+i*1.62;xx=x+side*1.68;box(g,stone[1],xx,yy,2.12,.45,.64,4.24);box(g,trim,xx,yy,4.28,.63,.84,.22);tube(g,roof,(xx,yy,4.36),(xx,yy,5.7),.29,.018,5);path(g,stone[3],[(xx,yy,3.6),(xx-side*.75,yy,4.7),(16+side*5.8,yy,6.0)],.20)
  xx=x+.95*(i-1);yy=1.12;tube(g,stone[2],(xx-.47,yy,.12),(xx-.47,yy,2.08),.14,.14,10);arch(g,trim,xx,yy,.10,.94,2.70,.095)
 box(g,stone[1],x,1.12,2.87,3.14,.48,.34);tube(g,roof,(x,7.5,4.7),(x,7.5,8.4),.78,.03,8)
prism(g,roof,[(11.9,7.1),(16,11.5),(20.1,7.1)],5.1,4.8)
# Varied fern silhouettes on blocked cells, perimeter branches and roots.
fern=mat('R80_Ancient_fern',(.042,.12,.072),.92);leaf=mat('R80_Faded_ivy',(.10,.17,.072),.92)
for i,(x,z) in enumerate(sorted({tuple(c) for c in json.loads((out.parent/'base/layout_note.json').read_text())['decorated_block_cells']})):
 if i%3==0:continue
 for k in range(rng.randint(4,7)):
  a=rng.uniform(0,2*pi);L=rng.uniform(.12,.25);h=rng.uniform(.22,.39);u=Vector((cos(a),sin(a),0));v=Vector((-sin(a),cos(a),0));start=Vector((x,-z,.025));pts=[start+u*(L*t)+Vector((0,0,h*sin(t*pi*.72))) for t in [0,.25,.5,.75,1]];path('Understory',fern,pts,.006)
  for j in range(1,4):
   p=pts[j];w=.05*(1-j*.15)
   for side in [-1,1]:
    tip=p+v*w*side+u*.035+Vector((0,0,.022));solid('Understory',rng.choice([fern,leaf]),[tuple(p-u*.022),tuple(p+u*.033),tuple(tip)],[(0,1,2),(2,1,0)])
for side in [-1,1]:
 for i in range(4):
  x=16+side*18.2;y=-5-i*6.3;h=rng.uniform(5,8);g='Ancient_trees';a=(x,y,0);b=(x-side*.58,y+.20,h*.60);c=(x-side*1.1,y-.4,h);tube(g,wood,a,b,.45,.22,11);tube(g,wood,b,c,.22,.025,9)
  for k in range(5):
   ang=rng.uniform(-pi,pi);base=(b[0],b[1],h*(.42+.055*k));end=(b[0]+cos(ang)*rng.uniform(1.2,2.8),b[1]+sin(ang)*rng.uniform(1.3,2.8),h*(.7+.09*k));mid=tuple((Vector(base)+Vector(end))*.5+Vector((.18,.2,.2)));tube(g,wood,base,mid,.12,.075);tube(g,wood,mid,end,.075,.025)
   for t in [-1,1]:tube(g,wood,end,(end[0]+t*.9,end[1]+rng.uniform(-.6,.6),end[2]+.75),.025,.004,6)
  for k in range(5):
   ang=k*2*pi/5;tube(g,wood,(x,y,.32),(x+cos(ang)*.62,y+sin(ang)*.62,.035),.21,.04,8)
for (g,m),(verts,faces) in batches.items():
 mesh=bpy.data.meshes.new('R80_'+g+'_'+m);mesh.from_pydata(verts,[],faces);mesh.update();bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free();mesh.materials.append(bpy.data.materials[m]);o=bpy.data.objects.new(mesh.name,mesh);geo.objects.link(o)
 uv=mesh.uv_layers.new(name='UVMap')
 for p in mesh.polygons:
  axis=max(range(3),key=lambda i:abs(p.normal[i]));axes=[i for i in range(3) if i!=axis]
  for li in p.loop_indices:
   co=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(co[axes[0]]*.5,co[axes[1]]*.5)
# Separate rigged cloth accessory; original model and skeleton untouched.
rig=bpy.data.objects['returned-ash_Skeleton'];hero=bpy.data.objects['returned-ash'];cloth=mat('R80_Verdigris_mantle',(.035,.075,.067),.91);edge=mat('R80_Mantle_seam',(.23,.18,.095),.68,.15);verts=[];faces=[];rows=17;cols=21
for j in range(rows):
 t=j/(rows-1)
 for i in range(cols):
  u=2*i/(cols-1)-1;verts.append(((.28+.22*t)*u,-.295-.10*t+.09*u*u+.026*cos(u*pi*5)*sin(pi*t),1.40-1.06*t+.08*u*u*t+.025*cos(u*pi*3)*t*t))
for j in range(rows-1):
 for i in range(cols-1):
  k=j*cols+i;faces.append((k,k+1,k+cols+1,k+cols))
mesh=bpy.data.meshes.new('R80_Mourning_mantle');mesh.from_pydata(verts,[],faces);mesh.update();mesh.materials.append(cloth);mesh.materials.append(edge);cape=bpy.data.objects.new(mesh.name,mesh);preview.objects.link(cape);cape.matrix_world=hero.matrix_world.copy()
for p in mesh.polygons:
 j,i=divmod(p.index,cols-1);p.material_index=1 if i in (0,cols-2) or j in (0,rows-2) else 0;p.use_smooth=True
uv=mesh.uv_layers.new(name='UVMap')
for p in mesh.polygons:
 for li in p.loop_indices:
  j,i=divmod(mesh.loops[li].vertex_index,cols);uv.data[li].uv=(i/(cols-1),1-j/(rows-1))
for name in ['Chest','Spine','Pelvis','L_Thigh','R_Thigh']:cape.vertex_groups.new(name=name)
for j in range(rows):
 t=j/(rows-1)
 for i in range(cols):
  u=2*i/(cols-1)-1;idx=j*cols+i
  if t<.35:weights={'Chest':1-t/.35,'Spine':t/.35}
  elif t<.65:weights={'Spine':1-(t-.35)/.3,'Pelvis':(t-.35)/.3}
  else:q=(t-.65)/.35*.5;weights={'Pelvis':1-q,'L_Thigh':q*(1-u)/2,'R_Thigh':q*(1+u)/2}
  for k,w in weights.items():
   if w>1e-7:cape.vertex_groups[k].add([idx],w,'REPLACE')
mod=cape.modifiers.new('Existing_skeleton','ARMATURE');mod.object=rig
sol=cape.modifiers.new('Cloth_thickness','SOLIDIFY');sol.thickness=.008;sol.offset=0
lamp('R80_Amber_walk',(12,-24.2,1.15),95,(1,.51,.24),.8);lamp('R80_Cloister_rim',(23,1,5.3),400,(.33,.54,.76),2.2);lamp('R80_Left_chapel_rim',(8,0,4.8),330,(.45,.62,.90),2.1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.22;bpy.data.materials['Preview_mist'].node_tree.nodes.get('Volume Scatter').inputs['Density'].default_value=.0036
cam=sc.camera;cam.location=(18.2,-28,2.48);cam.rotation_euler=(Vector((16.1,-5,4.5))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=27.5
sc.render.resolution_x=1280;sc.render.resolution_y=720;sc.render.resolution_percentage=100;sc.cycles.samples=12;sc.cycles.use_denoising=True;sc.render.threads=4;sc.view_settings.exposure=.42
bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R80.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in list(geo.objects)+list(props.objects):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'Memorial_Woodland_R80.glb'),use_selection=True,export_apply=True,export_animations=False)
bpy.ops.export_scene.fbx(filepath=str(out/'Memorial_Woodland_R80.fbx'),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,bake_anim=False,path_mode='COPY',embed_textures=True)
(out/'grave_variations.json').write_text(json.dumps({'seed':80219,'map':'R79 proposed unchanged','changed':changes,'counts':dict(Counter(c['kind'] for c in changes))},indent=2)+'\n')
sc.render.filepath=str(out/'R80_Graveyard.png');bpy.ops.render.render(write_still=True)
