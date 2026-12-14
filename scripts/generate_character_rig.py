"""Original rigid-weighted skeletal GLB candidate. Metres, Y-up, no external art.
Import/retargeting in Unreal is a separate validation gate. Not a production character.
"""
import argparse, json, math, pathlib, struct
from character_gait import gait
from generate_geometry import Mesh, hood
from material_textures import material_maps

BONES=[('Root',-1,(0,0,0)),('Pelvis',0,(0,.82,0)),('Spine',1,(0,.19,0)),('Chest',2,(0,.27,0)),('Head',3,(0,.28,0))]
for sign,side in [(-1,'L'),(1,'R')]:
    i=len(BONES);BONES.extend([(side+'_UpperArm',3,(sign*.22,.05,0)),(side+'_Forearm',i,(0,-.27,0)),(side+'_Hand',i+1,(0,-.24,0)),(side+'_Thigh',1,(sign*.115,0,0)),(side+'_Shin',i+3,(0,-.38,0)),(side+'_Foot',i+4,(0,-.36,0))])

def generate(path):
    path=pathlib.Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    world=[];nodes=[]
    for i,(name,parent,t) in enumerate(BONES):
        world.append(tuple(t[j]+(world[parent][j] if parent>=0 else 0) for j in range(3)))
        nodes.append({'name':name,'translation':list(t)})
        if parent>=0:nodes[parent].setdefault('children',[]).append(i)
    buf=bytearray();views=[];access=[]
    def add(values,fmt,kind,count,comp,target=None,limits=False):
        while len(buf)%4:buf.append(0)
        offset=len(buf);buf.extend(struct.pack('<'+fmt*len(values),*values));view={'buffer':0,'byteOffset':offset,'byteLength':len(buf)-offset}
        if target:view['target']=target
        views.append(view);a={'bufferView':len(views)-1,'componentType':comp,'count':count,'type':kind}
        if limits:
            n=len(values)//count;a['min']=[min(values[j::n]) for j in range(n)];a['max']=[max(values[j::n]) for j in range(n)]
        access.append(a);return len(access)-1
    # Collect flat-faced triangles by material. Geometry built in original Z-up centimetres.
    parts=[[],[],[]]
    def mesh(m,joint,material,scale=1,shift=(0,0,0)):
        t=world[joint];verts=[(t[0]+x*.01*scale+shift[0],t[1]+z*.01*scale+shift[1],t[2]-y*.01*scale+shift[2]) for x,y,z in m.vertices]
        for f in m.faces:
            a,b,c=[verts[k-1] for k in f];u=[b[k]-a[k] for k in range(3)];v=[c[k]-a[k] for k in range(3)];n=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);length=math.sqrt(sum(x*x for x in n));assert length>1e-10
            for p in (a,b,c):parts[material].append((p,tuple(x/length for x in n),joint))
    def bone_piece(j,length,r1,r2,material=1):
        m=Mesh();m.rings([(-length*100,0,0,r2*100,r2*100),(0,0,0,r1*100,r1*100)],8);mesh(m,j,material)
    # Separate rib arcs, sternum, pelvis and segmented armor. Preserve the rig hierarchy.
    for side in (-1,1):
        ribs=Mesh()
        for row in range(5):
            y=-4-row*4.6;radius=15-row*.85
            rings=[]
            for k in range(13):
                a=math.pi*k/12
                x=side*radius*math.sin(a);depth=9*math.cos(a)
                rings.append([ribs.vertex((x+1.0*math.cos(2*math.pi*j/8),depth,y+1.0*math.sin(2*math.pi*j/8))) for j in range(8)])
            # Rings follow the rib arc in the horizontal plane. Offset orientation
            # rotates with the tangent, avoiding coincident side faces at mid-arc.
            for k,ring in enumerate(rings):
                a=math.pi*k/12
                for j,idx in enumerate(ring):
                    t=2*math.pi*j/8
                    ribs.vertices[idx-1]=(side*radius*math.sin(a)+side*math.sin(a)*math.cos(t),9*math.cos(a)+math.cos(a)*math.cos(t),y+math.sin(t))
            for a,b in zip(rings,rings[1:]):
                for j in range(8):
                    q=(j+1)%8
                    if side<0:ribs.quad(a[j],a[q],b[q],b[j])
                    else:ribs.quad(a[q],a[j],b[j],b[q])
        mesh(ribs,3,1)
    sternum=Mesh();sternum.rings([(-26,0,-8,2.2,1.6),(-6,0,-8,3.1,1.8),(2,0,-7,2.4,1.7)],10);mesh(sternum,3,1)
    pelvis=Mesh()
    for side in (-1,1):pelvis.rings([(-6,side*7,0,4,3),(0,side*10,0,7,5),(8,side*10,1,8,4),(13,side*7,1,4,3)],12)
    mesh(pelvis,1,1)
    # Short layered shoulder armor and a rear mantle, leaving the ribcage exposed.
    cloak=Mesh();cloak.rings([(-30,0,10,15,2.8),(-13,0,11,13,2.6),(3,0,9,18,3.1),(9,0,7,16,3)],16)
    mesh(cloak,3,0)
    mesh(hood(),4,0,.42,(0,.06,-.04))
    skull=Mesh();skull.rings([(-10,0,-8,6,5),(-6,0,-7,9,6),(2,0,-6,10,8),(10,0,-5,8,7),(14,0,-5,4,4)],12);mesh(skull,4,1,.8,(0,0,.065))
    for j in (5,11):
        bone_piece(j,.27,.059,.034,1)
        shoulder=Mesh();shoulder.rings([(-9,0,0,7,6),(-3,0,0,9,7),(4,0,0,7.8,6),(7,0,0,4,4)],12);mesh(shoulder,j,2)
        for side in (-1,1):
            m=Mesh();m.rings([(-24,side*1.5,0,1.2,1.4),(-12,side*1.6,0,1.1,1.2),(0,side*1.4,0,1.8,1.8)],10);mesh(m,j+1,1)
        bone_piece(j+2,.085,.036,.025)
        bone_piece(j+3,.38,.057,.037)
        for side in (-1,1):
            m=Mesh();m.rings([(-36,side*1.4,0,1.3,1.4),(-17,side*1.6,0,1.4,1.5),(0,side*1.3,0,2,2)],10);mesh(m,j+4,1)
        m=Mesh();m.box(0,-6,-3,13,25,10);mesh(m,j+5,0)
    primitives=[]
    for material,vs in enumerate(parts):
        count=len(vs);pos=[x for p,n,j in vs for x in p];norm=[x for p,n,j in vs for x in n];joints=[x for p,n,j in vs for x in (j,0,0,0)];weights=[x for _ in vs for x in (1.,0.,0.,0.)]
        # Dominant-axis mapping per face; preserves surface scale in metres.
        uv=[]
        for p,n,j in vs:
            axis=max(range(3),key=lambda i:abs(n[i]));a,b=[i for i in range(3) if i!=axis]
            uv.extend((p[a]*5,p[b]*5))
        primitives.append({'attributes':{'TEXCOORD_0':add(uv,'f','VEC2',count,5126,34962),'POSITION':add(pos,'f','VEC3',count,5126,34962,True),'NORMAL':add(norm,'f','VEC3',count,5126,34962),'JOINTS_0':add(joints,'H','VEC4',count,5123,34962),'WEIGHTS_0':add(weights,'f','VEC4',count,5126,34962)},'material':material,'mode':4})
    ibm=[]
    for x,y,z in world:ibm.extend([1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1])
    inv=add(ibm,'f','MAT4',len(BONES),5126)
    meshnode=len(nodes);nodes.append({'name':'Returned_Rigged_Greybox','mesh':0,'skin':0})
    animations=[]
    def clip(name,duration,poses,translations=None):
        count=len(poses[0][2]);times=[duration*i/(count-1) for i in range(count)];inp=add(times,'f','SCALAR',count,5126,limits=True);samplers=[];channels=[]
        for j,axis,angles in poses:
            rotations=[]
            for a in angles:rotations.extend([axis[0]*math.sin(a/2),axis[1]*math.sin(a/2),axis[2]*math.sin(a/2),math.cos(a/2)])
            out=add(rotations,'f','VEC4',count,5126);channels.append({'sampler':len(samplers),'target':{'node':j,'path':'rotation'}});samplers.append({'input':inp,'output':out,'interpolation':'LINEAR'})
        if translations is not None:
            out=add([v for p in translations for v in p],'f','VEC3',count,5126)
            channels.append({'sampler':len(samplers),'target':{'node':1,'path':'translation'}})
            samplers.append({'input':inp,'output':out,'interpolation':'LINEAR'})
        animations.append({'name':name,'samplers':samplers,'channels':channels})
    X=(1,0,0);Z=(0,0,1)
    clip('Idle',2,[(3,X,[0,.025,0,-.025,0]),(4,Z,[0,.02,0,-.02,0])])
    for name,duration,stride,lift in [('Walk',.92,.36,.10),('Run',.62,.48,.18)]:
        poses,translations=gait(stride,lift)
        clip(name,duration,poses,translations)
    clip('Cast',.85,[(5,X,[0,-.7,-1.15,-.55,0]),(11,X,[0,-.7,-1.15,-.55,0]),(6,X,[0,-.55,-.8,-.4,0]),(12,X,[0,-.55,-.8,-.4,0])])
    clip('Dodge',.55,[(1,X,[0,.32,.46,.25,0]),(3,Z,[0,.17,.35,.14,0]),(8,X,[0,-.4,-.6,-.25,0]),(14,X,[0,.4,.6,.25,0])])
    clip('Hit',.42,[(2,X,[0,-.28,-.17,-.05,0]),(4,X,[0,-.18,-.1,0,0])])
    mats=[{'name':name,'pbrMetallicRoughness':{'baseColorFactor':color,'metallicFactor':metal,'roughnessFactor':rough}} for name,color,metal,rough in [('Obsidian cloth',[.035,.048,.049,1],0,.95),('Aged bone',[.62,.57,.43,1],0,.83),('Weathered metal',[.23,.26,.24,1],.55,.58)]]
    # Embed glTF PBR color/normal/ORM maps; no external textures or network access.
    images=[];textures=[]
    for i,kind in enumerate(('cloth','bone','metal')):
        for role,data in material_maps(kind).items():
            while len(buf)%4:buf.append(0)
            views.append({'buffer':0,'byteOffset':len(buf),'byteLength':len(data)});buf.extend(data)
            images.append({'name':kind+'_'+role,'mimeType':'image/png','bufferView':len(views)-1})
            textures.append({'source':len(images)-1,'sampler':0})
        mats[i]['pbrMetallicRoughness'].update({'baseColorFactor':[1,1,1,1],'baseColorTexture':{'index':3*i},'metallicRoughnessTexture':{'index':3*i+1},'metallicFactor':1 if kind=='metal' else 0,'roughnessFactor':1})
        mats[i]['occlusionTexture']={'index':3*i+1,'strength':.7};mats[i]['normalTexture']={'index':3*i+2,'scale':.45}
    while len(buf)%4:buf.append(0)
    doc={'images':images,'textures':textures,'samplers':[{'wrapS':10497,'wrapT':10497,'magFilter':9729,'minFilter':9987}],'asset':{'version':'2.0','generator':'Skelly Online R31 anatomical rig candidate'},'scene':0,'scenes':[{'nodes':[0,meshnode]}],'nodes':nodes,'meshes':[{'primitives':primitives}],'materials':mats,'skins':[{'inverseBindMatrices':inv,'skeleton':0,'joints':list(range(len(BONES)))}],'animations':animations,'buffers':[{'byteLength':len(buf)}],'bufferViews':views,'accessors':access}
    js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
    path.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(buf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
    return path
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('output');print(generate(p.parse_args().output))
