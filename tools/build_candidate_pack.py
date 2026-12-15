"""Optional private R44 pack; verify each input against its manifest, do not publish asset bytes."""
import base64,hashlib,json,pathlib,zipfile,sys

def build(source):
    with zipfile.ZipFile(source) as z:
        manifest=json.loads(z.read('manifest.json')); table={v['path']:v for v in manifest['files']}
        def get(p):
            b=z.read(p); row=table[p]; assert len(b)==row['bytes'] and hashlib.sha256(b).hexdigest()==row['sha256'],p
            return base64.b64encode(b).decode('ascii')
        models={};audio={}
        for robe in ['Ash','Crimson','Verdant']:models['returned-'+robe.lower()]=get('Candidates/characters/Returned/Returned_'+robe+'.glb')
        # Shared low-detail base for ash only; preserve color identity of other robes.
        models['returned-ash-low']=get('Candidates/characters/Returned/Returned_LOD1.glb')
        for p in table:
            if p.endswith('_LOD0.glb') and p.split('/')[1] in ['masters','enemies','summons']:
                name=p.split('/')[2];models[name]=get(p);models[name+'-low']=get(p.replace('_LOD0','_LOD1'))
            if p.endswith('.glb') and '/familiars/' in p:models[pathlib.Path(p).stem.lower()]=get(p)
            if p.endswith('.glb') and p.split('/')[1]=='environment' and pathlib.Path(p).stem in ['gothic_fluted_pillar','gothic_pointed_archway','gothic_wall_lancet','archive_bookshelf','catacomb_sarcophagus','gothic_floor_tile','gothic_lantern_post','archive_lectern','catacomb_ritual_brazier','ritual_dais_floor','gothic_ribbed_vault','hollowwood_gnarled_tree','graveyard_headstone','ruined_causeway_arch']:models[pathlib.Path(p).stem]=get(p)
            if p.endswith('.wav') and ('/spells/' in p or '/summons/' in p):audio[p.split('Candidates/audio/')[1].removesuffix('.wav')]=get(p)
        return {'models':models,'audio':audio,'source':manifest['release']}
if __name__=='__main__':
    pathlib.Path(sys.argv[2]).write_text('globalThis.SKELL_CANDIDATES='+json.dumps(build(sys.argv[1]),separators=(',',':'))+';\n',encoding='utf-8')
