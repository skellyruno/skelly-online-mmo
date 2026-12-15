"""Compile the same native encounter source to a self-contained offline preview."""
import argparse, base64, json, pathlib, subprocess, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from generate_geometry import generate
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('output',type=pathlib.Path);p.add_argument('--clang',default='clang++');p.add_argument('--wasm',type=pathlib.Path);p.add_argument('--candidate-pack',type=pathlib.Path,help='Optional private R44 candidate ZIP');p.add_argument('--manual',action='store_true');p.add_argument('--private-art-dir',type=pathlib.Path,help='Optional local supplied JPG artwork; not redistributed by default');args=p.parse_args()
art={}
if args.private_art_dir:
    for key in ('skel_portrait','keeper_portrait','skybox_vista','lantern_woods'):
        data=(args.private_art_dir/(key+'.jpg')).read_bytes()
        if len(data)>2_000_000 or not data.startswith(b'\xff\xd8') or not data.endswith(b'\xff\xd9'):raise ValueError('Invalid private JPEG: '+key)
        art[key]='data:image/jpeg;base64,'+base64.b64encode(data).decode('ascii')
with tempfile.TemporaryDirectory() as tmp:
    folder=pathlib.Path(tmp);wasm=args.wasm or folder/'expedition.wasm'
    exports=['__wasm_call_ctors','action_buffer','expedition_resonant_create','expedition_resonant_step','action_snapshot','expedition_layout','expedition_guards','expedition_resonance','expedition_cultivation']
    subprocess.run([args.clang,'--target=wasm32','-std=c++17','-O2','-ffreestanding','-fno-exceptions','-fno-rtti','-fno-builtin','-nostdlib','-I'+str(ROOT/'Source/SkellyOnline/Public'),str(ROOT/'server/action_bridge.cpp'),'-Wl,--no-entry','-Wl,-z,stack-size=262144',*['-Wl,--export='+x for x in exports],'-o',str(wasm)],check=True)
    models={}
    for path in generate(folder/'geometry').glob('*.obj'):
        v=[];f=[]
        for line in path.read_text(encoding='utf-8').splitlines():
            if line.startswith('v '):v.append([float(x) for x in line.split()[1:]])
            elif line.startswith('f '):f.append([int(x)-1 for x in line.split()[1:]])
        models[path.stem]={'v':v,'f':f}
    page=(ROOT/'web/expedition.html').read_text(encoding='utf-8')
    if args.candidate_pack:
        sys.path.insert(0,str(ROOT/'tools'));from build_candidate_pack import build
        pack='globalThis.SKELL_CANDIDATES='+json.dumps(build(args.candidate_pack),separators=(',',':'))+';'
        page=page.replace('<script>/*WORLD3D*/</script>','<script>'+pack+'</script><script>'+(ROOT/'web/asset_renderer.js').read_text(encoding='utf-8')+'</script><script>/*WORLD3D*/</script>')
    for key,value in [('ONLINE_JS',(ROOT/'web/online_town.js').read_text(encoding='utf-8')),('GOTHIC_CSS',(ROOT/'web/gothic_hud.css').read_text(encoding='utf-8')),('GOTHIC_JS',(ROOT/'web/gothic_hud.js').read_text(encoding='utf-8')),('PRIVATE_ART',json.dumps(art,separators=(',',':'))),('WORLD3D',(ROOT/'web/world3d.js').read_text(encoding='utf-8')),('SETTLEMENT_JS',(ROOT/'web/settlement.js').read_text(encoding='utf-8')),('OFFLINE_JS',(ROOT/'web/expedition_offline.js').read_text(encoding='utf-8')),('EXPEDITION_WASM',base64.b64encode(wasm.read_bytes()).decode('ascii')),('LAYOUT','null'),('ASSETS',json.dumps(models,separators=(',',':'))),('TOKEN',''),('MANUAL',json.dumps(args.manual)),('THIRD_PARTY_NOTICES','\n'.join((ROOT/'THIRD_PARTY'/n).read_text(encoding='utf-8') for n in ['BitCraft-Apache-2.0.txt','BitCraft-NOTICE.txt','Reldens-MIT.txt','SimonDev-MIT.txt']).replace('--','—'))]:page=page.replace('/*'+key+'*/',value)
    args.output.write_text(page,encoding='utf-8')
