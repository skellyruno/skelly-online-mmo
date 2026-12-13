"""Build a dependency-free offline HTML client from the native C++ rules."""
import argparse, base64, pathlib, subprocess, tempfile, json, sys
root = pathlib.Path(__file__).resolve().parents[1]
p = argparse.ArgumentParser()
p.add_argument('output', type=pathlib.Path)
p.add_argument('--clang', default='clang++')
p.add_argument('--private-story', type=pathlib.Path)
a = p.parse_args()
with tempfile.TemporaryDirectory() as d:
    wasm=pathlib.Path(d)/'awakening.wasm'
    exports=['__wasm_call_ctors','reset','act','state','tile','marker']
    subprocess.run([a.clang,'--target=wasm32','-std=c++17','-O2','-ffreestanding','-fno-exceptions','-fno-rtti','-fno-builtin','-nostdlib','-I'+str(root/'Source/SkellyOnline/Public'),str(root/'web/bridge.cpp'),'-Wl,--no-entry',*['-Wl,--export='+x for x in exports],'-o',str(wasm)],check=True)
    subprocess.run(['node',str(root/'web/test_campaign.cjs'),str(wasm)],check=True)
    html=(root/'web/awakening.html').read_text().replace('/*WASM*/',base64.b64encode(wasm.read_bytes()).decode())
    sys.path.insert(0,str(root/'scripts'))
    from generate_geometry import generate
    models={}
    for path in generate(pathlib.Path(d)/'geometry').glob('*.obj'):
        v=[]; f=[]
        for line in path.read_text().splitlines():
            if line.startswith('v '): v.append([float(x) for x in line.split()[1:]])
            elif line.startswith('f '): f.append([int(x)-1 for x in line.split()[1:]])
        models[path.stem]={'v':v,'f':f}
    html=html.replace('/*WORLD3D*/',(root/'web/world3d.js').read_text()).replace('/*ASSETS3D*/',json.dumps(models,separators=(',',':')))
    if a.private_story:
        story=json.loads(a.private_story.read_text())
        assert len(story)==3 and all(isinstance(x.get(k),str) for x in story for k in ('title','sub','guide','intro','done'))
        begin=html.index('/*STORY*/');end=html.index('/*ENDSTORY*/')+len('/*ENDSTORY*/')
        html=html[:begin]+json.dumps(story,ensure_ascii=True).replace('<','\\u003c')+html[end:]
    a.output.write_text(html,encoding='utf-8')
