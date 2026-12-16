"""Local-only visual playtest of the actual compiled R13 C++ encounter.
Requires action_zone shared library built with CMake. Not a public MMO server.
"""
import argparse, ctypes as C, json, pathlib, secrets, sys, tempfile, threading
from http.server import HTTPServer, BaseHTTPRequestHandler
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from generate_geometry import generate
class Playtest:
    def __init__(self,library):
        self.lib=C.CDLL(str(library)); self.lib.expedition_create.argtypes=[];self.lib.expedition_create.restype=C.c_void_p
        self.lib.action_destroy.argtypes=[C.c_void_p];self.lib.action_destroy.restype=None
        for name in ('action_snapshot','expedition_layout','expedition_guards'):
            f=getattr(self.lib,name);f.argtypes=[C.c_void_p,C.POINTER(C.c_int),C.c_int];f.restype=C.c_int
        self.lib.action_step.argtypes=[C.c_void_p,C.POINTER(C.c_int)];self.lib.action_step.restype=C.c_int
        self.handle=None;self.reset()
    def reset(self):
        new=self.lib.expedition_create()
        if not new:raise RuntimeError('Cannot create expedition')
        if self.handle:self.lib.action_destroy(self.handle)
        self.handle=new
    def array(self,name,count):
        v=(C.c_int*count)();assert getattr(self.lib,name)(self.handle,v,count)==1,name;return list(v)
    def layout(self):
        a=self.array('expedition_layout',10+31*23)
        return dict(width=a[0],height=a[1],spawn=a[2:4],markers=[a[4:6],a[6:8],a[8:10]],bossHome=[self.state()['state'][26]//200,self.state()['state'][27]//200],tiles=a[10:])
    def state(self):return {'state':self.array('action_snapshot',37),'guards':self.array('expedition_guards',30)}
    def step(self,v):
        if not isinstance(v,list) or len(v)!=6 or any(type(x) is not int for x in v) or any(x not in (-1,0,1) for x in v[:2]) or any(x not in (0,1) for x in v[2:]):raise ValueError('invalid input')
        if not self.lib.action_step(self.handle,(C.c_int*12)(*v,*([0]*6))):raise ValueError('invalid step')
        return self.state()
    def close(self):
        if self.handle:self.lib.action_destroy(self.handle);self.handle=None

def build_page(game, token, manual=False):
    with tempfile.TemporaryDirectory() as temp:
        models={}
        for path in generate(pathlib.Path(temp)/'geometry').glob('*.obj'):
            v=[];f=[]
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.startswith('v '):v.append([float(x) for x in line.split()[1:]])
                elif line.startswith('f '):f.append([int(x)-1 for x in line.split()[1:]])
            models[path.stem]={'v':v,'f':f}
    page=(ROOT/'web/expedition.html').read_text(encoding="utf-8").replace('/*ONLINE_JS*/','function installOnlineTown(){return {modalOpen:()=>false,refresh(){}};}').replace('/*GOTHIC_CSS*/',(ROOT/'web/gothic_hud.css').read_text(encoding='utf-8')).replace('/*GOTHIC_JS*/',(ROOT/'web/gothic_hud.js').read_text(encoding='utf-8')).replace('/*PRIVATE_ART*/','{}').replace('/*WORLD3D*/',(ROOT/'web/world3d.js').read_text(encoding="utf-8")).replace('/*ASSETS*/',json.dumps(models,separators=(',',':'))).replace('/*LAYOUT*/',json.dumps(game.layout(),separators=(',',':'))).replace('/*SETTLEMENT_JS*/','').replace('/*OFFLINE_JS*/','').replace('/*EXPEDITION_WASM*/','').replace('/*TOKEN*/',token).replace('/*MANUAL*/',json.dumps(manual)).encode()
    return page

def serve(library,port=0,manual=False):
    game=Playtest(library);token=secrets.token_urlsafe(32);page=build_page(game,token,manual)
    class Handler(BaseHTTPRequestHandler):
        def setup(self):super().setup();self.connection.settimeout(3)
        def log_message(self,*args):pass
        def reply(self,status,payload,kind='application/json'):
            data=payload if isinstance(payload,bytes) else json.dumps(payload,separators=(',',':')).encode()
            self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();self.wfile.write(data)
        def local(self):return self.headers.get('Host')=='127.0.0.1:'+str(self.server.server_port)
        def do_GET(self):
            if not self.local() or self.path!='/':return self.reply(404,{'error':'route'})
            self.reply(200,page,'text/html; charset=utf-8')
        def do_POST(self):
            if not self.local() or not secrets.compare_digest(self.headers.get('X-Playtest',''),token):return self.reply(403,{'error':'forbidden'})
            if self.headers.get('Content-Type')!='application/json' or self.headers.get('Transfer-Encoding'):return self.reply(415,{'error':'json required'})
            try:
                lengths=self.headers.get_all('Content-Length') or []
                if len(lengths)!=1:raise ValueError()
                n=int(lengths[0]);
                if not 1<=n<=128:raise ValueError()
                v=json.loads(self.rfile.read(n))
                if self.path=='/step':return self.reply(200,game.step(v))
                if v!=[]:raise ValueError()
                if self.path=='/reset':game.reset()
                elif self.path!='/state':return self.reply(404,{'error':'route'})
                self.reply(200,game.state())
            except (ValueError,TimeoutError,UnicodeError,RecursionError):self.reply(400,{'error':'invalid input'})
    http=HTTPServer(('127.0.0.1',port),Handler)
    return game,http

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('library',type=pathlib.Path);p.add_argument('--port',type=int,default=8791);args=p.parse_args()
    game,server=serve(args.library.resolve(),args.port)
    try:print('Local expedition preview: http://127.0.0.1:'+str(server.server_port),flush=True);server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close();game.close()
