"""Create four original reusable game props, front-elevation sketches, and a real Blender contact render. No live map placement."""
import bpy,sys,pathlib,math,json,bmesh,random,html
from mathutils import Vector
from collections import defaultdict
from math import sin,cos,pi
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);assetdir=out/'Props';assetdir.mkdir(exist_ok=True);sc=bpy.context.scene
# Source material identity reused; scene and all existing objects remain untouched on disk.
for o in list(bpy.data.objects):bpy.data.objects.remove(o,do_unlink=True)
# Reuse geometry helper code from the authored R79 source, with no scene construction side effects.
code=(out/'polish_r79.py').read_text();helper=code[code.index('batches=defaultdict'):code.index('# Cathedral silhouette')];exec(helper)
stone=[bpy.data.materials[f'Limestone_{i}'] for i in range(4)];trim=bpy.data.materials['R79_Cool_carved_stone'];iron=bpy.data.materials['Black_iron'];roof=bpy.data.materials['R79_Oxidized_slate'];dark=bpy.data.materials['Deep_recess'];glass=bpy.data.materials['R79_Green_glass'];gold=bpy.data.materials['R79_Aged_bronze'];bone=bpy.data.materials['R79_Weathered_bone_stone'];flame=bpy.data.materials['Candle_flame'];wax=bpy.data.materials['Old_wax'];wood=bpy.data.materials['Dead_timber'];
# Hero gravestone: carved stepped plinth, arched tablet, raised inlaid rune and two original shoulder ornaments.
g='Vesper_headstone';box(g,stone[0],0,0,.11,.85,.72,.22);box(g,trim,0,0,.26,.70,.55,.10);prism(g,stone[2],[(-.30,.31),(.30,.31),(.30,1.07),(.24,1.21),(0,1.48),(-.24,1.21),(-.30,1.07)],0,.26);arch(g,trim,0,-.155,.39,.51,1.02,.035);ring(g,gold,0,-.177,1.03,.145,.022,20);path(g,glass,[(0,-.188,.79),(0,-.188,1.26)],.018);path(g,glass,[(-.18,-.188,1.03),(.18,-.188,1.03)],.015)
for s in [-1,1]:tube(g,trim,(s*.30,0,.35),(s*.30,0,1.05),.07,.07,6);tube(g,roof,(s*.30,0,1.05),(s*.30,0,1.22),.09,.008,6)
# Lantern: large silhouette at game camera distance; copper crown, dark metal frame, visible green glass.
g='Cinder_lantern';box(g,stone[0],0,0,.10,.63,.63,.20);tube(g,iron,(0,0,.20),(0,0,1.8),.075,.035,8);tube(g,gold,(0,0,.24),(0,0,.50),.13,.07,8);path(g,iron,[(0,0,1.75),(.08,0,2.05),(.32,0,2.18),(.48,0,2.08),(.48,0,1.96)],.055);ring(g,gold,.48,0,1.89,.09,.018,12)
for z,r in [(1.37,.20),(1.83,.24)]:tube(g,gold,(.48,0,z),(.48,0,z+.07),r,r*.9,6)
tube(g,glass,(.48,0,1.44),(.48,0,1.82),.15,.19,6);tube(g,roof,(.48,0,1.90),(.48,0,2.10),.25,.04,6)
for i in range(6):a=i*pi/3;path(g,iron,[(.48+.18*cos(a),.18*sin(a),1.42),(.48+.225*cos(a),.225*sin(a),1.85)],.024)
# Open gate: clear opening 1.6m wide. Mesh is decorative; collider authoring separate.
g='Ossuary_gate';
for s in [-1,1]:
 x=s*1.05;box(g,stone[0],x,0,.12,.46,.58,.24);box(g,stone[1],x,0,1.12,.32,.40,1.8);box(g,trim,x,0,2.06,.46,.48,.18);tube(g,roof,(x,0,2.14),(x,0,2.62),.24,.012,6)
arch(g,trim,0,0,.27,1.8,2.78,.095);arch(g,stone[1],0,.10,.25,2.03,3.0,.075);ring(g,gold,0,-.07,2.70,.15,.027,20);path(g,glass,[(0,-.08,2.56),(0,-.08,2.84)],.02)
# Ritual pedestal: stone octagon, bronze collar, faceted crystal inset with distinct readable outline.
g='Relic_pedestal';tube(g,stone[0],(0,0,0),(0,0,.16),.47,.43,8);tube(g,stone[2],(0,0,.16),(0,0,.80),.32,.27,8);tube(g,gold,(0,0,.79),(0,0,.86),.33,.33,8);tube(g,trim,(0,0,.86),(0,0,.99),.38,.40,8);tube(g,dark,(0,0,.99),(0,0,1.04),.28,.24,8);tube(g,glass,(0,0,1.05),(0,0,1.27),.06,.17,6);tube(g,glass,(0,0,1.27),(0,0,1.68),.17,.008,6)
for i in range(4):a=i*pi/2;px=.21*cos(a);py=.21*sin(a);tube(g,gold,(px,py,1.01),(px*1.1,py*1.1,1.19),.035,.012,6)
# Form independent mesh groups. UVs, material groups and local pivot at ground plane.
props={};stats={}
for (g,m),(verts,faces) in batches.items():
 mesh=bpy.data.meshes.new(g+'_'+m);mesh.from_pydata(verts,[],faces);mesh.update();bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free();mesh.materials.append(bpy.data.materials[m]);obj=bpy.data.objects.new(mesh.name,mesh);sc.collection.objects.link(obj);props.setdefault(g,[]).append(obj)
 uv=mesh.uv_layers.new(name='UVMap')
 for p in mesh.polygons:
  ax=max(range(3),key=lambda i:abs(p.normal[i]));axes=[i for i in range(3) if i!=ax]
  for li in p.loop_indices:
   v=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(v[axes[0]]*.8,v[axes[1]]*.8)
for g,objects in props.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True);o.data.calc_loop_triangles()
 stats[g]={'triangles':sum(len(o.data.loop_triangles) for o in objects),'meshes':len(objects),'pivot':'ground origin','placement':'standalone candidate; not placed in live world'}
 bpy.ops.export_scene.gltf(filepath=str(assetdir/(g+'.glb')),use_selection=True,export_animations=False)
 bpy.ops.export_scene.fbx(filepath=str(assetdir/(g+'.fbx')),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,bake_anim=False,path_mode='COPY',embed_textures=True)
# Technical front-elevation sketches derived from actual mesh edges, using orthographic projection. No invented visual detail.
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="760" viewBox="0 0 1200 760">','<rect width="1200" height="760" fill="#e9e5d9"/>','<text x="46" y="52" font-family="sans-serif" font-size="28" fill="#24352f">SKELL ONLINE — MEMORIAL WOODLAND</text>','<text x="46" y="81" font-family="sans-serif" font-size="14" fill="#50675a">R79 • actual mesh front elevations • relative scale per panel • concept-stage props</text>']
for i,(g,objects) in enumerate(props.items()):
 vs=[v.co.copy() for o in objects for v in o.data.vertices];minx=min(v.x for v in vs);maxx=max(v.x for v in vs);maxz=max(v.z for v in vs);scale=min(216/(maxx-minx),410/maxz);x0=45+i*285;y0=600;center=(minx+maxx)/2;xp=x0+125
 svg.append(f'<rect x="{x0}" y="113" width="260" height="540" rx="6" fill="#f5f2e8" stroke="#b8beb0"/><path d="M{x0+14} {y0}H{x0+246}" stroke="#8b9587" stroke-dasharray="4 4"/>')
 # Draw polygon surfaces in back-to-front order, keeping the actual vertex outlines.
 faces=[]
 for o in objects:
  for p in o.data.polygons:
   v=[o.data.vertices[j].co for j in p.vertices];normal=p.normal
   if normal.y>.1:continue
   faces.append((sum(a.y for a in v)/len(v),v,normal.z))
 for _,v,nz in sorted(faces,key=lambda x:-x[0]):
  coords=' '.join(f'{xp+(a.x-center)*scale:.1f},{y0-a.z*scale:.1f}' for a in v);shade=int(215+max(-1,min(1,nz))*12);svg.append(f'<polygon points="{coords}" fill="rgb({shade},{shade+2},{shade-7})" stroke="#43524a" stroke-width="0.65" stroke-linejoin="round"/>')
 svg.append(f'<text x="{x0+12}" y="140" font-family="sans-serif" font-size="15" font-weight="bold" fill="#24352f">{html.escape(g.replace("_"," "))}</text><text x="{x0+12}" y="630" font-family="sans-serif" font-size="13" fill="#50675a">{maxz:.2f} m tall · {stats[g]["triangles"]:,} tris</text>')
svg.append('<text x="46" y="704" font-family="sans-serif" font-size="14" fill="#50675a">Editable 3D assets accompany this drawing. Elevations are documentation, not gameplay screenshots.</text></svg>');(out/'R79_Prop_Design_Sketches.svg').write_text('\n'.join(svg));(out/'props.json').write_text(json.dumps(stats,indent=2)+'\n')
# Actual contact render using separated ground-centered assets.
for i,(g,objects) in enumerate(props.items()):
 for o in objects:o.location.x=(i-1.5)*2.8
bpy.ops.mesh.primitive_plane_add(size=200);floor=bpy.context.object;floor.name='Contact_floor';floor.data.materials.append(stone[0]);
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.15,.20,.24,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=.5
for name,loc,energy,col,size in [('Key',(-3,-7,9),1600,(.75,.85,1),6),('Fill',(5,-4,5),950,(1,.71,.43),5),('Rim',(0,5,7),1600,(.5,.76,1),4)]:
 d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.color=col;d.size=size;o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
d=bpy.data.cameras.new('Contact');o=bpy.data.objects.new('Contact',d);sc.collection.objects.link(o);o.location=(0,-14,6);o.rotation_euler=(Vector((0,0,1.3))-o.location).to_track_quat('-Z','Y').to_euler();d.type='ORTHO';d.ortho_scale=12.4;sc.camera=o
sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.use_denoising=True;sc.render.resolution_x=1280;sc.render.resolution_y=540;sc.render.resolution_percentage=100;sc.render.threads=3;sc.view_settings.exposure=.6;bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'R79_Prop_Workshop.blend'));sc.render.filepath=str(out/'R79_Props_Render.png');bpy.ops.render.render(write_still=True)
