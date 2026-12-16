'''R81: Blender scene source pass, original R80 untouched.'''
import bpy, numpy as np, math, sys, pathlib, bmesh
from mathutils import Vector
from collections import defaultdict
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(exist_ok=True,parents=True);assert not (out/'Memorial_Woodland_R81.blend').exists()
sc=bpy.context.scene;geo=bpy.data.collections['01_Static_environment'];props=bpy.data.collections['02_Original_R71_props'];lights=bpy.data.collections['04_Lighting_and_camera'];N=512;rng=np.random.default_rng(8112)
def noise(freq):
 f=np.fft.fftfreq(N)*N;x,y=np.meshgrid(f,f);w=np.exp(-.5*((np.hypot(x,y)-freq)/(freq*.48+1))**2);a=np.fft.ifft2(np.fft.fft2(rng.standard_normal((N,N)))*w).real;return (a-a.mean())/(a.std()+1e-9)
c,m,f,g=[noise(k) for k in (4,18,65,160)];wet=np.clip((c+.5*m+.35)/1.8,0,1);moss=np.clip((c+.45*m-.6)/1.7,0,1);h=.30*m+.19*f+.065*g+.12*c
def img(name,rgb,data=False):
 if rgb.ndim==2:rgb=np.repeat(rgb[:,:,None],3,axis=2)
 a=np.ones((N,N,4),np.float32);a[:,:,:3]=np.clip(rgb,0,1);im=bpy.data.images.new(name,width=N,height=N,alpha=True);im.colorspace_settings.name='Non-Color' if data else 'sRGB';im.pixels.foreach_set(a.ravel());im.pack();return im
def maps(name,base,h,rough):
 x=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))*.5;y=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))*.5;n=np.stack((-x*2.3,-y*2.3,np.ones_like(h)),axis=-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return img(name+'_albedo',base),img(name+'_normal',n*.5+.5,True),img(name+'_roughness',rough,True)
b=(.065+.050*np.clip(.4*m+.35*f+.21*g+.45,0,1))*(1-.55*wet);soil=np.stack((b*1.1,b*.83,b*.60),-1)+moss[:,:,None]*[.008,.024,.007];soil_maps=maps('R81_Wet_earth',soil,h,np.clip(.79-.58*wet+.06*f,.15,.92))
b=(.095+.075*np.clip(.24*c+.5*m+.35*f+.55,0,1))*(1-.32*wet);stone=np.stack((b*.90,b*.96,b*.83),-1)+moss[:,:,None]*[.006,.018,.004];stone_maps=maps('R81_Basalt',stone,h*.55,np.clip(.75-.30*wet+.06*f,.3,.91));road_maps=maps('R81_Rainstone',stone*.84,h*.32,np.clip(.49-.36*wet+.04*f,.09,.64))
def apply(mat,tex,strength):
 nt=mat.node_tree;nt.nodes.clear();p=nt.nodes.new('ShaderNodeBsdfPrincipled');o=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(p.outputs[0],o.inputs['Surface']);uv=nt.nodes.new('ShaderNodeTexCoord')
 for slot,im in [('Base Color',tex[0]),('Roughness',tex[2]),('Normal',tex[1])]:
  n=nt.nodes.new('ShaderNodeTexImage');n.image=im;nt.links.new(uv.outputs['UV'],n.inputs['Vector'])
  if slot=='Normal':
   k=nt.nodes.new('ShaderNodeNormalMap');k.inputs['Strength'].default_value=strength;nt.links.new(n.outputs['Color'],k.inputs['Color']);nt.links.new(k.outputs[0],p.inputs[slot])
  else:nt.links.new(n.outputs['Color'],p.inputs[slot])
apply(bpy.data.materials['Woodland_earth'],soil_maps,.85)
for mat in list(bpy.data.materials):
 if mat.name.startswith('Limestone_') or mat.name in ('R79_Cool_carved_stone','R79_Weathered_bone_stone','R79_Statue_hood','R79_Oxidized_slate'):apply(mat,stone_maps,.62)
 if mat.name.startswith('Rain_dark_setts_'):apply(mat,road_maps,.55)
for o in lights.objects:
 if o.type!='LIGHT':continue
 d=o.data
 if o.name=='Moonlight':d.energy=1.15;d.color=(.34,1,.39);o.rotation_euler=Vector((-.45,.70,-.9)).to_track_quat('-Z','Y').to_euler()
 elif o.name=='Moon_bounce':d.energy=190;d.color=(.21,.60,.30)
 elif o.name=='Low_soft_rim':d.energy=125;d.color=(.48,.78,.53)
 elif 'rim' in o.name:d.energy*=.6;d.color=(.26,.72,.34)
 elif 'Candle' in o.name or 'warm' in o.name or 'amber' in o.name.lower():d.energy*=.88
 elif 'glow' in o.name:d.energy*=.62
nt=sc.world.node_tree;bg=nt.nodes.get('Background');bg.inputs[0].default_value=(.014,.035,.017,1);bg.inputs[1].default_value=.15;output=next(n for n in nt.nodes if n.type=='OUTPUT_WORLD');sky=nt.nodes.new('ShaderNodeBackground');sky.inputs[1].default_value=.8;uv=nt.nodes.new('ShaderNodeTexCoord');n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=6;n.inputs['Detail'].default_value=5;nt.links.new(uv.outputs['Normal'],n.inputs['Vector']);r=nt.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.27;r.color_ramp.elements[0].color=(.001,.003,.0015,1);r.color_ramp.elements[1].position=.76;r.color_ramp.elements[1].color=(.023,.115,.028,1);r.color_ramp.elements.new(.53).color=(.003,.017,.006,1);nt.links.new(n.outputs['Fac'],r.inputs[0]);nt.links.new(r.outputs[0],sky.inputs[0]);lp=nt.nodes.new('ShaderNodeLightPath');mix=nt.nodes.new('ShaderNodeMixShader');nt.links.new(lp.outputs['Is Camera Ray'],mix.inputs[0]);nt.links.new(bg.outputs[0],mix.inputs[1]);nt.links.new(sky.outputs[0],mix.inputs[2]);nt.links.new(mix.outputs[0],output.inputs['Surface'])
moon=bpy.data.objects['Preview_moon'];moon.scale*=1.55;moon.location=(29.5,20,18.7);mat=bpy.data.materials['R79_Lunar_surface'];r=mat.node_tree.nodes.get('Color Ramp');r.color_ramp.elements[0].color=(.018,.13,.012,1);r.color_ramp.elements[-1].color=(.30,1,.14,1);mat.node_tree.nodes.get('Emission').inputs['Strength'].default_value=1.75
mist=bpy.data.objects['Preview_mist'];mist.location.z=.72;mist.scale.z*=.48;nt=bpy.data.materials['Preview_mist'].node_tree;v=nt.nodes.get('Volume Scatter');v.inputs['Color'].default_value=(.22,.57,.26,1);v.inputs['Anisotropy'].default_value=.23;n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=4.3;n.inputs['Detail'].default_value=3;u=nt.nodes.new('ShaderNodeTexCoord');nt.links.new(u.outputs['Generated'],n.inputs['Vector']);r=nt.nodes.new('ShaderNodeMapRange');r.inputs['From Min'].default_value=.24;r.inputs['From Max'].default_value=.82;r.inputs['To Min'].default_value=.001;r.inputs['To Max'].default_value=.028;nt.links.new(n.outputs['Fac'],r.inputs[0]);nt.links.new(r.outputs[0],v.inputs['Density'])
batches=defaultdict(lambda:[[],[]])
def solid(g,vs,fs):
 a,b=batches[g];off=len(a);a.extend(vs);b.extend(tuple(off+i for i in f) for f in fs)
def box(g,x,y,z,sx,sy,sz):
 solid(g,[(x+i*sx/2,y+j*sy/2,z+k*sz/2) for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)])
def tower(g,x,y,z,h,r,n=8):
 vs=[(x+r*math.cos(i*2*math.pi/n),y+r*math.sin(i*2*math.pi/n),z+t*h) for t in (0,1) for i in range(n)];solid(g,vs,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def roof(g,x,y,z,h,r,n=8):
 vs=[(x+r*math.cos(i*2*math.pi/n),y+r*math.sin(i*2*math.pi/n),z) for i in range(n)]+[(x,y,z+h)];solid(g,vs,[tuple(reversed(range(n)))]+[(i,(i+1)%n,n) for i in range(n)])
for x,y,h,r in [(2,12,10.6,1.18),(5.2,14,13.2,1.5),(8.2,17,9.6,1.03),(24.8,13,10.8,1.25),(28.7,16,15.5,1.65),(32,13,11.2,1.12),(35.2,18,12.8,1.48)]:
 tower('Limestone_0',x,y,0,h,r);tower('Limestone_2',x,y,h-.15,.34,r*1.12);roof('R79_Oxidized_slate',x,y,h+.2,h*.38,r*1.12)
 for lev in (.36,.60,.81):
  for off in (-.37,.37):
   zz=h*lev;box('R81_Amber_windows',x+off*r,y-r*1.02,zz,.12*r,.05,.78)
 for a in range(4):
  th=a*math.pi/2;xx=x+math.cos(th)*r*.85;yy=y+math.sin(th)*r*.85;tower('Limestone_1',xx,yy,h-.65,1.1,.15,5);roof('R79_Oxidized_slate',xx,yy,h+.45,.65,.21,5)
for x,y,h,sx in [(5,14,7.5,7),(29,15,8.2,9),(35,17,7.5,5)]:box('Limestone_0',x,y,h/2,sx,2.4,h)
mat=bpy.data.materials.new('R81_Amber_windows');mat.use_nodes=True;p=mat.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.55,.19,.025,1);p.inputs['Emission Color'].default_value=(1,.36,.055,1);p.inputs['Emission Strength'].default_value=2.4
for name,(vs,fs) in batches.items():
 mesh=bpy.data.meshes.new('R81_Distant_castle_'+name);mesh.from_pydata(vs,[],fs);mesh.update();bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bmesh.ops.triangulate(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free();mesh.materials.append(bpy.data.materials[name]);o=bpy.data.objects.new(mesh.name,mesh);geo.objects.link(o);uv=mesh.uv_layers.new(name='UVMap')
 for poly in mesh.polygons:
  axis=max(range(3),key=lambda i:abs(poly.normal[i]));axes=[i for i in range(3) if i!=axis]
  for li in poly.loop_indices:
   co=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(co[axes[0]]*.5,co[axes[1]]*.5)
 assert not mesh.validate(verbose=False,clean_customdata=False)
sc.view_settings.exposure=-.35;sc.cycles.samples=12;sc.cycles.use_denoising=True;sc.render.resolution_x=1280;sc.render.resolution_y=720;sc.render.resolution_percentage=100;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.render.filepath=str(out/'R81_Graveyard.png');bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'Memorial_Woodland_R81.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in list(geo.objects)+list(props.objects):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'Memorial_Woodland_R81.glb'),use_selection=True,export_apply=True,export_animations=False)
bpy.ops.export_scene.fbx(filepath=str(out/'Memorial_Woodland_R81.fbx'),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,bake_anim=False,path_mode='COPY',embed_textures=True)
texdir=out/'Textures';texdir.mkdir(exist_ok=True)
for tex in (*soil_maps,*stone_maps,*road_maps):
 tex.filepath_raw=str(texdir/(tex.name+'.png'));tex.file_format='PNG';tex.save()
bpy.ops.render.render(write_still=True)
