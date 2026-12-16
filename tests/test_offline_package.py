"""Structural checks on the default offline build; browser QA remains separate."""
import pathlib,subprocess,sys,tempfile
from html.parser import HTMLParser
class Page(HTMLParser):
    def __init__(self):super().__init__();self.current=None;self.scripts=[];self.remote=[]
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k in ('src','href') and v and v.startswith(('http://','https://','//')):self.remote.append(v)
        if tag=='script':self.current=[]
    def handle_data(self,data):
        if self.current is not None:self.current.append(data)
    def handle_endtag(self,tag):
        if tag=='script' and self.current is not None:self.scripts.append(''.join(self.current));self.current=None
text=pathlib.Path(sys.argv[1]).read_text(encoding='utf-8');page=Page();page.feed(text)
assert not page.remote,page.remote
assert 'const privateArt={};' in text and 'data:image/jpeg;base64,' not in text
assert all('/*'+key+'*/' not in text for key in ('WORLD3D','GOTHIC_JS','GOTHIC_CSS','PRIVATE_ART','EXPEDITION_WASM','OFFLINE_JS','SETTLEMENT_JS','ONLINE_JS'))
with tempfile.TemporaryDirectory() as tmp:
    for i,s in enumerate(page.scripts):
        f=pathlib.Path(tmp)/f'script{i}.js';f.write_text(s,encoding='utf-8');subprocess.run(['node','--check',str(f)],check=True)
print(f'Default package: {len(page.scripts)} scripts parse, no remote asset tags, no embedded private JPEGs or unexpanded template tokens.')
