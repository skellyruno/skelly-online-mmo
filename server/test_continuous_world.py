"""Native HTTP continuous mode plus persistent replay and loot accounting."""
import http.client,json,pathlib,secrets,sys,tempfile
from action_zone import Zone
from living_world import ContinuousWorld

# Independent ledger fixture: same native totals cannot award twice.
w=ContinuousWorld();s=[0]*37;s[8]=s[18]=100
p=[0]*17;p[8]=1
w.observe_native(s,p);w.observe_native(s,p)
assert w.xp==[20,0] and sum(w.materials[0].values())==1 and not w.materials[1]
p[0]=1;p[6]=1;p[7]=2
w.observe_native(s,p);w.observe_native(s,p)
assert w.xp==[170,0] and w.view(0)['attackBonus']==2 and w.view(1)['attackBonus']==0

with tempfile.TemporaryDirectory() as temp:
    path=pathlib.Path(temp)/'continuous.sqlite'
    tokens=[secrets.token_urlsafe(32),secrets.token_urlsafe(32)]
    def open_zone():return Zone(sys.argv[1],realtime=False,wilderness=True,journal_path=path,identity_tokens=tokens,living=True,continuous=True)
    z=open_zone();seq=0
    def req(i=0,body=None):
        c=http.client.HTTPConnection('127.0.0.1',z.port,timeout=3)
        try:
            h={'Authorization':'Bearer '+tokens[i]}
            if body is not None:h['Content-Type']='application/json'
            c.request('POST' if body is not None else 'GET','/input' if body is not None else '/state',None if body is None else json.dumps(body),h)
            r=c.getresponse();return r.status,json.loads(r.read())
        finally:c.close()
    try:
        # Move one hero across the central road, then approach and attack the first shrine guard.
        def advance(v):
            global seq
            seq+=1
            assert req(0,{'sequence':seq,'input':v})[0]==200
            z.advance()
        def travel(x,y):
            for _ in range(450):
                a=z.snapshot(0)['state'];dx=x*200-a[6];dy=y*200-a[7]
                if abs(dx)<=12 and abs(dy)<=12:return
                advance([0 if abs(dx)<=12 else (1 if dx>0 else -1),0 if abs(dy)<=12 else (1 if dy>0 else -1),0,0,0,0])
            raise AssertionError('travel failed')
        travel(10,16);travel(10,8)
        for _ in range(500):
            a=z.snapshot(0);g=a['guards'][0];v=a['state']
            if a['living']['guardKills'][0]:break
            dx=g[0]-v[6];dy=g[1]-v[7];far=dx*dx+dy*dy>380**2
            advance([(1 if dx>0 else -1) if far else 0,(1 if dy>0 else -1) if far else 0,1,int(g[4]==2 and g[5]==1),0,0])
        a=req()[1];assert a['living']['guardKills'][0]==1 and a['guards'][0][2]==0
        assert a['living']['guardRest'][0]>0 and req(1)[1]['living']['guardKills']==[0,0,0]
        for _ in range(70):z.advance()
        before=[req(i)[1] for i in range(2)]
    finally:z.close()
    z=open_zone()
    try:
        assert [req(i)[1] for i in range(2)]==before
        for _ in range(before[0]['living']['guardRest'][0]):z.advance()
        after=req()[1]
        assert after['guards'][0][2]>0 and after['living']['guardKills'][0]==1
        assert after['living']['materials']==before[0]['living']['materials']
        assert after['state'][16:18]==before[0]['state'][16:18]
        assert after['state'][0]>before[0]['state'][0] and after['living']['round']==1
    finally:z.close()
print('Continuous world: native kill, peer isolation, independent renewal, exact persistent replay and nonduplicate loot')
