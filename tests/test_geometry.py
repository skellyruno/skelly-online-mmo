import collections
import math
import pathlib
import sys
import tempfile
import unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
from generate_geometry import generate

class Geometry(unittest.TestCase):
    def test_original_assets(self):
        with tempfile.TemporaryDirectory() as d:
            folder=generate(d)
            for name in ('Column','Portal','Shrine','Hood','Mantle'):
                vertices=[];faces=[]
                for line in (folder/(name+'.obj')).read_text().splitlines():
                    fields=line.split()
                    if fields and fields[0]=='v':vertices.append(tuple(map(float,fields[1:])))
                    if fields and fields[0]=='f':faces.append(tuple(int(x)-1 for x in fields[1:]))
                self.assertGreater(len(vertices),40,name)
                self.assertTrue(all(math.isfinite(x) for v in vertices for x in v))
                edges=collections.Counter();directed=collections.Counter();links=collections.defaultdict(set);volumes=collections.defaultdict(float)
                for face in faces:
                    self.assertEqual(len(set(face)),3)
                    self.assertTrue(all(0<=i<len(vertices) for i in face))
                    a,b,c=(vertices[i] for i in face)
                    u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)]
                    cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
                    self.assertGreater(sum(x*x for x in cross),1e-7,(name,face))
                    volumes[face[0]]+=sum(a[i]*(b[(i+1)%3]*c[(i+2)%3]-b[(i+2)%3]*c[(i+1)%3]) for i in range(3))/6
                    for x,y in zip(face,face[1:]+face[:1]):
                        edges[tuple(sorted((x,y)))]+=1;directed[(x,y)]+=1;links[x].add(y);links[y].add(x)
                self.assertTrue(all(n==2 for n in edges.values()),name)
                self.assertTrue(all(n==directed[y,x] for (x,y),n in list(directed.items())),name)
                unseen=set(range(len(vertices)))
                while unseen:
                    queue=[unseen.pop()];volume=0
                    while queue:
                        x=queue.pop();volume+=volumes[x]
                        for y in links[x]&unseen:unseen.remove(y);queue.append(y)
                    self.assertGreater(volume,0,name)
                print(name,len(vertices),'vertices',len(faces),'triangles; closed indexed surfaces')
if __name__=='__main__':unittest.main(verbosity=2)
