"""Original R58 mesh/animation candidate augmentation, input is checksum-verified R57 ZIP.
Existing rigs, clips and all original primitives remain intact; no private data committed.
"""
import hashlib,json,math,struct,sys,zipfile
import numpy as np
from sculpt_r57 import Sculpt

# Seven genuinely different animation tracks, expressed in local joint rotations.
def animate(s,name,tracks):
    d=s.doc;times=np.array([0,.26,.62,1.12,1.6,2.2],dtype='<f4')
    def add(a,kind):
        while len(s.bin)%4:s.bin.append(0)
        off=len(s.bin);b=a.tobytes();s.bin.extend(b);d['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(b)})
        entry={'bufferView':len(d['bufferViews'])-1,'componentType':5126,'count':len(a),'type':kind}
        if kind=='SCALAR':entry.update(min=[float(a[0])],max=[float(a[-1])])
        d['accessors'].append(entry);return len(d['accessors'])-1
    time=add(times,'SCALAR');channels=[];samplers=[]
    for bone,(axis,angles) in tracks.items():
        assert bone in s.joints and len(angles)==len(times)
        node=d['skins'][0]['joints'][s.joints[bone]];axis=np.array(axis,float);axis/=np.linalg.norm(axis)
        vals=np.array([[*(axis*math.sin(a/2)),math.cos(a/2)] for a in angles],dtype='<f4')
        channels.append({'sampler':len(samplers),'target':{'node':node,'path':'rotation'}});samplers.append({'input':time,'output':add(vals,'VEC4'),'interpolation':'LINEAR'})
    d.setdefault('animations',[]).append({'name':name,'channels':channels,'samplers':samplers})

def sculpt(blob,kind,low):
    s=Sculpt(blob);X=(1,0,0);Y=(0,1,0);Z=(0,0,1)
    def track(axis,*angles):return axis,angles
    if kind=='storm-phoenix':
        t={'Torso':track(X,0,-.10,-.18,.24,.38,0),'Head':track(X,0,.08,.15,-.28,-.32,0),'Tail1':track(X,0,-.2,-.25,.35,.28,0)}
        for side,sign in [('L',1),('R',-1)]:
            t[side+'_Wing1']=track(Z,0,sign*.36,sign*-.45,sign*.16,sign*-.52,0);t[side+'_Wing2']=track(Z,0,sign*.16,sign*-.25,sign*.12,sign*-.27,0);t[side+'_Wing3']=track(Z,0,sign*.15,sign*-.12,sign*.25,sign*-.22,0)
        # Rounded feather roots and fine breast plumage, not more free-floating blades.
        m=s.material('r58_copper_plumage',(.46,.095,.025),.35,.52)
        for j in range(5 if low else 9):
            a=(j/(4 if low else 8)-.5)*1.1;s.orb(m,'Torso',(.24*math.sin(a),1.73+.065*math.cos(a),.32+.10*math.cos(a)),(.045,.10,.045),8,5)
    elif kind=='iron-colossus':
        t={'Torso':track(Y,0,-.18,-.34,.26,.42,0),'Head':track(X,0,-.05,.14,-.16,.08,0),'L_Arm':track(X,0,-.18,-.55,-.95,-.38,0),'R_Arm':track(X,0,.16,-1.00,-1.65,-.55,0),'L_Leg':track(X,0,.04,.12,-.12,-.04,0),'R_Leg':track(X,0,-.04,-.14,.1,.04,0)}
        metal=s.material('r58_blackened_steel',(.12,.17,.20),.78,.32);brass=s.material('r58_etched_brass',(.52,.33,.12),.65,.36)
        # Repaint the former gray placeholder metal, preserving its texture/normal maps.
        for mat in s.doc['materials']:
            if mat.get('name')=='ic_iron':mat['pbrMetallicRoughness'].update(baseColorFactor=[.29,.43,.50,1],metallicFactor=.72,roughnessFactor=.38)
            if mat.get('name')=='ic_dark':mat['pbrMetallicRoughness'].update(baseColorFactor=[.29,.24,.18,1],metallicFactor=.68,roughnessFactor=.49)
        # Contoured pauldrons and faceted helmet cheek guards.
        for sign,side in [(-1,'L'),(1,'R')]:
            s.orb(metal,side+'_Arm',(sign*.86,2.53,.08),(.36,.22,.35),12 if low else 20,8)
            s.halo(brass,side+'_Arm',(sign*.85,2.46,.30),.14,.024,16 if low else 24)
            s.blade(metal,'Head',(sign*.26,3.20,.22),(sign*.17,2.82,.32),.08,.038)
            # Beveled breastplate panels leave the original core aperture unobstructed.
            s.blade(brass,'Torso',(sign*.19,2.39,.52),(sign*.54,2.65,.44),.048,.027)
            s.blade(brass,'Torso',(sign*.21,1.69,.51),(sign*.47,1.86,.50),.05,.026)
            s.blade(metal,'Head',(sign*.16,2.86,.32),(sign*.26,3.26,.30),.044,.03)

    elif kind=='void-serpent':
        t={f'Spine_{i:02}':track(Y,0,.026*math.sin(i),.07*math.sin(i*.7),-.09*math.cos(i*.55),.035*math.sin(i),0) for i in range(11)};t['Head']=track(X,0,.14,-.13,.25,.32,0);t['Jaw']=track(X,0,.06,.3,.62,.22,0)
        m=s.material('r58_obsidian_plates',(.055,.08,.13),.55,.40)
        for i in range(2,11):
            bone=f'Spine_{i:02}';p=s.world[bone];s.orb(m,bone,p+[0,.09,.02],(.135,.045,.15),8 if low else 12,5)
    elif kind=='grave-host':
        t={'Leader':track(X,0,-.08,-.18,.22,.26,0),'Flank_L':track(Y,0,-.1,-.28,.2,.06,0),'Flank_R':track(Y,0,.1,.28,-.2,-.06,0),'Banner':track(Z,0,.14,-.22,.32,-.12,0)}
    elif kind=='sun-crown':
        t={'OuterRing':track(Z,0,.3,.8,1.65,2.5,3.1),'InnerRing':track(Z,0,-.4,-.95,-1.65,-2.4,-3.1),'Core':track(Y,0,.25,.7,1.3,1.9,2.3)}
    elif kind=='mirror-wraith':
        t={'Body':track(X,0,-.1,-.17,.20,.25,0),'L_Arm':track(Z,0,.22,.46,-.21,-.36,0),'R_Arm':track(Z,0,-.22,-.46,.21,.36,0),'ShardRing':track(Y,0,.25,.65,1.45,2.2,2.6)}
    elif kind=='choir-of-echoes':
        t={'Singer_C':track(X,0,-.09,-.17,.17,.12,0),'Singer_L':track(Z,0,.08,.19,-.16,-.09,0),'Singer_R':track(Z,0,-.08,-.19,.16,.09,0),'WaveRing':track(Y,0,.16,.36,.8,1.3,1.8),'Spire':track(Y,0,-.11,-.25,.28,.1,0)}
    elif kind=='returned':
        m=s.material('r58_tailored_leather',(.075,.065,.046),.12,.73);g=s.material('r58_threaded_brass',(.47,.31,.13),.56,.47)
        for sign,side in [(-1,'L'),(1,'R')]:
            s.orb(m,side+'_Forearm',(sign*.22,1.00,.0),(.063,.13,.064),12,7)
            for y in [.94,1.04]:s.halo(g,side+'_Forearm',(sign*.22,y,0),.065,.008,16,axis='y')
            # Small articulated clavicle guards follow the chest rather than the arm.
            s.blade(g,'Chest',(sign*.04,1.305,.125),(sign*.19,1.33,.125),.021,.014)
        return s.finish()
    else:
        t={'Spine':track(X,0,.13,.22,-.13,-.10,0),'Chest':track(X,0,.14,.23,-.15,-.08,0),'Head':track(X,0,.15,-.08,-.20,-.08,0),'L_UpperArm':track(Z,0,-.12,-.65,-1.15,-.50,0),'R_UpperArm':track(Z,0,.12,.65,1.15,.50,0),'L_Forearm':track(X,0,-.15,-.45,-.72,-.25,0),'R_Forearm':track(X,0,-.15,-.45,-.72,-.25,0)}
        animate(s,'Awaken_Phase',t);return s.finish()
    animate(s,'Signature_Attack',t);return s.finish()

def run(src,dst,delta):
    with zipfile.ZipFile(src) as zi,zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED,compresslevel=3) as zo,zipfile.ZipFile(delta,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as dz:
        manifest=json.loads(zi.read('manifest.json'));table={r['path']:r for r in manifest['files']};changed=[]
        for info in zi.infolist():
            p=info.filename
            if p=='manifest.json':continue
            b=zi.read(p)
            if p in table:assert hashlib.sha256(b).hexdigest()==table[p]['sha256'] and len(b)==table[p]['bytes'],p
            kind=None
            if '/summons/' in p and p.endswith(('_LOD0.glb','_LOD1.glb')):kind=p.split('/')[2]
            if p in [f'Candidates/characters/Returned/Returned_{r}.glb' for r in ('Ash','Crimson','Verdant')]:kind='returned'
            if '/enemies/' in p and p.endswith(('_LOD0.glb','_LOD1.glb')) and '/bound-echo/' not in p:kind='boss'
            if kind:
                old=table[p]['sha256'];b=sculpt(b,kind,p.endswith('_LOD1.glb'));table[p].update(bytes=len(b),sha256=hashlib.sha256(b).hexdigest());changed.append({'path':p,'base':old,'sha256':table[p]['sha256'],'bytes':len(b)});dz.writestr(p,b)
            zo.writestr(p,b)
        manifest['release']='R58 regional arenas and original skeletal attack candidates from R57';zo.writestr('manifest.json',json.dumps(manifest,indent=2));dz.writestr('r58_delta_manifest.json',json.dumps(changed,indent=2));print('R58 changed',len(changed),'assets')
    assert len(changed)==29
if __name__=='__main__':run(*sys.argv[1:])
