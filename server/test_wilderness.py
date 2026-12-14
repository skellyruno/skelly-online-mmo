"""Real authenticated HTTP, optional native wilderness layout and enemy patrols."""
import http.client,json,sys
from action_zone import Zone
z=Zone(sys.argv[1],realtime=False,wilderness=True)
def req(path,i=0,body=None,token=None):
    c=http.client.HTTPConnection('127.0.0.1',z.port,timeout=3)
    try:
        h={'Authorization':'Bearer '+(z.tokens[i] if token is None else token)}
        if body is not None:h['Content-Type']='application/json'
        c.request('GET' if body is None else 'POST',path,None if body is None else json.dumps(body),h)
        r=c.getresponse();return r.status,json.loads(r.read())
    finally:c.close()
try:
    assert req('/layout',token='x'*43)[0]==401
    status,m=req('/layout');assert status==200 and m==req('/layout',1)[1]
    assert (m['width'],m['height'])==(43,33) and len(m['tiles'])==1419
    assert sum(m['tiles'])>1000
    a=req('/state')[1];assert len(a['state'])==37 and len(a['guards'])==3
    assert all(g[2]>0 for g in a['guards'])
    for _ in range(220):z.advance()
    b=req('/state',1)[1];assert b['self']==1 and b['state'][0]==220
    assert b['state'][26:28]!=a['state'][26:28] and b['guards'][0][:2]!=a['guards'][0][:2]
    assert req('/input',0,{'sequence':1,'input':[1,0,0,0,0,0]})[0]==200
    z.advance();c=req('/state')[1];assert c['state'][6]==a['state'][6]+16 and c['state'][16]==a['state'][16]
    assert c['state'][15]==c['state'][25]==0
    assert req('/nearby')[0]==200
    print('Wilderness: authenticated 43 x 33 map, independent movement, guard and boss patrols, no early rewards')
finally:z.close()
