"""Build dependency-free action trial client, served by the existing action zone."""
import argparse, json, pathlib, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from generate_geometry import generate
p=argparse.ArgumentParser(description=__doc__);p.add_argument('output',type=pathlib.Path);args=p.parse_args()
with tempfile.TemporaryDirectory() as temp:
    models={}
    for path in generate(pathlib.Path(temp)/'geometry').glob('*.obj'):
        v=[];f=[]
        for line in path.read_text(encoding='utf-8').splitlines():
            if line.startswith('v '):v.append([float(x) for x in line.split()[1:]])
            elif line.startswith('f '):f.append([int(x)-1 for x in line.split()[1:]])
        models[path.stem]={'v':v,'f':f}
    html=(ROOT/'web/action_trial.html').read_text(encoding='utf-8')
    for key,value in [('WORLD3D',(ROOT/'web/world3d.js').read_text(encoding='utf-8')),('TRIAL_JS',(ROOT/'web/action_trial.js').read_text(encoding='utf-8')),('ASSETS',json.dumps(models,separators=(',',':')))]:html=html.replace('/*'+key+'*/',value)
    args.output.write_text(html,encoding='utf-8')
