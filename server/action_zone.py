"""Opt-in loopback continuous-action trial; separate from persistent campaign.
Two independent authenticated clients, authoritative fixed-step C++ shared library.
No public hosting, durable rewards, or client-provided time/positions. Inputs expire
at every simulation step; no catch-up storm after a stalled host.
"""
import ctypes as C
import hmac
import json
import re
import secrets
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from spatial_grid import SpatialGrid
from entity_delta import EntityDelta
from action_journal import Journal
from living_world import LivingWorld, ContinuousWorld, WORLD_LIMIT

TOKEN = re.compile(r'[A-Za-z0-9_-]{43}', re.ASCII)
MAX_TICKS = 72000
MAX_SEQ = 2147483647

class Zone:
    def __init__(self, library, *, realtime=True, port=0, preview=None, wilderness=False, journal_path=None, identity_tokens=None, living=False, continuous=False):
        if continuous and not living:raise ValueError('Continuous mode requires living mode')
        if living and journal_path is None:raise ValueError('Living mode requires a private journal')
        if journal_path is not None and (not wilderness or identity_tokens is None):
            raise ValueError('Persistent mode requires wilderness and private identity tokens')
        if identity_tokens is not None and (not isinstance(identity_tokens,(list,tuple)) or len(identity_tokens)!=2 or any(not isinstance(t,str) or not TOKEN.fullmatch(t) for t in identity_tokens) or identity_tokens[0]==identity_tokens[1]):
            raise ValueError('Invalid action identity slots')
        self.lib = C.CDLL(str(library))
        self.lib.action_create.restype = C.c_void_p
        self.lib.action_create.argtypes = []
        self.lib.action_destroy.argtypes = [C.c_void_p]
        self.lib.action_destroy.restype = None
        self.lib.action_step.argtypes = [C.c_void_p,C.POINTER(C.c_int)]
        self.lib.action_step.restype = C.c_int
        self.lib.action_snapshot.argtypes = [C.c_void_p,C.POINTER(C.c_int),C.c_int]
        self.lib.action_snapshot.restype = C.c_int
        self.preview = preview
        self.lib.action_layout.argtypes = [C.c_void_p,C.POINTER(C.c_int),C.c_int]
        self.lib.action_layout.restype = C.c_int
        self.wilderness = wilderness
        self.width,self.height = (43,33) if wilderness else (25,19)
        if wilderness:
            self.lib.action_wilderness_create.argtypes = []
            self.lib.action_wilderness_create.restype = C.c_void_p
            self.lib.expedition_guards.argtypes = [C.c_void_p,C.POINTER(C.c_int),C.c_int]
            self.lib.expedition_guards.restype = C.c_int
        self.continuous=continuous
        if continuous:
            self.lib.action_continuous_create.argtypes=[]
            self.lib.action_continuous_create.restype=C.c_void_p
            self.lib.action_continuous_progress.argtypes=[C.c_void_p,C.POINTER(C.c_int),C.c_int]
            self.lib.action_continuous_progress.restype=C.c_int
        self.handle=self.lib.action_continuous_create() if continuous else self.lib.action_wilderness_create() if wilderness else self.lib.action_create()
        if not self.handle: raise MemoryError('action_create')
        self.tokens = list(identity_tokens) if identity_tokens is not None else [secrets.token_urlsafe(32),secrets.token_urlsafe(32)]
        self.lock = threading.Lock()
        self.stop = threading.Event()
        self.grid = SpatialGrid(self.width*200,self.height*200,400)
        self.deltas = [EntityDelta(), EntityDelta()]
        self.pending = [None,None]
        self.accepted = [0,0]
        self.applied = [0,0]
        self.clock = None
        self.realtime = realtime
        self.halted = False
        self.journal = None
        self.living = ContinuousWorld() if continuous else LivingWorld() if living else None
        try:
            if journal_path is not None:
                self.journal=Journal(journal_path,library,self.tokens,living=living,continuous=continuous)
                for tick,seqs,values in self.journal.replay():
                    self.apply_step(tick,seqs,values)
                    for i,seq in enumerate(seqs):
                        if seq:self.accepted[i]=self.applied[i]=seq
        except BaseException:
            if self.journal:self.journal.close()
            self.lib.action_destroy(self.handle)
            raise
        zone = self
        class Handler(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'
            def setup(self):
                super().setup(); self.connection.settimeout(3);self.connection.setsockopt(socket.IPPROTO_TCP,socket.TCP_NODELAY,1)
            def log_message(self,*args): pass # never log credentials
            def respond(self,status,body):
                data=json.dumps(body,separators=(',',':')).encode('ascii')
                self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(data)))
                if self.close_connection:self.send_header('Connection','close')
                self.end_headers()
                try: self.wfile.write(data)
                except (BrokenPipeError, ConnectionResetError): pass
            def identity(self):
                raw=self.headers.get('Authorization','')
                if not raw.startswith('Bearer ') or not TOKEN.fullmatch(raw[7:]): return None
                return next((i for i,t in enumerate(zone.tokens) if hmac.compare_digest(raw[7:],t)),None)
            def local_host(self):
                return self.headers.get('Host') == '127.0.0.1:'+str(zone.port)
            def do_GET(self):
                if zone.preview is not None and self.path=='/play':
                    if not self.local_host(): return self.respond(403,{'error':'local host only'})
                    self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");self.send_header('Content-Length',str(len(zone.preview)));self.end_headers();self.wfile.write(zone.preview);return
                if not self.local_host(): return self.respond(403,{'error':'local host only'})
                i=self.identity()
                if i is None: return self.respond(401,{'error':'unauthorized'})
                delta = re.fullmatch(r'/entities(?:\?since=([a-f0-9]{32}-[1-9][0-9]{0,8}))?',self.path)
                if self.path not in ('/state','/nearby','/layout') and delta is None: return self.respond(404,{'error':'route'})
                with zone.lock:
                    if zone.stop.is_set() or zone.halted: status,body=503,{'error':'stopped'}
                    elif delta is not None:
                        nearby=zone.nearby(i); status,body=200,zone.deltas[i].update(nearby['tick'],nearby['entities'],delta.group(1))
                    else: status,body=200,zone.nearby(i) if self.path=='/nearby' else zone.layout() if self.path=='/layout' else zone.snapshot(i)
                self.respond(status,body)
            def do_POST(self):
                if not self.local_host(): self.close_connection=True;return self.respond(403,{'error':'local host only'})
                i=self.identity()
                if i is None: self.close_connection=True;return self.respond(401,{'error':'unauthorized'})
                if self.path!='/input': self.close_connection=True;return self.respond(404,{'error':'route'})
                if self.headers.get('Content-Type')!='application/json' or self.headers.get('Transfer-Encoding') is not None:
                    self.close_connection=True;return self.respond(415,{'error':'json only'})
                try:
                    lengths=self.headers.get_all('Content-Length') or []
                    if len(lengths)!=1: raise ValueError()
                    n=int(lengths[0]);
                    if not 1<=n<=256: self.close_connection=True;return self.respond(413,{'error':'size'})
                    raw=self.rfile.read(n)
                    if len(raw)!=n: raise ValueError()
                    def unique(pairs):
                        d={}
                        for k,v in pairs:
                            if k in d: raise ValueError('duplicate')
                            d[k]=v
                        return d
                    cmd=json.loads(raw,object_pairs_hook=unique)
                    if not isinstance(cmd,dict) or set(cmd)!={'sequence','input'}: raise ValueError()
                    seq,v=cmd['sequence'],cmd['input']
                    if type(seq) is not int or not 1<=seq<=MAX_SEQ or not isinstance(v,list) or len(v)!=6 or any(type(x) is not int for x in v) or any(x not in (-1,0,1) for x in v[:2]) or any(x not in (0,1) for x in v[2:]): raise ValueError()
                except (ValueError,TimeoutError,UnicodeError,RecursionError): self.close_connection=True;return self.respond(400,{'error':'invalid input'})
                with zone.lock:
                    if zone.stop.is_set() or zone.halted: status,body=503,{'error':'stopped'}
                    else:
                        state=zone.snapshot(i)
                        if zone.living and zone.living.tick>=WORLD_LIMIT: status,body=507,{'error':'world journal limit'}
                        elif not zone.continuous and (state['state'][1] or state['state'][2] or state['state'][0]>=MAX_TICKS): status,body=409,{'error':'world recovering' if zone.living else 'trial ended'}
                        elif seq<=zone.accepted[i]: status,body=409,{'error':'replay'}
                        elif zone.pending[i] is not None: status,body=429,{'error':'one input per tick'}
                        else:
                            zone.pending[i]=(seq,v);zone.accepted[i]=seq
                            status,body=200,zone.snapshot(i)
                self.respond(status,body)
        class BoundedServer(ThreadingHTTPServer):
            daemon_threads=False
            block_on_close=True
            slots=threading.BoundedSemaphore(8)
            def process_request(self,request,address):
                if not self.slots.acquire(blocking=False): self.shutdown_request(request);return
                try: super().process_request(request,address)
                except BaseException: self.slots.release();raise
            def process_request_thread(self,request,address):
                try: super().process_request_thread(request,address)
                finally: self.slots.release()
        try: self.http=BoundedServer(('127.0.0.1',port),Handler)
        except BaseException:
            if self.journal:self.journal.close()
            self.lib.action_destroy(self.handle);raise
        self.port=self.http.server_port
        self.worker=threading.Thread(target=self.http.serve_forever,kwargs={'poll_interval':.05});self.worker.start()
        if realtime:
            self.clock=threading.Thread(target=self.run_clock);self.clock.start()
    def snapshot(self,i):
        out=(C.c_int*37)()
        if not self.lib.action_snapshot(self.handle,out,37): raise RuntimeError('snapshot failed')
        result={'version':1,'self':i,'accepted':self.accepted[i],'applied':self.applied[i],'state':list(out)}
        if self.wilderness:
            # Deterministic presentation clock, freezes while the server is offline.
            clock_tick=self.living.tick if self.living else out[0]
            minute=(360+clock_tick//20)%1440
            phase='day' if 420<=minute<1080 else 'dusk' if 1080<=minute<1200 else 'dawn' if 300<=minute<420 else 'night'
            weather=('clear','mist','overcast','mist')[(clock_tick//3600)%4]
            result['world']={'minute':minute,'phase':phase,'weather':weather}
            guards=(C.c_int*30)()
            if not self.lib.expedition_guards(self.handle,guards,30): raise RuntimeError('guard snapshot failed')
            result['guards']=[list(guards[j:j+10]) for j in range(0,30,10)]
        if self.living:result['living']=self.living.view(i)
        if self.continuous and self.journal:result['living']['worldId']=self.journal.world_id
        return result
    def apply_step(self,tick,seqs,values):
        before=self.snapshot(0)['state']
        if self.living:
            w=self.living
            if tick!=w.tick+1 or tick>WORLD_LIMIT:raise ValueError('Invalid world tick')
            if self.continuous:
                if not self.lib.action_step(self.handle,(C.c_int*12)(*values)):raise RuntimeError('Continuous world step failed')
                after=self.snapshot(0)['state']
                if after[0]!=tick:raise RuntimeError('Continuous world tick diverged')
                p=(C.c_int*17)()
                if not self.lib.action_continuous_progress(self.handle,p,17):raise RuntimeError('Continuous progress failed')
                w.observe_native(after,list(p))
            elif w.rest:
                if any(seqs) or any(values):raise ValueError('Input during world recovery')
                if w.step_rest():
                    new=self.lib.action_wilderness_create()
                    if not new:raise MemoryError('World respawn failed')
                    self.lib.action_destroy(self.handle);self.handle=new
            else:
                if w.terminal(before):raise ValueError('Missing recovery interval')
                if not self.lib.action_step(self.handle,(C.c_int*12)(*values)):raise RuntimeError('World step failed')
                after=self.snapshot(0)['state']
                if after[0]!=before[0]+1:raise RuntimeError('World step diverged')
                w.observe(after)
            w.tick=tick
        else:
            if before[1] or before[2] or before[0]+1!=tick:raise ValueError('Journal continued after terminal state')
            if not self.lib.action_step(self.handle,(C.c_int*12)(*values)):raise RuntimeError('Step failed')
            if self.snapshot(0)['state'][0]!=tick:raise RuntimeError('Journal replay diverged')
    def layout(self):
        out=(C.c_int*(12+self.width*self.height))()
        if not self.lib.action_layout(self.handle,out,len(out)): raise RuntimeError('layout failed')
        return {'width':out[0],'height':out[1],'spawn':list(out[2:4]),'bossHome':list(out[4:6]),'markers':[list(out[6:8]),list(out[8:10]),list(out[10:12])],'tiles':list(out[12:])}
    def nearby(self,i):
        # Server-owned interest area; /state remains unchanged for compatibility.
        snapshot=self.snapshot(i);s=snapshot['state']
        entities={0:s[6:16],1:s[16:26],2:s[26:37]}
        entities.update({3+j:g for j,g in enumerate(snapshot.get('guards',[])) if g[2]>0})
        for j in range(3,6):
            if j not in entities:self.grid.remove(j)
        for k,v in entities.items():
            x,y=v[:2];self.grid.update(k,(x,y,x,y))
        x,y=entities[i][:2];r=800
        bounds=(max(0,x-r),max(0,y-r),min(self.width*200-1,x+r),min(self.height*200-1,y+r))
        return {'version':1,'tick':self.living.tick if self.living else s[0],'self':i,'entities':[
            {'id':k,'values':entities[k]} for k in self.grid.near(bounds)]}
    def advance(self):
        with self.lock:
            if self.stop.is_set() or self.halted: return
            s=self.snapshot(0)['state']
            if self.living:
                if self.living.tick>=WORLD_LIMIT:return
                tick=self.living.tick+1
            else:
                if s[1] or s[2] or s[0]>=MAX_TICKS:return
                tick=s[0]+1
            values=[]
            seqs=[]
            for p in self.pending:
                values.extend(p[1] if p else [0]*6)
                seqs.append(p[0] if p else 0)
            try:
                if self.journal:self.journal.append(tick,seqs,values,self.applied)
                self.apply_step(tick,seqs,values)
                for i,seq in enumerate(seqs):
                    if seq:self.applied[i]=seq
                self.pending=[None,None]
            except BaseException:
                self.halted=True
                raise
    def run_clock(self):
        # Monotonic, no client-driven simulation and no unbounded catch-up.
        while not self.stop.wait(.05) and not self.halted: self.advance()
    def close(self):
        with self.lock:
            if self.stop.is_set(): return
            self.stop.set()
        self.http.shutdown();self.worker.join()
        if self.clock:self.clock.join()
        self.http.server_close()
        with self.lock:
            try:self.lib.action_destroy(self.handle);self.handle=None
            finally:
                if self.journal:self.journal.close()

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('library');p.add_argument('--port',type=int,default=8788);p.add_argument('--preview',type=__import__('pathlib').Path);p.add_argument('--wilderness',action='store_true');p.add_argument('--living',action='store_true');p.add_argument('--continuous',action='store_true');p.add_argument('--journal');p.add_argument('--identity-file',type=__import__('pathlib').Path);a=p.parse_args()
    identities=json.loads(a.identity_file.read_text(encoding='utf-8'))['tokens'] if a.identity_file else None
    z=Zone(a.library,port=a.port,preview=a.preview.read_bytes() if a.preview else None,wilderness=a.wilderness,journal_path=a.journal,identity_tokens=identities,living=a.living,continuous=a.continuous)
    try:
        print(json.dumps({'port':z.port,'tokens':z.tokens}),flush=True) # local operator only; keep private
        z.stop.wait()
    except KeyboardInterrupt: pass
    finally:z.close()
