"""Actual HTTP transport; deterministic server stepping for full encounter, real clock separately."""
import http.client
import json
import sys
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from action_zone import Zone

n=0
snapshots=[]
def check(ok,label):
    global n
    n+=1
    if not ok: raise AssertionError(label)

class Client:
    def __init__(self,z,i):
        self.conn=http.client.HTTPConnection('127.0.0.1',z.port,timeout=3)
        self.token=z.tokens[i];self.seq=0;self.i=i
    def request(self,path='/state',body=None,raw=None,token=None):
        headers={'Authorization':'Bearer '+(self.token if token is None else token)}
        data=None if body is None else json.dumps(body)
        if raw is not None:data=raw
        if data is not None:headers['Content-Type']='application/json'
        self.conn.request('POST' if data is not None else 'GET',path,data,headers)
        r=self.conn.getresponse();return r.status,json.loads(r.read())
    def send(self,v):
        self.seq+=1
        return self.request('/input',{'sequence':self.seq,'input':v})
    def state(self):
        status,s=self.request();check(status==200 and s['self']==self.i,'authenticated snapshot');snapshots.append(' '.join(map(str,[s['self'],s['accepted'],s['applied'],*s['state']])));return s
    def close(self):self.conn.close()

lib=sys.argv[1]
z=Zone(lib,realtime=False)
a,b=Client(z,0),Client(z,1)
zero=[0]*6
try:
    check(a.request(token='x'*43)[0]==401,'unknown token')
    status,near=a.request('/nearby');check(status==200 and [v['id'] for v in near['entities']]==[0,1],'AOI hides distant guardian')
    check(a.request('/nearby',token='x'*43)[0]==401,'AOI authenticated')
    check(a.request('/input',{'sequence':1,'input':zero,'player':1})[0]==400,'identity spoof')
    check(a.request('/input',{'sequence':1,'input':[3,0,0,0,0,0]})[0]==400,'range')
    check(a.request('/input',{'sequence':True,'input':zero})[0]==400,'boolean sequence')
    check(a.request('/input',raw='{"sequence":1,"sequence":2,"input":[0,0,0,0,0,0]}')[0]==400,'duplicate JSON key')
    check(a.send([1,0,0,0,0,0])[0]==200,'first input')
    check(a.request('/input',{'sequence':1,'input':zero})[0]==409,'replay pending')
    check(a.request('/input',{'sequence':2,'input':zero})[0]==429,'flood bounded')
    check(b.send(zero)[0]==200,'separate slot')
    z.advance();s=a.state();check(s['accepted']==s['applied']==1 and s['state'][6]==616,'authoritative move')
    check(s['state'][16]==600,'other identity not moved')
    z.advance();check(a.state()['state'][6]==616,'input expires')
    check(a.request('/input',{'sequence':1,'input':zero})[0]==409,'replay committed')
    with ThreadPoolExecutor(max_workers=2) as pool:
        def step(v1=zero,v2=zero):
            f=pool.submit(a.send,v1);g=pool.submit(b.send,v2)
            check(f.result()[0]==200 and g.result()[0]==200,'both commands accepted')
            z.advance()
            s=a.state();check(s['applied']==a.seq,'server application acknowledged');return s['state']
        def travel(x,y):
            goal=(x*200,y*200)
            for _ in range(1500):
                s=a.state()['state'];p=s[6:8];q=s[16:18]
                if all((v[0]-goal[0])**2+(v[1]-goal[1])**2<=400 for v in (p,q)):return
                def move(v):return [0 if abs(goal[0]-v[0])<=12 else (1 if goal[0]>v[0] else -1),0 if abs(goal[1]-v[1])<=12 else (1 if goal[1]>v[1] else -1),0,0,0,0]
                step(move(p),move(q))
            raise AssertionError('travel')
        for x,y in [(5,9),(5,3),(5,15),(12,15),(18,15),(18,9),(18,7),(19,7),(19,3),(18,3)]:
            travel(x,y);step([0,0,0,0,1,0],[0,0,0,0,1,0])
        s=a.state()['state'];check(s[10]==s[20]==7,'both fragments')
        travel(18,9)
        status,near=a.request('/nearby');check(status==200 and [v['id'] for v in near['entities']]==[0,1,2],'guardian enters interest area')
        s=step([0,0,0,0,0,1],zero);check(s[3]==0,'one player cannot Waltz')
        s=step(zero,[0,0,0,0,0,1]);check(s[3]==1,'independent cooperation')
        phases=set();warnings=False
        for _ in range(1500):
            s=a.state()['state'];phases.add(s[32]);warnings|=s[34]>0
            if s[1] or s[2]:break
            def combat(k):
                h=s[k:k+10];x,y=s[26:28];dx=x-h[0];dy=y-h[1]
                walk=dx*dx+dy*dy>410**2
                return [((dx>0)-(dx<0)) if walk else 0,((dy>0)-(dy<0)) if walk else 0,1,int(s[34]==1 and not h[6]),0,0]
            step(combat(6),combat(16))
        check(s[1]==1 and s[2]==0 and s[15]==s[25]==1,'victory, both contribution rewards')
        check(phases=={1,2,3} and warnings,'three phases and warnings')
        check(a.send(zero)[0]==409,'terminal cannot accept further inputs')
        t=s[0];z.advance();check(a.state()['state'][0]==t,'terminal cannot advance')
        check(b.state()['state']==a.state()['state'],'both clients same final state')
        print('HTTP campaign:',t,'fixed steps; phases',sorted(phases),'Waltzes',s[3])
finally:
    a.close();b.close();z.close()
if len(sys.argv)>2:
    subprocess.run([sys.argv[2],'--snapshots'],input='\n'.join(snapshots)+'\n',text=True,check=True)
z=Zone(lib,realtime=True);a=Client(z,0)
try:
    before=a.state()['state'][0];time.sleep(.24);after=a.state()['state'][0];check(after>=before+3,'clock advances independently')
    check(a.send([1,0,0,0,0,0])[0]==200,'live move accepted')
    time.sleep(.18);s=a.state();check(s['applied']==1 and s['state'][6]==616,'one live move only')
    time.sleep(.15);check(a.state()['state'][6]==616,'no stuck movement after silence')
finally:a.close();z.close()
print(n,'HTTP action checks passed')
