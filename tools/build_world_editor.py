"""Generate offline draft world editor from the authoritative C++ exporter."""
import argparse, json, pathlib, subprocess
p=argparse.ArgumentParser();p.add_argument('exporter');p.add_argument('output',type=pathlib.Path);a=p.parse_args()
here=pathlib.Path(__file__).resolve().parent
atlas=json.loads(subprocess.check_output([str(pathlib.Path(a.exporter).resolve())],text=True))
assert atlas['version']==1 and len(atlas['regions'])==3
page=(here/'world_editor.html').read_text().replace('/*EDITOR*/',(here/'world_editor.js').read_text()).replace('/*ATLAS*/',json.dumps(atlas,separators=(',',':')).replace('<','\\u003c'))
a.output.write_text(page,encoding='utf-8')
