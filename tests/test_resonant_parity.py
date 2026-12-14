"""Compare every scalar from a complete native and WASM resonant run."""
import ctypes as C,json,pathlib,subprocess,sys,tempfile
lib=C.CDLL(str(pathlib.Path(sys.argv[1]).resolve()))
lib.expedition_resonant_create.restype=C.c_void_p
lib.action_destroy.argtypes=[C.c_void_p];lib.action_destroy.restype=None
lib.expedition_resonant_step.argtypes=[C.c_void_p,C.POINTER(C.c_int)];lib.expedition_resonant_step.restype=C.c_int
for key in ('action_snapshot','expedition_guards','expedition_resonance','expedition_layout','expedition_cultivation'):
    fn=getattr(lib,key);fn.argtypes=[C.c_void_p,C.POINTER(C.c_int),C.c_int];fn.restype=C.c_int
h=lib.expedition_resonant_create();trace=[]
def read(k,n):
    a=(C.c_int*n)();assert getattr(lib,k)(h,a,n);return list(a)
def state():return read('action_snapshot',37)+read('expedition_guards',30)+read('expedition_resonance',7)
def step(x=0,y=0,strike=0,dodge=0,interact=0,note=0):
    v=[x,y,strike,dodge,interact,0,note];assert lib.expedition_resonant_step(h,(C.c_int*7)(*v));trace.append([v,state(),read('expedition_cultivation',8)])
def combat(x=0,y=0,interact=0):
    v=state();g=v[37:67];dodge=(v[34]==1 or any(g[i+4]==2 and g[i+5]==1 for i in (0,10,20))) and not v[12];step(x,y,1,int(dodge),interact)
def travel(x,y,strike=True):
    for _ in range(1800):
        v=state();dx=x*200-v[6];dy=y*200-v[7]
        if dx*dx+dy*dy<=400:return
        assert not v[2],'defeat'
        (combat if strike else step)(0 if abs(dx)<=12 else (1 if dx>0 else -1),0 if abs(dy)<=12 else (1 if dy>0 else -1))
    raise AssertionError('travel timeout')
def art(seq):
    for n in seq:step(note=n)
def acquire(j):
    travel(*[(7,5),(15,17),(25,5)][j]);
    for _ in range(500):
        if state()[10]&(1<<j):return
        combat(interact=1)
    raise AssertionError('altar timeout')
try:
    initial=state();cultivation=read('expedition_cultivation',8);assert cultivation[:2]==[0,1];layout=read('expedition_layout',723)
    art([2,3,2]);assert state()[-1]==2
    art([1,2,3]);assert state()[-1]==4
    travel(7,11,False);travel(7,8,False);art([1,2,3]);assert state()[-2]==1
    acquire(0)
    while state()[70]:step()
    art([2,3,2]);assert state()[-2]==2
    travel(7,11);travel(15,11);acquire(1)
    while state()[70]:step()
    art([3,1,4]);assert state()[-2]==3
    travel(15,11);travel(25,11);acquire(2);travel(25,11);travel(27,11);travel(27,17)
    for _ in range(1600):
        v=state()
        if v[1] or v[2]:break
        dx,dy=v[26]-v[6],v[27]-v[7];chase=dx*dx+dy*dy>400**2;combat((dx>0)-(dx<0) if chase else 0,(dy>0)-(dy<0) if chase else 0)
    assert state()[1]==1 and state()[15]==1 and state()[-2]==3
    assert read('expedition_cultivation',8)[:2]==[1,1],read('expedition_cultivation',8)
    with tempfile.TemporaryDirectory() as tmp:
        path=pathlib.Path(tmp)/'trace.json';path.write_text(json.dumps({'initial':initial,'cultivation':cultivation,'layout':layout,'trace':trace}),encoding='utf-8');subprocess.run(['node',str(pathlib.Path(__file__).with_name('test_resonant_parity.cjs')),sys.argv[2],str(path)],check=True)
finally:lib.action_destroy(h)
