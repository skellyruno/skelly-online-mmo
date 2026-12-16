#!/usr/bin/env python3
"""Restore R3 private runtime from the exact R71 bounded pack and audited overlay."""
import argparse,base64,hashlib,json,pathlib
P='globalThis.SKELL_CANDIDATES='
def sha(b):return hashlib.sha256(b).hexdigest()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('baseline',type=pathlib.Path);p.add_argument('overlay',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);a=p.parse_args();m=json.loads((a.overlay/'overlay.json').read_text());raw=a.baseline.read_bytes();assert sha(raw)==m['baselineSha256'],'Wrong baseline pack';s=raw.decode().strip();assert s.startswith(P) and s.endswith(';');pack=json.loads(s[len(P):-1]);assert not a.output.exists(),'Refusing to overwrite runtime';
 for k,d in m['models'].items():
  assert k.replace('-','').replace('_','').isalnum();b=(a.overlay/(k+'.glb')).read_bytes();assert sha(b)==d and b[:4]==b'glTF';pack['models'][k]=base64.b64encode(b).decode()
 pack['qualification']=m['qualification'];out=(P+json.dumps(pack,separators=(',',':'))+';').encode();assert sha(out)==m['resultSha256'],'Exact runtime mismatch';assert len(out)<126*1024*1024;a.output.write_bytes(out);print('Verified exact R3 runtime:',len(pack['models']),'models;',len(pack['audio']),'audio entries')
if __name__=='__main__':main()
