"""Deterministic original ornament/armor mesh augmentation. Preserve animation/skin and asset IDs.
Input: verified R52-qualified asset ZIP. Output: new full archive; no source overwrite.
"""
import json, math, struct, hashlib, zipfile, sys
from pathlib import Path
import numpy as np

class Sculpt:
    def __init__(self, blob):
        l=struct.unpack_from('<I',blob,12)[0]; self.doc=json.loads(blob[20:20+l]); self.bin=bytearray(blob[28+l:]); self.bin=self.bin[:self.doc['buffers'][0]['byteLength']];self.parts={}
        self.joints={self.doc['nodes'][n]['name']:i for i,n in enumerate(self.doc['skins'][0]['joints'])}
        self.world={};
        def visit(i,p):
            n=self.doc['nodes'][i];q=p+np.array(n.get('translation',[0,0,0]));self.world[n['name']]=q
            for child in n.get('children',[]):visit(child,q)
        for i in self.doc['scenes'][self.doc.get('scene',0)]['nodes']:visit(i,np.zeros(3))
    def material(self,name,color,metal=.3,rough=.46,emissive=None):
        m={'name':name,'pbrMetallicRoughness':{'baseColorFactor':[*color,1],'metallicFactor':metal,'roughnessFactor':rough}}
        if emissive:m['emissiveFactor']=emissive
        self.doc['materials'].append(m);return len(self.doc['materials'])-1
    def tri(self,mat,bone,a,b,c):
        a,b,c=map(lambda x:np.asarray(x,float),(a,b,c));n=np.cross(b-a,c-a);l=np.linalg.norm(n)
        if l<1e-8:return
        part=self.parts.setdefault(mat,[]);n=n/l;j=self.joints[bone]
        for k,p in enumerate((a,b,c)):part.append((p,n,(k==1,k==2),j))
    def blade(self,mat,bone,start,end,width,depth=.035,roll=0):
        # Closed tapered lancet, sculpted ridgeline, not a flat billboard.
        a=np.array(start,float);b=np.array(end,float);d=b-a;d/=np.linalg.norm(d);up=np.array([0,0,1.]);
        if abs(np.dot(d,up))>.94:up=np.array([0,1.,0])
        u=np.cross(d,up);u/=np.linalg.norm(u);v=np.cross(d,u);u,v=u*math.cos(roll)+v*math.sin(roll),v*math.cos(roll)-u*math.sin(roll)
        m=a+(b-a)*.36;pts=[a,m+u*width,b,m-u*width];ridge=m+v*depth;back=m-v*depth*.55
        for i in range(4):self.tri(mat,bone,pts[i],pts[(i+1)%4],ridge);self.tri(mat,bone,pts[(i+1)%4],pts[i],back)
    def orb(self,mat,bone,center,radii,segments=12,rings=7):
        c=np.array(center);r=np.array(radii)
        def p(i,j):
            a=math.pi*i/rings; b=2*math.pi*j/segments;return c+r*np.array([math.sin(a)*math.cos(b),math.cos(a),math.sin(a)*math.sin(b)])
        for i in range(rings):
            for j in range(segments):self.tri(mat,bone,p(i,j),p(i+1,j+1),p(i+1,j));self.tri(mat,bone,p(i,j),p(i,j+1),p(i+1,j+1))
    def halo(self,mat,bone,center,r,tube=.025,segments=36,axis='z'):
        c=np.array(center)
        def p(i,j):
            a=2*math.pi*i/segments;b=2*math.pi*j/6;v=np.array([(r+tube*math.cos(b))*math.cos(a),(r+tube*math.cos(b))*math.sin(a),tube*math.sin(b)]);return c+(v if axis=='z' else v[[0,2,1]])
        for i in range(segments):
            for j in range(6):self.tri(mat,bone,p(i,j),p(i+1,j),p(i+1,j+1));self.tri(mat,bone,p(i,j),p(i+1,j+1),p(i,j+1))
    def finish(self):
        d=self.doc
        def add(arr,ctype,typ,target=None,extrema=False):
            while len(self.bin)%4:self.bin.append(0)
            off=len(self.bin);raw=arr.tobytes();self.bin.extend(raw);v={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
            if target:v['target']=target
            d['bufferViews'].append(v);a={'bufferView':len(d['bufferViews'])-1,'componentType':ctype,'count':len(arr),'type':typ}
            if extrema:a.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
            d['accessors'].append(a);return len(d['accessors'])-1
        for mat,rows in self.parts.items():
            n=len(rows);p=np.asarray([r[0] for r in rows],dtype='<f4');nor=np.asarray([r[1] for r in rows],dtype='<f4');uv=np.asarray([r[2] for r in rows],dtype='<f4');j=np.zeros((n,4),dtype='<u2');j[:,0]=[r[3] for r in rows];w=np.zeros((n,4),dtype='<f4');w[:,0]=1
            assert n<65536 and np.isfinite(p).all() and np.isfinite(nor).all()
            d['meshes'][0]['primitives'].append({'attributes':{'POSITION':add(p,5126,'VEC3',34962,True),'NORMAL':add(nor,5126,'VEC3',34962),'TEXCOORD_0':add(uv,5126,'VEC2',34962),'JOINTS_0':add(j,5123,'VEC4',34962),'WEIGHTS_0':add(w,5126,'VEC4',34962)},'indices':add(np.arange(n,dtype='<u2'),5123,'SCALAR',34963),'material':mat,'mode':4})
        d['buffers'][0]['byteLength']=len(self.bin);s=json.dumps(d,separators=(',',':')).encode();s+=b' '*((-len(s))%4);b=bytes(self.bin)+b'\0'*((-len(self.bin))%4)
        return struct.pack('<4sII',b'glTF',2,28+len(s)+len(b))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(b),b'BIN\0')+b

def sculpt(blob,kind,low=False):
    s=Sculpt(blob);seg=16 if low else 32;n=4 if low else 7
    colors={'storm-phoenix':((.72,.28,.055),(.98,.7,.22)), 'iron-colossus':((.24,.30,.34),(.34,.82,.81)), 'void-serpent':((.12,.19,.26),(.43,.16,.78)), 'grave-host':((.34,.27,.17),(.44,.85,.61)), 'choir-of-echoes':((.38,.29,.17),(.65,.74,1)), 'mirror-wraith':((.25,.36,.49),(.68,.92,1)), 'sun-crown':((.8,.43,.075),(1,.83,.35))}
    if kind.startswith('returned'):
        metal=s.material('r57_antique_filigree',(.28,.20,.095),.68,.45);gem=s.material('r57_enamel',(.12,.38,.31),.3,.38,[.03,.11,.075]);
        # Tight shoulder brooches and chest clasps, bound to existing joints.
        for side in [-1,1]:
            bone='L_UpperArm' if side<0 else 'R_UpperArm';s.orb(metal,bone,(side*.235,1.337,.105),(.078,.055,.048),8,4);s.orb(gem,bone,(side*.235,1.337,.149),(.025,.026,.014),8,4)
        for y in [1.22,1.13,1.04]:s.blade(metal,'Chest',(0,y-.022,.166),(0,y+.022,.166),.075,.015,0)
        return s.finish(),sum(len(v)//3 for v in s.parts.values())
    a,b=colors[kind];m=s.material('r57_sculpted_'+kind,a,.57,.41);g=s.material('r57_inlaid_'+kind,b,.2,.36,[v*.25 for v in b]);
    if kind=='storm-phoenix':
        for sign,side in [(-1,'L'),(1,'R')]:
            for k in range(n):
                f=k/(n-1);x=sign*(.55+1.68*f);bone=side+'_Wing'+str(1 if f<.27 else 2 if f<.68 else 3)
                s.blade(m,bone,(x,1.81+.12*f,-.12),(x+sign*(.3+.22*f),1.39+.40*f,-.88+.35*f),.16 if not low else .18,.065,.18*sign)
                s.blade(g,bone,(x,1.83+.12*f,-.08),(x+sign*.19,1.60+.25*f,-.62+.3*f),.064,.045,.18*sign)
        for k in range(-2,3):s.blade(m,'Tail2',(k*.09,1.52,-.72),(k*.29,1.12,-2.15+.09*abs(k)),.115,.05)
        for k in range(-1,2):s.blade(g,'Head',(k*.07,2.1,.61),(k*.15,2.48-.09*abs(k),.42),.052,.035)
    elif kind=='iron-colossus':
        for sign,side in [(-1,'L'),(1,'R')]:
            for k in range(3):s.blade(m,side+'_Arm',(sign*(.65+k*.12),2.48-k*.19,.21),(sign*(1.10+k*.055),2.29-k*.22,.37),.17,.10)
            for y in [1.29,.86,.43]:s.blade(m,side+'_Leg',(sign*.36,y-.22,.29),(sign*.36,y+.20,.29),.17,.09)
        s.halo(m,'Torso',(0,2.04,.51),.30,.047,seg);s.orb(g,'Torso',(0,2.04,.55),(.19,.19,.09),12,6)
        for side in [-1,1]:s.blade(m,'Head',(side*.24,2.85,.20),(side*.32,3.49,.02),.12,.08)
    elif kind=='void-serpent':
        for i in range(1,11):
            p=s.world[f'Spine_{i:02d}'];bone=f'Spine_{i:02d}';s.blade(m,bone,p+[0,.15,0],p+[0,.42,-.13],.12,.075)
            for sign in [-1,1]:s.blade(g,bone,p+[sign*.14,0,0],p+[sign*.28,.08,-.15],.065,.035)
        p=s.world['Head'];
        for sign in [-1,1]:s.blade(m,'Head',p+[sign*.14,.09,-.05],p+[sign*.43,.36,-.36],.12,.08)
        s.blade(g,'Head',p+[0,.13,.14],p+[0,.53,-.23],.095,.06)
    elif kind=='grave-host':
        for bone in ['Leader','Flank_L','Flank_R']:
            p=s.world[bone];s.orb(m,bone,p+[0,1.14,.24],(.23,.32,.075),12,6);s.blade(g,bone,p+[0,.92,.32],p+[0,1.38,.32],.10,.025)
            s.blade(m,bone,p+[0,1.79,.02],p+[0,2.12,-.04],.10,.055)
        s.halo(m,'Banner',(0,2.49,-.09),.25,.035,seg)
    elif kind=='choir-of-echoes':
        for bone in ['Singer_C','Singer_L','Singer_R']:
            p=s.world[bone];s.halo(m,bone,p+[0,1.49,-.05],.27,.028,seg);s.blade(g,bone,p+[0,1.06,.23],p+[0,1.36,.23],.08,.032)
        for k in range(8):
            a=k*math.tau/8;s.blade(m,'WaveRing',(.56*math.cos(a),1.2+.56*math.sin(a),.20),(.87*math.cos(a),1.2+.87*math.sin(a),.20),.065,.04)
    elif kind=='mirror-wraith':
        for k in range(8):
            a=k*math.tau/8;v=np.array([math.cos(a),0,math.sin(a)]);s.blade(m,'ShardRing',v*.82+[0,.88,0],v*1.03+[0,1.68+.18*math.sin(a),0],.12,.075,.22)
            s.blade(g,'ShardRing',v*.88+[0,1.03,0],v*1.07+[0,1.51,0],.037,.037,.22)
        s.orb(m,'Body',(0,1.72,.19),(.16,.21,.08),12,6);s.blade(g,'Body',(0,1.55,.27),(0,1.89,.27),.05,.02)
    elif kind=='sun-crown':
        for k in range(12):
            t=k*math.tau/12;v=np.array([math.cos(t),math.sin(t),0]);p=np.array([0,1.85,0]);s.blade(m,'OuterRing',p+v*1.08,p+v*(1.54 if k%2 else 1.73),.12,.075);s.blade(g,'OuterRing',p+v*1.21,p+v*1.52,.037,.045)
        s.halo(m,'InnerRing',(0,1.85,.21),.64,.035,seg);s.orb(g,'Core',(0,1.85,.13),(.25,.25,.20),12,6)
    return s.finish(),sum(len(v)//3 for v in s.parts.values())

def run(src,out):
    with zipfile.ZipFile(src) as zi,zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=3) as zo:
        manifest=json.loads(zi.read('manifest.json'));table={r['path']:r for r in manifest['files']};stats=[]
        for info in zi.infolist():
            p=info.filename
            if p=='manifest.json':continue
            b=zi.read(p)
            if p in table:assert hashlib.sha256(b).hexdigest()==table[p]['sha256'] and len(b)==table[p]['bytes'],p
            if '/summons/' in p and p.endswith(('_LOD0.glb','_LOD1.glb')) or p in [f'Candidates/characters/Returned/Returned_{r}.glb' for r in ('Ash','Crimson','Verdant')]:
                kind=p.split('/')[2] if '/summons/' in p else 'returned';b,n=sculpt(b,kind,p.endswith('_LOD1.glb'));row=table[p];row.update(bytes=len(b),sha256=hashlib.sha256(b).hexdigest());stats.append((p,n))
            zo.writestr(p,b)
        manifest['release']='R57 sculpted creature candidates from verified R52';zo.writestr('manifest.json',json.dumps(manifest,indent=2));print(json.dumps(stats,indent=2))
    assert len(stats)==17
if __name__=='__main__':run(*sys.argv[1:])
