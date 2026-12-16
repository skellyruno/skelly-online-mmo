"""Lifecycle unit checks plus real native HTTP/journal recovery after defeat."""
import http.client,json,pathlib,secrets,sys,tempfile
from living_world import LivingWorld,LANDMARKS,VICTORY_REST,DEFEAT_REST
from action_zone import Zone

# Controlled native-snapshot fixtures qualify the progression rules independently.
w=LivingWorld()
s=[0]*37;s[0]=1;s[8]=s[18]=100;s[6:8]=[2000,3200];s[16:18]=[600,3200]
w.observe(s);w.observe(s)
assert w.view(0)['xp']==25 and w.view(1)['xp']==0
s[1]=1;s[14]=s[15]=1
w.observe(s)
assert w.view(0)['clears']==1 and w.view(0)['xp']==175 and w.view(1)['clears']==0
assert w.view(0)['loot'][0]['rarity']=='uncommon'
for _ in range(VICTORY_REST-1):assert not w.step_rest()
assert w.step_rest() and w.round==2 and w.view(0)['xp']==175
s[0]=2
for n in range(5):
    w.observe(s)
    for _ in range(VICTORY_REST):w.step_rest()
assert w.view(0)['clears']==6 and len(w.view(0)['loot'])==3 and not w.view(1)['loot']

# Exercise actual native movement, combat defeat, timed renewal and persisted discoveries.
with tempfile.TemporaryDirectory() as temp:
    path=pathlib.Path(temp)/'world.sqlite'
    tokens=[secrets.token_urlsafe(32),secrets.token_urlsafe(32)]
    def open_zone():return Zone(sys.argv[1],realtime=False,wilderness=True,journal_path=path,identity_tokens=tokens,living=True)
    z=open_zone();seq=[0,0]
    def req(i,body=None):
        c=http.client.HTTPConnection('127.0.0.1',z.port,timeout=3)
        try:
            h={'Authorization':'Bearer '+tokens[i]}
            if body is not None:h['Content-Type']='application/json'
            c.request('POST' if body is not None else 'GET','/input' if body is not None else '/state',None if body is None else json.dumps(body),h)
            r=c.getresponse();return r.status,json.loads(r.read())
        finally:c.close()
    def travel(x,y):
        for _ in range(450):
            v=z.snapshot(0)['state']
            if v[2]:return
            done=True
            for i in range(2):
                k=6+10*i
                dx=x*200-v[k];dy=y*200-v[k+1]
                a=0 if abs(dx)<=12 else (1 if dx>0 else -1)
                b=0 if abs(dy)<=12 else (1 if dy>0 else -1)
                if a or b:
                    done=False;seq[i]+=1
                    assert req(i,{'sequence':seq[i],'input':[a,b,0,0,0,0]})[0]==200
            if done:return
            z.advance()
        raise AssertionError('Wilderness travel did not complete')
    try:
        travel(10,16)
        assert req(0)[1]['living']['xp']==25
        travel(10,6)
        for _ in range(2500):
            if z.snapshot(0)['state'][2]:break
            z.advance()
        assert z.snapshot(0)['state'][2], 'Both players must fall to real native guard attacks'
        terminal=req(0)[1];assert terminal['living']['restTicks']==DEFEAT_REST and terminal['living']['clears']==0
        assert req(0,{'sequence':seq[0]+1,'input':[0]*6})[0]==409
        for _ in range(73):z.advance()
        before=[req(i)[1] for i in range(2)]
    finally:z.close()
    z=open_zone()
    try:
        assert [req(i)[1] for i in range(2)]==before
        for _ in range(DEFEAT_REST-73):z.advance()
        renewed=req(0)[1];assert renewed['living']['round']==2 and renewed['state'][0]==0
        assert renewed['state'][8]==renewed['state'][18]==100 and all(g[2]==g[3] for g in renewed['guards'])
        assert renewed['living']['xp']==before[0]['living']['xp'] and renewed['applied']==before[0]['applied']
        seq[0]+=1;assert req(0,{'sequence':seq[0],'input':[1,0,0,0,0,0]})[0]==200
        z.advance();assert req(0)[1]['living']['tick']==renewed['living']['tick']+1
    finally:z.close()
print('Living world: progression gates, unique discoveries, contribution loot, real defeat and renewal, recovery replay')
