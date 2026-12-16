import json, pathlib, subprocess, sys, tempfile
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'tools'))
from compile_action_layout import compile_draft

def main():
    atlas=json.loads(subprocess.check_output([sys.argv[1]],text=True));r=atlas['regions'][1]
    data={'version':1,'draft':True,'tileSizeCm':200,'width':13,'height':9,'region':r}
    out=compile_draft(data);assert out.startswith('SKMAP1\n13 9 120\n')
    with tempfile.TemporaryDirectory() as d:
        p=pathlib.Path(d)/'layout.skmap';p.write_text(out);subprocess.run([sys.argv[2],str(p)],check=True)
    for patch in ({'version':True},{'width':65},{'tileSizeCm':100},{'draft':False}):
        try:compile_draft({**data,**patch});raise AssertionError('invalid metadata accepted')
        except ValueError:pass
    for patch in ({'guardianHP':True},{'objectives':[]},{'spawn':r['guardian']},{'rows':['#']*9}):
        try:compile_draft({**data,'region':{**r,**patch}});raise AssertionError('invalid region accepted')
        except ValueError:pass
    print('World Foundry -> native action-map pipeline and 8 malformed cases passed')
if __name__=='__main__':main()
