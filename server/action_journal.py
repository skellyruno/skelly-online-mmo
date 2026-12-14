"""Opt-in local fixed-step journal. No credentials or untrusted snapshots stored.
Each applied input batch is durable before publication. One writer per database.
Rules binary and operator-provisioned identity slots must match on recovery.
"""
import hashlib
import json
import pathlib
import sqlite3
import uuid

LIMIT = 72000
ZERO = [0] * 6

def validate(seqs, values, previous):
    if len(seqs)!=2 or len(values)!=12:
        raise ValueError('Invalid action journal shape')
    for i,seq in enumerate(seqs):
        v=values[6*i:6*i+6]
        if type(seq) is not int or not 0<=seq<=2147483647 or (seq and seq<=previous[i]):
            raise ValueError('Invalid journal sequence')
        if any(type(x) is not int for x in v) or any(x not in (-1,0,1) for x in v[:2]) or any(x not in (0,1) for x in v[2:]) or (not seq and v!=ZERO):
            raise ValueError('Invalid journal input')

class Journal:
    def __init__(self,path,library,tokens,*,living=False,continuous=False):
        self.limit=1728000 if living else LIMIT
        path=pathlib.Path(path).resolve()
        if path.exists() and path.stat().st_nlink!=1:
            raise ValueError('Hard-linked journal unsupported')
        self.lock=sqlite3.connect(str(path)+'.writer-lock',timeout=0,isolation_level=None)
        self.db=None
        try:
            self.lock.execute('BEGIN IMMEDIATE')
            self.db=sqlite3.connect(path,timeout=0,isolation_level=None,check_same_thread=False)
            self.db.execute('PRAGMA journal_mode=WAL')
            self.db.execute('PRAGMA synchronous=FULL')
            digest=hashlib.sha256()
            with open(library,'rb') as f:
                for chunk in iter(lambda:f.read(1048576),b''):digest.update(chunk)
            identity=json.dumps([hashlib.sha256(t.encode('ascii')).hexdigest() for t in tokens])
            signature=('hollowwood-continuous-v1:' if continuous else 'hollowwood-living-v1:' if living else 'hollowwood-v1:')+digest.hexdigest()+':'+identity
            self.db.executescript('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY,v TEXT NOT NULL); CREATE TABLE IF NOT EXISTS ticks (tick INTEGER PRIMARY KEY, seq0 INTEGER NOT NULL, seq1 INTEGER NOT NULL, inputs TEXT NOT NULL);')
            self.db.execute('INSERT OR IGNORE INTO meta VALUES (?,?)',('signature',signature))
            if self.db.execute('SELECT v FROM meta WHERE k=?',('signature',)).fetchone()!=(signature,):
                raise ValueError('Journal rules or identities changed; preserve and migrate explicitly')
            self.db.execute('INSERT OR IGNORE INTO meta VALUES (?,?)',('world_id',uuid.uuid4().hex))
            self.world_id=self.db.execute('SELECT v FROM meta WHERE k=?',('world_id',)).fetchone()[0]
            if not isinstance(self.world_id,str) or len(self.world_id)!=32 or any(c not in '0123456789abcdef' for c in self.world_id):raise ValueError('Invalid world identity')
        except BaseException:
            self.close()
            raise
    def replay(self):
        previous=[0,0]
        expected=1
        for tick,a,b,raw in self.db.execute('SELECT tick,seq0,seq1,inputs FROM ticks ORDER BY tick'):
            if tick!=expected or tick>self.limit or len(raw)>128:
                raise ValueError('Invalid journal tick')
            values=json.loads(raw)
            if not isinstance(values,list):raise ValueError('Invalid journal payload')
            seqs=[a,b]
            validate(seqs,values,previous)
            for i,seq in enumerate(seqs):
                if seq:previous[i]=seq
            yield tick,seqs,values
            expected+=1
    def append(self,tick,seqs,values,previous):
        validate(seqs,values,previous)
        if not 1<=tick<=self.limit:raise ValueError('Journal exhausted')
        self.db.execute('INSERT INTO ticks VALUES (?,?,?,?)',(tick,*seqs,json.dumps(values,separators=(',',':'))))
    def close(self):
        try:
            if self.db is not None:self.db.close();self.db=None
        finally:
            self.lock.close()
