"""Compile the same native encounter source to a self-contained offline preview."""
import argparse, base64, json, pathlib, subprocess, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from generate_geometry import generate
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('output',type=pathlib.Path);p.add_argument('--clang',default='clang++');p.add_argument('--wasm',type=pathlib.Path);p.add_argument('--candidate-pack',type=pathlib.Path,help='Optional private R44 candidate ZIP');p.add_argument('--runtime-pack',type=pathlib.Path,help='Verified or mixed recovery runtime pack');p.add_argument('--allow-partial-pack',action='store_true');p.add_argument('--manual',action='store_true');p.add_argument('--private-art-dir',type=pathlib.Path,help='Optional local supplied JPG artwork; not redistributed by default');args=p.parse_args()
if args.runtime_pack and args.candidate_pack: p.error('Choose one asset pack')
if args.allow_partial_pack and not args.runtime_pack: p.error('--allow-partial-pack requires --runtime-pack')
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
    pack_script=''
    if args.runtime_pack:
        raw=args.runtime_pack.read_text(encoding='utf-8').strip();prefix='globalThis.SKELL_CANDIDATES='
        if not raw.startswith(prefix) or not raw.endswith(';'): raise ValueError('Invalid runtime pack wrapper')
        data=json.loads(raw[len(prefix):-1]); models_pack=data.get('models'); audio_pack=data.get('audio')
        if not isinstance(models_pack,dict) or not isinstance(audio_pack,dict): raise ValueError('Invalid runtime pack schema')
        partial=data.get('qualification',{}).get('partial') or len(models_pack)<71
        if partial and not args.allow_partial_pack: raise ValueError('Partial runtime pack requires --allow-partial-pack')
        if partial:
            print('WARNING: partial development preview; missing models use procedural fallback',file=sys.stderr)
            page=page.replace('</title>',' — partial asset preview</title>',1).replace('<body>','<body><div role="status" style="position:fixed;bottom:3px;left:4px;z-index:100;pointer-events:none;background:#161c20;color:#f2d79d;padding:3px 6px;font:10px system-ui">R73 DEVELOPMENT PREVIEW · PARTIAL ASSETS</div>',1)
        for id,value in models_pack.items():
            if isinstance(value,dict): value=value['glbBase64'];models_pack[id]=value
            b=base64.b64decode(value,validate=True)
            if len(b)<12 or b[:4]!=b'glTF' or int.from_bytes(b[4:8],'little')!=2 or int.from_bytes(b[8:12],'little')!=len(b):raise ValueError('Invalid GLB: '+id)
        pack=prefix+json.dumps(data,separators=(',',':')).replace('<','\\u003c')+';'
        pack_script='<script>'+pack+'</script><script>'+(ROOT/'web/asset_renderer.js').read_text(encoding='utf-8')+'</script>'
    if args.candidate_pack:
        sys.path.insert(0,str(ROOT/'tools'));from build_candidate_pack import build
        pack='globalThis.SKELL_CANDIDATES='+json.dumps(build(args.candidate_pack),separators=(',',':'))+';'
        pack_script='<script>'+pack+'</script><script>'+(ROOT/'web/asset_renderer.js').read_text(encoding='utf-8')+'</script>'
    if page.count('<script>/*WORLD3D*/</script>')!=1: raise ValueError('Unexpected renderer marker')
    page=page.replace('<script>/*WORLD3D*/</script>','<!-- R71_ASSET_INSERT --> <script>/*WORLD3D*/</script>',1)
    for key,value in [('R70_LIVE_CSS','\n'.join((ROOT/'web'/n).read_text(encoding='utf-8') for n in ['sovereign_cards_live.css','sovereign_hud.css','grimoire_book.css','sovereign_arena_live.css'])),('R70_LIVE_JS','\n'.join((ROOT/'web'/n).read_text(encoding='utf-8') for n in ['sovereign_hud.js','sovereign_live.js','grimoire_book.js','sovereign_arena_live.js'])),('ONLINE_JS',(ROOT/'web/online_town.js').read_text(encoding='utf-8')),('GOTHIC_CSS',(ROOT/'web/gothic_hud.css').read_text(encoding='utf-8')),('GOTHIC_JS',(ROOT/'web/gothic_hud.js').read_text(encoding='utf-8')),('PRIVATE_ART',json.dumps(art,separators=(',',':'))),('WORLD3D',(ROOT/'web/world3d.js').read_text(encoding='utf-8')),('SETTLEMENT_JS',(ROOT/'web/settlement.js').read_text(encoding='utf-8')),('OFFLINE_JS',(ROOT/'web/expedition_offline.js').read_text(encoding='utf-8')),('EXPEDITION_WASM',base64.b64encode(wasm.read_bytes()).decode('ascii')),('LAYOUT','null'),('ASSETS',json.dumps(models,separators=(',',':'))),('TOKEN',''),('MANUAL',json.dumps(args.manual)),('THIRD_PARTY_NOTICES','\n'.join((ROOT/'THIRD_PARTY'/n).read_text(encoding='utf-8') for n in ['BitCraft-Apache-2.0.txt','BitCraft-NOTICE.txt','Reldens-MIT.txt','SimonDev-MIT.txt']).replace('--','—'))]:page=page.replace('/*'+key+'*/',value)
    marker='<!-- R71_ASSET_INSERT -->';before,sep,after=page.partition(marker)
    if not sep: raise ValueError('Missing asset insertion point')
    chunks=[x.encode('utf-8') for x in (before,pack_script,after)]
    if sum(map(len,chunks))>128*1024*1024: raise ValueError('Preview exceeds local server cap; use bounded runtime profile')
    with args.output.open('wb') as f:
        for chunk in chunks:f.write(chunk)
