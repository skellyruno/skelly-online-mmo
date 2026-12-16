"""Network layout and page delivery regression, no browser dependency."""
import http.client, json, pathlib, sys
from action_zone import Zone
page=b'<!doctype html><title>Cooperative trial</title>'
z=Zone(sys.argv[1],realtime=False,preview=page)
n=0
def check(x):
    global n;n+=1;assert x

def get(path,token=None,host=None):
    c=http.client.HTTPConnection('127.0.0.1',z.port,timeout=3)
    try:
        h={}
        if token is not None:h['Authorization']='Bearer '+token
        if host is not None:h['Host']=host
        c.request('GET',path,headers=h);r=c.getresponse();return r.status,dict(r.getheaders()),r.read()
    finally:c.close()
try:
    status,headers,body=get('/play');check(status==200);check(body==page);check(headers['Cache-Control']=='no-store');check("connect-src 'self'" in headers['Content-Security-Policy']);check(all(t.encode() not in body for t in z.tokens));check(get('/play',host='untrusted.invalid')[0]==403)
    check(get('/layout')[0]==401);check(get('/layout','x'*43)[0]==401);check(get('/layout',z.tokens[0],host='untrusted.invalid')[0]==403)
    a=json.loads(get('/layout',z.tokens[0])[2]);b=json.loads(get('/layout',z.tokens[1])[2]);check(a==b);check((a['width'],a['height'])==(25,19));check(len(a['tiles'])==475 and sum(a['tiles'])==379);check(a['spawn']==[3,9]);check(a['bossHome']==[20,9]);check(a['markers']==[[5,3],[12,15],[18,3]])
    seen={tuple(a['spawn'])};queue=list(seen)
    for x,y in queue:
        for p in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]:
            if 0<=p[0]<25 and 0<=p[1]<19 and a['tiles'][p[1]*25+p[0]] and p not in seen:seen.add(p);queue.append(p)
    check(len(seen)==379);check(all(tuple(p) in seen for p in [a['bossHome'],*a['markers']]));check(get('/state',z.tokens[0])[0]==200)
finally:z.close()
print(n,'action map and page transport checks passed')
