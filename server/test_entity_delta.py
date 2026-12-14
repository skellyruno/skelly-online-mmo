import http.client
import json
import sys
import unittest
from entity_delta import EntityDelta
from action_zone import Zone

class DeltaTests(unittest.TestCase):
    def test_loss_removal_and_resync(self):
        d=EntityDelta(3)
        a=d.update(0,[{'id':0,'values':[0,0]},{'id':1,'values':[1,0]}]);self.assertTrue(a['full'])
        b=d.update(1,[{'id':0,'values':[1,1]}],a['cursor']);self.assertEqual(b['remove'],[1]);self.assertEqual(b['upsert'],[{'id':0,'values':[1,1]}])
        c=d.update(2,[{'id':0,'values':[2,2]},{'id':2,'values':[8,8]}],a['cursor']);self.assertEqual(c['remove'],[1]);self.assertEqual(len(c['upsert']),2)
        still=d.update(3,[{'id':0,'values':[2,2]},{'id':2,'values':[8,8]}],c['cursor']);self.assertEqual(still['cursor'],c['cursor']);self.assertEqual(still['upsert'],[])
        d.update(4,[{'id':0,'values':[3,3]}],c['cursor']);expired=d.update(5,[{'id':0,'values':[4,4]}],a['cursor']);self.assertTrue(expired['full']);self.assertEqual(len(d.history),3)
        other=EntityDelta().update(0,[],expired['cursor']);self.assertTrue(other['full'])
    def test_http(self):
        z=Zone(LIB,realtime=False);con=http.client.HTTPConnection('127.0.0.1',z.port,timeout=3)
        def req(path='/entities',i=0,body=None,auth=True):
            h={'Authorization':'Bearer '+(z.tokens[i] if auth else 'x'*43)}
            if body is not None:h['Content-Type']='application/json'
            con.request('GET' if body is None else 'POST',path,json.dumps(body) if body is not None else None,h);r=con.getresponse();return r.status,json.loads(r.read())
        try:
            self.assertEqual(req(auth=False)[0],401)
            _,a=req();self.assertTrue(a['full']);self.assertEqual([v['id'] for v in a['upsert']],[0,1])
            _,other=req('/entities?since='+a['cursor'],1);self.assertTrue(other['full']);self.assertNotEqual(other['cursor'],a['cursor'])
            self.assertEqual(req('/input',body={'sequence':1,'input':[1,0,0,0,0,0]})[0],200);z.advance()
            _,b=req('/entities?since='+a['cursor']);self.assertFalse(b['full']);self.assertEqual([v['id'] for v in b['upsert']],[0]);self.assertEqual(b['upsert'][0]['values'][0],616)
            _,repeat=req('/entities?since='+a['cursor']);self.assertEqual(repeat,b)
            _,quiet=req('/entities?since='+b['cursor']);self.assertEqual(quiet['upsert'],[]);self.assertEqual(quiet['remove'],[])
            self.assertEqual(req('/entities?since=bad')[0],404)
            print('Entity feed bytes:',len(json.dumps(a,separators=(',',':'))),len(json.dumps(b,separators=(',',':'))),len(json.dumps(quiet,separators=(',',':'))))
        finally:con.close();z.close()
if __name__=='__main__':
    LIB=sys.argv.pop(1);unittest.main(verbosity=2)
