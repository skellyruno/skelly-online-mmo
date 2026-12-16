"""Recovery, durable exact C++ state and authenticated sequence continuity."""
import http.client,json,pathlib,secrets,sqlite3,sys,tempfile,time
from contextlib import closing
from action_zone import Zone
from action_journal import Journal
lib=sys.argv[1]
with tempfile.TemporaryDirectory() as temp:
    path=pathlib.Path(temp)/'world.sqlite'
    tokens=[secrets.token_urlsafe(32),secrets.token_urlsafe(32)]
    def open_zone():return Zone(lib,realtime=False,wilderness=True,journal_path=path,identity_tokens=tokens)
    z=open_zone()
    def req(i=0,body=None,token=None):
        c=http.client.HTTPConnection('127.0.0.1',z.port,timeout=3)
        try:
            h={'Authorization':'Bearer '+(tokens[i] if token is None else token)}
            if body is not None:h['Content-Type']='application/json'
            c.request('POST' if body else 'GET','/input' if body else '/state',json.dumps(body) if body else None,h)
            r=c.getresponse();return r.status,json.loads(r.read())
        finally:c.close()
    try:
        try:
            duplicate=open_zone()
        except sqlite3.OperationalError:pass
        else:duplicate.close();raise AssertionError('Concurrent writer admitted')
        for tick in range(1,231):
            if tick<=20:
                assert req(0,{'sequence':tick,'input':[1,0,0,0,0,0]})[0]==200
                assert req(1,{'sequence':tick,'input':[0,1,0,0,0,0]})[0]==200
            z.advance()
        expected=[req(i)[1] for i in range(2)]
        assert expected[0]['state'][0]==230 and expected[0]['applied']==20
        assert expected[0]['world']==expected[1]['world']
    finally:z.close()
    z=open_zone()
    try:
        assert [req(i)[1] for i in range(2)]==expected
        assert req(0,{'sequence':20,'input':[0]*6})[0]==409
        assert req(0,{'sequence':21,'input':[0]*6})[0]==200
        z.advance()
        assert req()[1]['applied']==21
        assert req(token='x'*43)[0]==401
    finally:z.close()
    z=Zone(lib,realtime=True,wilderness=True,journal_path=path,identity_tokens=tokens)
    try:
        start=req()[1]['state'][0]
        deadline=time.monotonic()+3
        while req()[1]['state'][0]<start+3 and time.monotonic()<deadline:time.sleep(.05)
        assert req()[1]['state'][0]>=start+3 and not z.halted
    finally:z.close()
    try:
        bad=Zone(lib,realtime=False,wilderness=True,journal_path=path,identity_tokens=tokens[::-1])
    except ValueError:pass
    else:bad.close();raise AssertionError('Identity mismatch accepted')
    with closing(sqlite3.connect(path)) as db:
        with db:db.execute('DELETE FROM ticks WHERE tick=100')
    try:bad=open_zone()
    except ValueError:pass
    else:bad.close();raise AssertionError('Journal gap accepted')
print('Action journal: exact restart replay, patrol/clock recovery, sequence continuity, writer isolation, credential binding, corrupt journal rejection')
