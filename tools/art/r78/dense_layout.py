"""Generate a reversible native-scene collision proposal. Never writes the live server map."""
import json,sys,collections,pathlib
src,dst=map(pathlib.Path,sys.argv[1:]);d=json.loads(src.read_text());w,h=d['width'],d['height'];tiles=d['tiles'][:];road=set(d['roads']);protected=set(road)
for k in list(road):
 x,z=k%w,k//w
 for dx in range(-1,2):
  for dz in range(-1,2):
   xx,zz=x+dx,z+dz
   if 0<=xx<w and 0<=zz<h:protected.add(zz*w+xx)
for s in d['sites']:
 for z in range(max(0,s['z']-2),min(h,s['z']+3)):
  for x in range(max(0,s['x']-2),min(w,s['x']+3)):protected.add(z*w+x)
spawn=d['spawn'][1]*w+d['spawn'][0];protected.add(spawn)
def connected(t):
 seen={spawn};q=collections.deque(seen)
 while q:
  k=q.popleft();x,z=k%w,k//w
  for dx,dz in ((1,0),(-1,0),(0,1),(0,-1)):
   xx,zz=x+dx,z+dz;n=zz*w+xx
   if 0<=xx<w and 0<=zz<h and t[n] and n not in seen:seen.add(n);q.append(n)
 return len(seen)==sum(t)
assert connected(tiles);new=[]
# Symmetric rows interrupted by open crossways, preserve all authoritative roads and landmark approaches.
for z in range(3,h-2,3):
 for x in range(3,w-2,2):
  k=z*w+x
  if tiles[k] and k not in protected:
   tiles[k]=0
   if connected(tiles):new.append([x,z])
   else:tiles[k]=1
assert connected(tiles);assert all(tiles[k] for k in road);assert all(tiles[s['z']*w+s['x']] for s in d['sites']);assert all(not tiles[k] for k,v in enumerate(d['tiles']) if not v)
d['original_tiles']=d['tiles'];d['tiles']=tiles;d['candidate_blocks']=new;d['status']='native_scene_proposal_not_live_server';dst.write_text(json.dumps(d,indent=2)+'\n');print(f'{len(new)} proposed grave cells, {sum(tiles)} connected walkable cells, {len(road)} protected route tiles, {len(d["sites"])} landmarks')
