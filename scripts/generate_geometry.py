"""Deterministic, original modular greybox mesh assets (centimetres, OBJ Y-up).
No external art or copyrighted reference geometry. These are not final character art.
"""
import math
import pathlib
import sys

class Mesh:
    def __init__(self):
        self.vertices=[]
        self.faces=[]
    def vertex(self,p):
        self.vertices.append(tuple(p));return len(self.vertices)
    def quad(self,a,b,c,d):
        self.faces.extend(((a,b,c),(a,c,d)))
    def box(self,x,y,z,w,d,h):
        i=len(self.vertices)+1
        for a,b,c in ((-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)):
            self.vertex((x+a*w/2,y+b*d/2,z+c*h/2))
        for a,b,c,d in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            self.quad(i+a,i+b,i+c,i+d)
    def rings(self,levels,n=16,phase=0):
        # Closed radial loft, different centres and radii per level.
        rings=[]
        for z,x,y,rx,ry in levels:
            rings.append([self.vertex((x+rx*math.cos(phase+2*math.pi*i/n),y+ry*math.sin(phase+2*math.pi*i/n),z)) for i in range(n)])
        for a,b in zip(rings,rings[1:]):
            for i in range(n):j=(i+1)%n;self.quad(a[i],a[j],b[j],b[i])
        for ring,rev in ((rings[0],True),(rings[-1],False)):
            for j in range(1,n-1):self.faces.append((ring[0],ring[j+1],ring[j]) if rev else (ring[0],ring[j],ring[j+1]))
    def arch(self,inner,outer,base,depth,segments=12):
        # Gothic arch with a pointed keystone rather than a circular opening.
        # Cross section follows an ellipse rising to a steep apex.
        start=len(self.faces)
        rings=[]
        for i in range(segments+1):
            t=i*math.pi/segments
            zi=base+inner*math.sin(t)**.68*1.55
            zo=base+outer*math.sin(t)**.68*1.55
            xi,xo=inner*math.cos(t),outer*math.cos(t)
            rings.append([self.vertex((xi,-depth/2,zi)),self.vertex((xo,-depth/2,zo)),self.vertex((xo,depth/2,zo)),self.vertex((xi,depth/2,zi))])
        for a,b in zip(rings,rings[1:]):
            for j in range(4):k=(j+1)%4;self.quad(a[j],b[j],b[k],a[k])
        self.quad(*rings[0]);self.quad(*reversed(rings[-1]))
        self.faces[start:]=[(a,c,b) for a,b,c in self.faces[start:]]
    def write(self,path):
        # Z-up working coordinates -> OBJ right-handed Y-up (x,z,-y).
        with open(path,'w',encoding='ascii',newline='\n') as f:
            f.write('# Original Skelly Online R5 modular greybox mesh\no '+path.stem+'\n')
            for x,y,z in self.vertices:f.write(f'v {x:.5f} {z:.5f} {-y:.5f}\n')
            f.write('s off\n')
            for a,b,c in self.faces:f.write(f'f {a} {b} {c}\n')

def column():
    m=Mesh();m.rings([(0,0,0,42,42),(10,0,0,42,42),(18,0,0,31,31),(28,0,0,26,26),(190,0,0,23,23),(204,0,0,31,31),(218,0,0,38,38),(230,0,0,38,38)],12,math.pi/12)
    for i in range(8):
        t=i*math.pi/4;x,y=24*math.cos(t),24*math.sin(t)
        m.rings([(32,x,y,6,6),(40,x,y,7,7),(181,x,y,5,5),(194,x,y,7,7)],8)
    return m

def portal():
    m=Mesh()
    for side in (-1,1):
        x=side*79;m.box(x,0,13,62,68,26);m.box(x,0,80,41,44,120);m.box(x,0,143,58,62,15)
        for edge in (-1,1):m.box(x+edge*17,-24,78,7,7,111)
    m.arch(58,101,150,48)
    m.arch(66,77,150,56)
    m.rings([(281,0,0,14,14),(297,0,0,20,20),(332,0,0,3,3)],8)
    return m

def shrine():
    m=Mesh();m.rings([(0,0,0,43,43),(9,0,0,43,43),(18,0,0,34,34),(28,0,0,29,29),(75,0,0,19,19),(83,0,0,30,30),(93,0,0,30,30)],8,math.pi/8)
    m.rings([(97,0,0,4,4),(114,0,0,16,16),(138,0,0,16,16),(159,0,0,2,2)],6)
    return m

def hood():
    # Closed stylized hood/helmet shell with angular brow and tapered jaw.
    m=Mesh();m.rings([(-26,0,-2,16,13),(-18,0,0,20,17),(0,0,2,25,22),(17,0,3,26,24),(31,0,1,20,19),(42,0,0,9,10),(45,0,0,2,2)],20)
    # raised brow, cheek ridges and central mask crest are distinct closed surfaces
    for side in (-1,1):
        m.box(side*10,-20,3,15,6,6);m.box(side*15,-14,-9,7,8,17)
    m.rings([(-19,0,-19,3,3),(-5,0,-24,6,4),(13,0,-23,6,4),(22,0,-18,2,2)],8)
    return m

def mantle():
    m=Mesh();m.rings([(-62,0,3,29,20),(-48,0,2,30,20),(-16,0,0,22,15),(22,0,0,25,17),(44,0,0,34,19),(54,0,0,23,15),(62,0,0,13,12)],16,math.pi/16)
    for side in (-1,1):
        m.rings([(25,side*29,0,8,10),(36,side*31,0,12,15),(49,side*29,0,13,13),(56,side*24,0,6,8)],8)
    for z,w in [(-16,43),(14,48),(39,52)]:m.box(0,-16,z,w,6,7)
    return m

def generate(folder):
    folder=pathlib.Path(folder);folder.mkdir(parents=True,exist_ok=True)
    for name,make in [('Column',column),('Portal',portal),('Shrine',shrine),('Hood',hood),('Mantle',mantle)]:make().write(folder/(name+'.obj'))
    return folder
if __name__=='__main__':print(generate(sys.argv[1] if len(sys.argv)>1 else 'build/geometry'))
