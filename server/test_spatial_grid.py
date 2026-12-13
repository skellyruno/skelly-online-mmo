from spatial_grid import SpatialGrid
import random
import unittest
class Tests(unittest.TestCase):
    def test_dedup_and_move(self):
        g=SpatialGrid(1000,1000,100)
        g.update(1,(50,50,350,350));g.update(2,(400,400,420,420))
        self.assertEqual(g.near((0,0,500,500)),[1,2])
        self.assertEqual(g.near((360,360,390,390)),[])
        g.update(1,(900,900,999,999));self.assertEqual(g.near((0,0,500,500)),[2]);g.remove(2);g.remove(1);self.assertEqual(g.cells,{})
    def test_invalid(self):
        g=SpatialGrid(100,100,10)
        for b in [(-1,0,1,1),(5,6,2,3),(0,0,100,100)]:
            with self.assertRaises(ValueError):g.update(0,b)
        self.assertEqual(g.items,{})
        with self.assertRaises(ValueError):SpatialGrid(25600,25600,1)
        with self.assertRaises(ValueError):g.update(0,(0.5,0,1,1))
    def test_oracle(self):
        g=SpatialGrid(10000,10000,400);rng=random.Random(932); boxes={}
        for i in range(3000):
            x,y=rng.randrange(9800),rng.randrange(9800);boxes[i]=(x,y,x+100,y+100);g.update(i,boxes[i])
        for j in range(600):
            i=rng.randrange(3000);x,y=rng.randrange(9800),rng.randrange(9800);boxes[i]=(x,y,x+100,y+100);g.update(i,boxes[i])
            x,y=rng.randrange(9500),rng.randrange(9500);X,Y=x+400,y+400
            want=sorted(k for k,b in boxes.items() if b[0]<=X and b[2]>=x and b[1]<=Y and b[3]>=y)
            self.assertEqual(g.near((x,y,X,Y)),want)
if __name__=='__main__':unittest.main()
