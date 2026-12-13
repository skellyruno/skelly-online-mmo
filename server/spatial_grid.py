"""Bounded spatial grid adapted from SimonDev's MIT SpatialHashGrid.
Original: https://github.com/simondevyoutube/Quick_3D_MMORPG/blob/547884332ca650abe96264f7230702d36481b9bc/client/shared/spatial-hash-grid.mjs
Copyright (c) 2021 simondevyoutube. See THIRD_PARTY/SimonDev-MIT.txt.
Port: integer centimetres, sparse set buckets, exact rectangle filtering, stable IDs.
All mutations and queries run under the owning zone's lock.
"""
class SpatialGrid:
    def __init__(self, width, height, cell_size):
        if not all(type(n) is int and 0<n<=25600 for n in (width,height,cell_size)):
            raise ValueError('grid dimensions')
        if ((width+cell_size-1)//cell_size)*((height+cell_size-1)//cell_size)>65536:
            raise ValueError('too many grid cells')
        self.width,self.height,self.cell_size=width,height,cell_size
        self.cells={};self.items={}
    def _range(self, box):
        if len(box)!=4 or any(type(n) is not int for n in box):raise ValueError('box coordinates')
        x,y,X,Y=box
        if not (0<=x<=X<self.width and 0<=y<=Y<self.height):raise ValueError('bounds')
        return frozenset((i,j) for i in range(x//self.cell_size,X//self.cell_size+1) for j in range(y//self.cell_size,Y//self.cell_size+1))
    def update(self, entity, box):
        box=tuple(box);new=self._range(box);old=self.items.get(entity,(None,frozenset()))[1]
        for k in old-new:
            s=self.cells[k];s.remove(entity)
            if not s:del self.cells[k]
        for k in new-old:self.cells.setdefault(k,set()).add(entity)
        self.items[entity]=(box,new)
    def remove(self,entity):
        if entity not in self.items:return
        _,keys=self.items.pop(entity)
        for k in keys:
            s=self.cells[k];s.remove(entity)
            if not s:del self.cells[k]
    def near(self,box):
        keys=self._range(box);candidates=set()
        for k in keys:candidates.update(self.cells.get(k,()))
        x,y,X,Y=box
        return sorted(i for i in candidates if (lambda b:b[0]<=X and b[2]>=x and b[1]<=Y and b[3]>=y)(self.items[i][0]))
