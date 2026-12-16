"""Compile a World Foundry draft to the bounded native action-map format."""
import argparse, json
from pathlib import Path

def compile_draft(data):
    if not isinstance(data,dict) or type(data.get('version')) is not int or data['version'] != 1 or data.get('draft') is not True or data.get('tileSizeCm') != 200:
        raise ValueError('Expected World Foundry v1 draft with 200 cm tiles')
    r=data.get('region')
    if not isinstance(r,dict): raise ValueError('Missing region')
    w,h=data.get('width'),data.get('height');rows=r.get('rows');hp=r.get('guardianHP')
    if type(w) is not int or type(h) is not int or not 3<=w<=64 or not 3<=h<=64 or type(hp) is not int or not 1<=hp<=100000 or not isinstance(rows,list) or len(rows)!=h or any(not isinstance(row,str) or len(row)!=w or set(row)-{'.','#'} for row in rows):
        raise ValueError('Invalid map dimensions, rows or guardian health')
    obj=r.get('objectives')
    if not isinstance(obj,list) or len(obj)!=3: raise ValueError('Expected three objectives')
    points=[r.get('spawn'),r.get('guardian'),*obj]
    def open_at(x,y):return 0<=x<w and 0<=y<h and rows[y][x]=='.'
    if any(not isinstance(p,list) or len(p)!=2 or any(type(v) is not int for v in p) or not open_at(*p) for p in points) or len({tuple(p) for p in points})!=5:
        raise ValueError('Invalid or overlapping markers')
    todo=[tuple(points[0])];seen=set(todo)
    for x,y in todo:
        for q in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]:
            if open_at(*q) and q not in seen:seen.add(q);todo.append(q)
    if len(seen)!=sum(row.count('.') for row in rows):raise ValueError('Disconnected walkable terrain')
    return 'SKMAP1\n'+f'{w} {h} {hp}\n'+' '.join(str(v) for p in points for v in p)+'\n'+'\n'.join(rows)+'\n'

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('draft',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
    if a.draft.stat().st_size>65536:raise ValueError('Draft exceeds size limit')
    out=compile_draft(json.loads(a.draft.read_text(encoding='utf-8')))
    with a.output.open('x',encoding='ascii',newline='\n') as f:f.write(out)
if __name__=='__main__':main()
