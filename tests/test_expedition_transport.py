"""Local preview transport, using the actual compiled C++ encounter."""
import http.client,json,pathlib,re,sys,threading
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'tools'))
from expedition_preview import serve

game,server=serve(pathlib.Path(sys.argv[1]).resolve());thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
n=0
def check(ok,description):
    global n;n+=1
    if not ok:raise AssertionError(description)
conn=http.client.HTTPConnection('127.0.0.1',server.server_port,timeout=4)
def request(path,body=None,headers=None):
    conn.request('GET' if body is None else 'POST',path,None if body is None else json.dumps(body),headers or {});r=conn.getresponse();return r.status,r.read()
try:
    status,page=request('/');check(status==200 and b'THE THREE ALTARS' in page,'preview page');token=re.search(rb"const token='([^']+)'",page).group(1).decode()
    h={'Content-Type':'application/json','X-Playtest':token}
    check(request('/state',[],{'Content-Type':'application/json'})[0]==403,'token required')
    check(request('/state',[],dict(h,Host='example.invalid'))[0]==403,'loopback host required')
    check(request('/state',[],h)[0]==200,'state available')
    status,raw=request('/step',[1,0,0,0,0,0],h);s=json.loads(raw);check(status==200 and s['state'][6]==616 and s['state'][5]==1,'native solo movement')
    check(request('/step',[2,0,0,0,0,0],h)[0]==400,'invalid input rejected')
    check(request('/step',[True,0,0,0,0,0],h)[0]==400,'boolean input rejected')
    check(request('/other',[],h)[0]==404,'unknown route')
    status,raw=request('/reset',[],h);check(status==200 and json.loads(raw)['state'][0]==0,'reset')
    print(f'{n} preview transport checks passed')
finally:conn.close();server.shutdown();thread.join();server.server_close();game.close()
